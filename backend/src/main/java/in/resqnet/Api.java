package in.resqnet;

import static in.resqnet.Db.allow;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import java.net.*;
import java.net.http.*;
import java.net.http.HttpRequest;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class Api {

  final Db d;
  final Cases cases;
  final Logistics logistics;

  @Value("${app.ai}")
  String ai;

  @Value("${app.demo}")
  boolean demo;

  @Value("${spring.datasource.url}")
  String url;

  final AtomicLong conflicts = new AtomicLong(),
    attempts = new AtomicLong();

  Api(Db d, Cases cases, Logistics logistics) {
    this.d = d;
    this.cases = cases;
    this.logistics = logistics;
  }

  @GetMapping("/state")
  @Transactional(readOnly = true)
  Map<String, Object> state(@AuthenticationPrincipal Operator u) {
    long me = u.id();
    var out = new LinkedHashMap<String, Object>();
    out.put(
      "me",
      d.row(
        "select id,name,email,role_code,lang,district,alerts,otp is not null as mfa from users where id=?",
        me
      )
    );
    out.put("permissions", u.grants());
    out.put("demo", demo);
    out.put("cases", d.all(Cases.JOIN + "order by i.created desc"));
    out.put("teams", d.all(Cases.TEAMS + "order by t.id"));
    out.put(
      "assignments",
      d.all("select * from assignments order by started desc")
    );
    out.put(
      "shelters",
      d.all(
        "select s.*,l.district,l.lat,l.lng from shelters s join locations l on l.id=s.location_id order by s.id"
      )
    );
    out.put(
      "warehouses",
      d.all(
        "select w.*,l.district,l.lat,l.lng from warehouses w join locations l on l.id=w.location_id order by w.id"
      )
    );
    out.put(
      "batches",
      d.all(
        "select b.*,(b.expiry is not null and b.expiry<current_date) as expired,r.name,r.minimum,w.name as depot from batches b join resources r on r.id=b.resource_id join warehouses w on w.id=b.warehouse_id order by b.id"
      )
    );
    out.put(
      "volunteers",
      d.all(
        "select v.id,v.owner,v.name,v.area,v.qualification,v.available,v.verified,l.lat,l.lng,s.name as skill from volunteers v left join locations l on l.id=v.location_id and (v.owner=? or ?) left join volunteer_skills vs on vs.volunteer_id=v.id left join skills s on s.id=vs.skill_id order by v.id",
        me,
        u.can("dispatch") || u.can("verify")
      )
    );
    out.put(
      "notices",
      d.all(
        "select * from notices where owner=? order by id desc limit 150",
        me
      )
    );
    out.put(
      "messages",
      u.can("message")
        ? d.all(
            "select m.*,u.name from messages m join users u on u.id=m.sender where m.channel not like 'Team #%'" +
              " or ? or exists(select 1 from team_members tm where tm.member_id=? and m.channel=concat('Team #',tm.team_id)) order by m.id desc limit 300",
            u.can("dispatch"),
            me
          )
        : List.of()
    );
    out.put(
      "activities",
      d.all("select * from history order by stamp desc,id desc limit 40")
    );
    out.put(
      "weather",
      d.all("select * from weather order by stamp desc limit 6")
    );
    out.put(
      "movements",
      d.all("select * from movements order by stamp desc limit 1000")
    );
    out.put(
      "people",
      u.can("dispatch")
        ? d.all(
            "select id,name from users where role_code in ('leader','volunteer') and active"
          )
        : List.of()
    );
    out.put(
      "occupancy",
      u.can("shelter")
        ? d.all("select * from occupancy order by id desc")
        : List.of()
    );
    out.put("attempts", attempts.get());
    out.put("conflicts", conflicts.get());
    for (String table : List.of(
      "roles",
      "resources",
      "suppliers",
      "skills",
      "tasks",
      "task_events",
      "organizations",
      "campaigns",
      "donations",
      "reservations",
      "requests",
      "relationships",
      "team_members",
      "scenarios"
    ))
      out.put(table, d.all("select * from " + table + " order by 1"));
    if (u.can("admin")) {
      out.put(
        "deliveries",
        d.all("select * from deliveries order by id desc limit 100")
      );
      out.put(
        "users",
        d.all("select id,name,role_code,active,verified from users order by id")
      );
      out.put(
        "grants",
        d.all("select * from permissions order by role_code,capability")
      );
    }
    if (u.can("audit")) out.put("audit", d.audit.findTop250ByOrderByIdDesc());
    return out;
  }

  @GetMapping("/cases/{id}")
  Map<?, ?> detail(@PathVariable long id) {
    return cases.advice(id);
  }

  @GetMapping("/near")
  List<?> near(
    @RequestParam double lat,
    @RequestParam double lng,
    @RequestParam(defaultValue = "25") double km
  ) {
    if (
      !Double.isFinite(lat + lng + km) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180 ||
      km < 0 ||
      km > 1000
    ) throw new IllegalArgumentException();
    if (url.contains("postgresql")) return d.all(
      "select id,st_distance(point_geo,st_setsrid(st_makepoint(?,?),4326)::geography)/1000 as km from locations where st_dwithin(point_geo,st_setsrid(st_makepoint(?,?),4326)::geography,?) order by km",
      lng,
      lat,
      lng,
      lat,
      km * 1000
    );
    var here = Map.<String, Object>of("lat", lat, "lng", lng);
    return d
      .all("select id,lat,lng from locations")
      .stream()
      .map(l -> Map.of("id", l.get("id"), "km", Cases.distance(l, here)))
      .filter(m -> (double) m.get("km") <= km)
      .sorted(Comparator.comparingDouble(m -> (double) m.get("km")))
      .toList();
  }

  @PostMapping("/command")
  @Transactional
  Map<String, Long> command(
    @AuthenticationPrincipal Operator u,
    @RequestBody Map<String, Object> body
  ) {
    Input p = new Input(body);
    String action = p.str("action"),
      key = p.str("key");
    long me = u.id();
    if (
      key.length() > 64 || body.size() > 32 || d.json(body).length() > 12000
    ) throw new IllegalArgumentException();
    String fp = Auth.hash(d.json(new TreeMap<>(body)));
    var prior = d.all(
      "select * from commands where owner=? and request_id=?",
      me,
      key
    );
    if (!prior.isEmpty()) {
      d.check(
        prior.getFirst().get("fingerprint").equals(fp),
        "Synchronization key has different content"
      );
      return Map.of(
        "id",
        Long.parseLong(prior.getFirst().get("result").toString())
      );
    }
    d.run(
      "insert into commands(owner,request_id,fingerprint) values(?,?,?)",
      me,
      key,
      fp
    );
    long id = p.opt("id").isEmpty() ? 0 : p.pos("id");
    switch (action) {
      case "report" -> id = cases.report(u, p);
      case
        "transition",
        "assign",
        "reassign",
        "cancel",
        "escalate",
        "review",
        "relate" -> {
        boolean assign = action.endsWith("assign");
        if (assign) attempts.incrementAndGet();
        try {
          cases.update(u, p, id, action);
        } catch (ResponseStatusException e) {
          if (
            assign && e.getStatusCode().value() == 409
          ) conflicts.incrementAndGet();
          throw e;
        }
      }
      case "account" -> {
        u.need("admin");
        allow(me != id);
        String role = p.one("role", Seed.ROLES);
        d.check(
          d.run(
            "update users set role_code=?,active=? where id=? and (verified or ?)",
            role,
            p.yes("active"),
            id,
            !p.yes("active")
          ) == 1,
          "Verify email before activation"
        );
        d.run("delete from sessions where owner=?", id);
      }
      case "permission" -> {
        u.need("admin");
        String role = p.one("role", Seed.ROLES),
          cap = p.one("capability", Seed.RIGHTS[0].split(" "));
        allow(
          !role.equals("admin") &&
            !cap.equals("admin") &&
            !role.equals("analyst")
        );
        if (p.yes("enabled")) d.run(
          "insert into permissions values(?,?)",
          role,
          cap
        );
        else d.run(
          "delete from permissions where role_code=? and capability=?",
          role,
          cap
        );
      }
      case "profile" -> d.run(
        "update users set name=?,district=?,lang=?,alerts=? where id=?",
        shortName(p),
        "All".equals(p.str("district"))
          ? "All"
          : p.one("district", Seed.DISTRICTS),
        p.one("lang", "en", "hi", "te"),
        p.yes("alerts"),
        me
      );
      case "read" -> d.run(
        "update notices set seen=true where owner=? and (id=? or ?=0)",
        me,
        id,
        id
      );
      case "announce" -> {
        u.need("admin");
        for (var user : d.all("select id from users where active and alerts"))
          d.notice(
            (long) user.get("id"),
            p.str("body"),
            p.one("priority", "Routine", "High", "Critical")
          );
      }
      case "message" -> {
        u.need("message");
        String channel = p.str("channel");
        if (
          !channel.matches("General|(Team|Incident) #[0-9]+")
        ) throw new IllegalArgumentException();
        if (channel.startsWith("Team #")) {
          long team = Long.parseLong(channel.substring(6));
          d.row("select id from teams where id=?", team);
          allow(
            u.can("dispatch") ||
              !d
                .all(
                  "select * from team_members where team_id=? and member_id=?",
                  team,
                  me
                )
                .isEmpty()
          );
        } else if (channel.startsWith("Incident #")) {
          d.row(
            "select id from incidents where id=?",
            Long.parseLong(channel.substring(10))
          );
        }
        d.run(
          "insert into messages(sender,channel,body,stamp) values(?,?,?,?)",
          me,
          channel,
          p.str("body"),
          d.now()
        );
      }
      case "scenario" -> {
        u.need("simulate");
        p.one("hazard", "Flood", "Cyclone");
        for (String field : List.of(
          "incidents",
          "extra",
          "unavailable",
          "loss",
          "demand",
          "beds",
          "storage"
        )) {
          if (
            !(p.data().get(field) instanceof Number) ||
            p.num(field) > (field.equals("loss") ? 100 : 1000)
          ) throw new IllegalArgumentException();
        }
        if (
          !(p.data().get("offline") instanceof Boolean)
        ) throw new IllegalArgumentException();
        d.run(
          "insert into scenarios(actor,settings,stamp) values(?,?,?)",
          me,
          d.json(body),
          d.now()
        );
      }
      default -> logistics.handle(u, action, p);
    }
    d.run(
      "update commands set result=? where owner=? and request_id=?",
      Long.toString(id),
      me,
      key
    );
    d.log(me, action, id == 0 ? key : id);
    return Map.of("id", id);
  }

  private String shortName(Input p) {
    String name = p.str("name");
    if (name.length() > 80) throw new IllegalArgumentException();
    return name;
  }

  private static void validateAttachment(byte[] bytes, String mime) {
    if ("application/pdf".equals(mime)) {
      String file = new String(
        bytes,
        java.nio.charset.StandardCharsets.ISO_8859_1
      );
      if (
        !file.contains("startxref") ||
        !file.stripTrailing().endsWith("%%EOF") ||
        !file.contains("/Root")
      ) throw new IllegalArgumentException();
      return;
    }
    try (
      var stream = new javax.imageio.stream.MemoryCacheImageInputStream(
        new java.io.ByteArrayInputStream(bytes)
      )
    ) {
      var readers = javax.imageio.ImageIO.getImageReaders(stream);
      if (!readers.hasNext()) throw new IllegalArgumentException();
      var reader = readers.next();
      try {
        reader.setInput(stream, true, true);
        if (
          (long) reader.getWidth(0) * reader.getHeight(0) > 12000000
        ) throw new IllegalArgumentException();
        reader.read(0);
      } finally {
        reader.dispose();
      }
    } catch (java.io.IOException | RuntimeException invalid) {
      throw new IllegalArgumentException("Invalid image");
    }
  }

  @PostMapping(value = "/cases/{id}/file", consumes = "multipart/form-data")
  @Transactional
  Map<?, ?> attach(
    @AuthenticationPrincipal Operator u,
    @PathVariable long id,
    @RequestParam MultipartFile file
  ) throws Exception {
    allow(
      u.can("verify") ||
        !d
          .all(
            "select * from reports where owner=? and incident_id=?",
            u.id(),
            id
          )
          .isEmpty()
    );
    byte[] b = file.getBytes();
    if (
      b.length < 10 || b.length > 2097152
    ) throw new IllegalArgumentException();
    String sig = HexFormat.of().formatHex(b, 0, 8);
    String mime = sig.startsWith("255044462d")
      ? "application/pdf"
      : sig.startsWith("ffd8ff")
        ? "image/jpeg"
        : sig.equals("89504e470d0a1a0a")
          ? "image/png"
          : null;
    if (mime == null) throw new IllegalArgumentException();
    validateAttachment(b, mime);
    d.row("select id from incidents where id=?", id);
    long fileId = d.id(
      "insert into attachments(incident_id,mime,content) values(?,?,?)",
      id,
      mime,
      b
    );
    d.log(u.id(), "Attachment", id);
    return Map.of("id", fileId);
  }

  @GetMapping("/files/{id}")
  ResponseEntity<byte[]> file(
    @AuthenticationPrincipal Operator u,
    @PathVariable long id
  ) {
    var f = d.row(
      "select a.*,r.owner from attachments a join reports r on r.incident_id=a.incident_id where a.id=?",
      id
    );
    allow(
      u.can("verify") || u.can("dispatch") || u.id() == (long) f.get("owner")
    );
    return ResponseEntity.ok()
      .header(
        "Content-Disposition",
        "attachment; filename=evidence-" +
          id +
          "." +
          f.get("mime").toString().split("/")[1]
      )
      .contentType(MediaType.parseMediaType((String) f.get("mime")))
      .body((byte[]) f.get("content"));
  }

  JsonNode call(String path, Object data) {
    try {
      var client = HttpClient.newBuilder()
        .version(HttpClient.Version.HTTP_1_1)
        .connectTimeout(Duration.ofSeconds(2))
        .build();
      var req = HttpRequest.newBuilder(URI.create(ai + path))
        .timeout(Duration.ofSeconds(8))
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(d.json(data)))
        .build();
      var result = client.send(req, HttpResponse.BodyHandlers.ofString());
      if (result.statusCode() != 200) throw new IllegalArgumentException();
      return d.mapper.readTree(result.body());
    } catch (Exception e) {
      throw new ResponseStatusException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "Advisory service unavailable. Continue manual review."
      );
    }
  }

  @PostMapping("/classify")
  @Transactional
  JsonNode classify(
    @AuthenticationPrincipal Operator u,
    @RequestBody Map<String, Object> body
  ) {
    var p = new Input(body);
    long id = p.opt("id").isBlank() ? 0 : p.pos("id");
    String text =
      id == 0
        ? p.str("text")
        : (String) d
            .row("select description from reports where incident_id=?", id)
            .get("description");
    var result = call("/classify", Map.of("text", text));
    if (id != 0 && u.can("verify")) {
      d.run(
        "insert into predictions(incident_id,model,prediction,stamp) values(?,?,?,?)",
        id,
        result.get("version").asText(),
        result.toString(),
        d.now()
      );
      d.log(u.id(), "Model advice", id);
    }
    return result;
  }

  @GetMapping("/forecast")
  JsonNode forecast() {
    long end = LocalDate.now(ZoneOffset.UTC).toEpochDay(),
      day = 86400000L;
    var series = new LinkedHashMap<String, int[]>();
    for (String k : List.of(
      "Incidents",
      "Consumption",
      "Food",
      "Water",
      "Occupancy",
      "Volunteers"
    ))
      series.put(k, new int[60]);
    for (var i : d.all("select created from incidents"))
      add(series.get("Incidents"), (long) i.get("created"), end, 1);
    for (var m : d.all(
      "select m.*,r.name from movements m join batches b on b.id=m.batch_id join resources r on r.id=b.resource_id where m.action in ('Out','Consume','Fulfill')"
    )) {
      int q = (int) m.get("qty");
      long t = (long) m.get("stamp");
      add(series.get("Consumption"), t, end, q);
      if (m.get("name").equals("Food packages")) add(
        series.get("Food"),
        t,
        end,
        q
      );
      if (m.get("name").equals("Drinking water")) add(
        series.get("Water"),
        t,
        end,
        q
      );
    }
    for (var g : d.all("select * from occupancy"))
      for (int i = 0; i < 60; i++) {
        long t = (end - 59 + i) * day + day - 1;
        if (
          (long) g.get("arrived") <= t &&
          (g.get("departed") == null || (long) g.get("departed") > t)
        ) series.get("Occupancy")[i] += (int) g.get("qty");
      }
    for (var t : d.all("select stamp from task_events where status='Offered'"))
      add(series.get("Volunteers"), (long) t.get("stamp"), end, 1);
    return call("/forecast", Map.of("series", series));
  }

  void add(int[] arr, long stamp, long end, int n) {
    int i = (int) (59 + stamp / 86400000L - end);
    if (i >= 0 && i < 60) arr[i] += n;
  }
}
