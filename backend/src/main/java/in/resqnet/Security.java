package in.resqnet;

import static in.resqnet.Db.allow;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.function.LongSupplier;
import org.jboss.aerogear.security.otp.Totp;
import org.jboss.aerogear.security.otp.api.Base32;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.cors.*;
import org.springframework.web.filter.*;
import org.springframework.web.server.ResponseStatusException;

@Configuration
class Security {

  static final class AuthWindow {

    private final LongSupplier clock;
    private final Map<String, Integer> hits = new HashMap<>();
    private long minute = -1;

    AuthWindow(LongSupplier clock) {
      this.clock = clock;
    }

    // Return zero on admission, otherwise the whole seconds until the next window.
    synchronized int retryAfterSeconds(String ip) {
      long now = clock.getAsLong();
      long current = now / 60_000;
      if (current != minute) {
        minute = current;
        hits.clear();
      }
      if (hits.merge(ip, 1, Integer::sum) <= 40) return 0;
      return 60 - (int) ((now % 60_000) / 1_000);
    }
  }

  @Bean
  SecurityFilterChain chain(
    HttpSecurity http,
    Db d,
    @Value("${app.origin}") String origin
  ) throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin, "http://localhost:5174"));
    cors.setAllowedHeaders(List.of("Content-Type", "X-ResQNet"));
    cors.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
    cors.setAllowCredentials(true);
    return http
      .csrf(c -> c.disable())
      .cors(c -> c.configurationSource(r -> cors))
      .sessionManagement(c ->
        c.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
      )
      .authorizeHttpRequests(a ->
        a
          .requestMatchers(
            "/api/auth/**",
            "/actuator/health",
            "/actuator/prometheus",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/error"
          )
          .permitAll()
          .anyRequest()
          .authenticated()
      )
      .exceptionHandling(e ->
        e.authenticationEntryPoint((r, s, ex) -> s.sendError(401))
      )
      .addFilterBefore(
        new OncePerRequestFilter() {
          final AuthWindow authWindow = new AuthWindow(d::now);

          protected void doFilterInternal(
            HttpServletRequest r,
            HttpServletResponse s,
            FilterChain chain
          ) throws IOException, ServletException {
            if ("POST".equals(r.getMethod())) {
              if (!"1".equals(r.getHeader("X-ResQNet"))) {
                s.sendError(403);
                return;
              }
              if (r.getServletPath().startsWith("/api/auth/")) {
                int seconds = authWindow.retryAfterSeconds(r.getRemoteAddr());
                if (seconds > 0) {
                  s.setIntHeader(HttpHeaders.RETRY_AFTER, seconds);
                  s.sendError(429);
                  return;
                }
              }
            }
            String token = Auth.cookie(r, "rq");
            if (!token.isEmpty()) {
              var rows = d.all(
                "select u.id,u.role_code from users u join sessions s on u.id=s.owner where s.token=? and s.expires>? and u.active and u.verified",
                Auth.hash(token),
                d.now()
              );
              if (!rows.isEmpty()) {
                var user = rows.getFirst();
                String role = (String) user.get("role_code");
                var who = new Operator(
                  ((Number) user.get("id")).longValue(),
                  role,
                  d.sql.queryForList(
                    "select capability from permissions where role_code=?",
                    String.class,
                    role
                  )
                );
                SecurityContextHolder.getContext().setAuthentication(
                  new UsernamePasswordAuthenticationToken(who, null, List.of())
                );
              }
            }
            chain.doFilter(r, s);
          }
        },
        UsernamePasswordAuthenticationFilter.class
      )
      .build();
  }
}

@RestControllerAdvice
class Errors {

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> rejection(ResponseStatusException e) {
    return ResponseEntity.status(e.getStatusCode()).body(
      Map.of("error", Objects.toString(e.getReason(), "Request declined"))
    );
  }

  @ExceptionHandler({
    IllegalArgumentException.class,
    java.time.DateTimeException.class,
  })
  ResponseEntity<?> bad(Exception e) {
    return ResponseEntity.badRequest().body(
      Map.of("error", "Check the required values and formats.")
    );
  }

  @ExceptionHandler({
    DataIntegrityViolationException.class,
    ConcurrencyFailureException.class,
  })
  ResponseEntity<?> conflict() {
    return ResponseEntity.status(409).body(
      Map.of(
        "error",
        "Duplicate, stale or inconsistent data. Refresh and check the record."
      )
    );
  }
}

@RestController
@RequestMapping("/api/auth")
class Auth {

  final Db d;
  final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(11);
  static final SecureRandom random = new SecureRandom();

  @Value("${app.secure}")
  boolean secure;

  @Value("${app.demo}")
  boolean demo;

  @Value("${app.retention}")
  int retention;

  Auth(Db d) {
    this.d = d;
  }

  static String hash(String x) {
    try {
      return HexFormat.of().formatHex(
        MessageDigest.getInstance("SHA-256").digest(
          x.getBytes(StandardCharsets.UTF_8)
        )
      );
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  static String token() {
    byte[] b = new byte[32];
    random.nextBytes(b);
    return HexFormat.of().formatHex(b);
  }

  static String cookie(HttpServletRequest r, String name) {
    if (r.getCookies() != null) for (Cookie c : r.getCookies())
      if (name.equals(c.getName())) return c.getValue();
    return "";
  }

  void set(HttpServletResponse s, String name, String value, int seconds) {
    s.addHeader(
      "Set-Cookie",
      ResponseCookie.from(name, value)
        .path(name.equals("rq") ? "/" : "/api/auth")
        .httpOnly(true)
        .secure(secure)
        .sameSite("Strict")
        .maxAge(seconds)
        .build()
        .toString()
    );
  }

  void session(long id, HttpServletResponse s) {
    String a = token(),
      b = token();
    d.run(
      "insert into sessions values(?,?,?,?,?)",
      hash(a),
      hash(b),
      id,
      d.now() + 900000,
      d.now() + 28800000
    );
    set(s, "rq", a, 900);
    set(s, "renew", b, 28800);
  }

  record Credentials(
    @Email @NotBlank @Size(max = 128) String email,
    @NotBlank @Size(min = 10, max = 64) String password,
    String name,
    String role,
    String otp
  ) {}

  String encode(String password) {
    if (
      password.getBytes(StandardCharsets.UTF_8).length > 72 ||
      password.length() < 10 ||
      password.isBlank()
    ) throw new IllegalArgumentException();
    return encoder.encode(password);
  }

  void mail(long id, String purpose) {
    String code = token();
    d.run("delete from mailbox where owner=? and purpose=?", id, purpose);
    d.run(
      "insert into mailbox(owner,purpose,code,expires) values(?,?,?,?)",
      id,
      purpose,
      hash(code),
      d.now() + 1200000
    );
    try {
      var path = Path.of(".local", "outbox");
      Files.createDirectories(path);
      Files.writeString(
        path.resolve(purpose + "-" + id + ".txt"),
        "Local simulation only\n" +
          d.row("select email from users where id=?", id).get("email") +
          "\n" +
          purpose +
          "\n" +
          code
      );
    } catch (IOException e) {
      throw new IllegalStateException("Mailbox unavailable");
    }
  }

  @PostMapping("/register")
  @Transactional
  Map<?, ?> register(@Valid @RequestBody Credentials p) {
    allow(List.of(Seed.ROLES).contains(p.role()) && !p.role().equals("admin"));
    if (
      p.name() == null || p.name().isBlank() || p.name().length() > 80
    ) throw new IllegalArgumentException();
    long id = d.id(
      "insert into users(email,name,password_hash,role_code) values(?,?,?,?)",
      p.email().toLowerCase(Locale.ROOT),
      p.name(),
      encode(p.password()),
      p.role()
    );
    mail(id, "verify");
    d.log(id, "Registration", p.role());
    return Map.of("account", id);
  }

  @PostMapping("/forgot")
  @Transactional
  void forgot(@RequestBody Map<String, String> p) {
    for (var u : d.all(
      "select id from users where email=?",
      p.getOrDefault("email", "").toLowerCase(Locale.ROOT)
    ))
      mail((long) u.get("id"), "reset");
  }

  @PostMapping("/confirm")
  @Transactional
  void confirm(@RequestBody Map<String, String> p) {
    var m = d.row(
      "select * from mailbox where code=? and expires>? for update",
      hash(p.getOrDefault("code", "")),
      d.now()
    );
    long id = (long) m.get("owner");
    if (m.get("purpose").equals("verify")) d.run(
      "update users set verified=true where id=?",
      id
    );
    else {
      d.run(
        "update users set password_hash=? where id=?",
        encode(p.getOrDefault("password", "")),
        id
      );
      d.run("delete from sessions where owner=?", id);
    }
    d.run("delete from mailbox where id=?", m.get("id"));
    d.log(id, "Confirmed", m.get("purpose"));
  }

  @PostMapping("/login")
  @Transactional
  Map<?, ?> login(@Valid @RequestBody Credentials p, HttpServletResponse s) {
    var list = d.all(
      "select * from users where email=?",
      p.email().toLowerCase(Locale.ROOT)
    );
    if (
      list.isEmpty() ||
      !encoder.matches(
        p.password(),
        (String) list.getFirst().get("password_hash")
      )
    ) throw new ResponseStatusException(
      HttpStatus.UNAUTHORIZED,
      "Check email and password."
    );
    var u = list.getFirst();
    if (
      !((boolean) u.get("active")) || !((boolean) u.get("verified"))
    ) throw new ResponseStatusException(
      HttpStatus.FORBIDDEN,
      "Email verification and officer approval required."
    );
    if (
      u.get("otp") != null && !valid((String) u.get("otp"), p.otp())
    ) throw new ResponseStatusException(
      HttpStatus.UNAUTHORIZED,
      "Authenticator code required."
    );
    long id = (long) u.get("id");
    session(id, s);
    d.log(id, "Signed in", u.get("role_code"));
    return Map.of("role", u.get("role_code"));
  }

  static boolean valid(String key, String code) {
    return (
      key != null &&
      code != null &&
      code.matches("[0-9]{6}") &&
      new Totp(key).verify(code)
    );
  }

  @PostMapping("/refresh")
  @Transactional
  void refresh(HttpServletRequest r, HttpServletResponse s) {
    var rows = d.all(
      "select * from sessions where refresh_hash=? and renew>? for update",
      hash(cookie(r, "renew")),
      d.now()
    );
    if (rows.isEmpty()) throw new ResponseStatusException(
      HttpStatus.UNAUTHORIZED
    );
    var row = rows.getFirst();
    d.run("delete from sessions where token=?", row.get("token"));
    session((long) row.get("owner"), s);
  }

  @PostMapping("/logout")
  @Transactional
  void logout(HttpServletRequest r, HttpServletResponse s) {
    d.run(
      "delete from sessions where token=? or refresh_hash=?",
      hash(cookie(r, "rq")),
      hash(cookie(r, "renew"))
    );
    set(s, "rq", "", 0);
    set(s, "renew", "", 0);
  }

  @Scheduled(fixedDelay = 3600000)
  @Transactional
  public void purge() {
    long cutoff = d.now() - Math.max(1, retention) * 86400000L;
    d.run("delete from sessions where renew<?", d.now());
    d.run("delete from mailbox where expires<?", d.now());
    d.run("delete from notices where stamp<? and seen", cutoff);
    d.run("delete from messages where stamp<?", cutoff);
    File[] files = Path.of(".local", "outbox").toFile().listFiles();
    if (files != null) for (File f : files)
      if (
        f.getName().matches("(verify|reset)-[0-9]+[.]txt") &&
        f.lastModified() < d.now() - 1200000
      ) f.delete();
  }
}

@RestController
class Profile {

  final Db d;

  Profile(Db d) {
    this.d = d;
  }

  @PostMapping("/api/totp")
  @Transactional
  Map<?, ?> otp(
    @org.springframework.security.core.annotation.AuthenticationPrincipal Operator u,
    @RequestBody Map<String, String> p
  ) {
    var row = d.row(
      "select otp,pending_otp,password_hash from users where id=? for update",
      u.id()
    );
    Db.allow(
      new BCryptPasswordEncoder().matches(
        p.getOrDefault("password", ""),
        (String) row.get("password_hash")
      )
    );
    String code = p.get("code");
    boolean on = row.get("otp") != null;
    if (!on && Objects.toString(code, "").isBlank()) {
      String secret = Base32.random();
      d.run("update users set pending_otp=? where id=?", secret, u.id());
      return Map.of("secret", secret);
    }
    Db.allow(Auth.valid((String) row.get(on ? "otp" : "pending_otp"), code));
    d.run(
      "update users set otp=?,pending_otp=null where id=?",
      on ? null : row.get("pending_otp"),
      u.id()
    );
    d.log(u.id(), "Authenticator changed", !on);
    return Map.of("enabled", !on);
  }
}
