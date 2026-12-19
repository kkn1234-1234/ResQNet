package in.resqnet;

import com.fasterxml.jackson.databind.*;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.*;
import org.springframework.transaction.support.*;
import org.springframework.web.server.ResponseStatusException;

@SpringBootApplication
@EnableScheduling
public class ResQNet {

  public static void main(String[] args) {
    SpringApplication.run(ResQNet.class, args);
  }
}

@Entity
@Table(name = "audit")
class Audit {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long actor, stamp;
  public String action, subject;

  protected Audit() {}

  Audit(Long actor, String action, String subject) {
    this.actor = actor;
    this.action = action;
    this.subject = subject;
    stamp = System.currentTimeMillis();
  }
}

interface AuditStore extends JpaRepository<Audit, Long> {
  List<Audit> findTop250ByOrderByIdDesc();
}

@Component
class Db {

  final JdbcTemplate sql;
  final ObjectMapper mapper;
  final AuditStore audit;
  final Live live;

  Db(JdbcTemplate sql, ObjectMapper mapper, AuditStore audit, Live live) {
    this.sql = sql;
    this.mapper = mapper;
    this.audit = audit;
    this.live = live;
  }

  long now() {
    return System.currentTimeMillis();
  }

  void check(boolean ok, String message) {
    if (!ok) throw new ResponseStatusException(HttpStatus.CONFLICT, message);
  }

  static void allow(boolean ok) {
    if (!ok) throw new ResponseStatusException(
      HttpStatus.FORBIDDEN,
      "Permission denied"
    );
  }

  String json(Object x) {
    try {
      return mapper.writeValueAsString(x);
    } catch (Exception e) {
      throw new IllegalArgumentException("Invalid data");
    }
  }

  List<Map<String, Object>> all(String q, Object... args) {
    return sql.queryForList(q, args);
  }

  Map<String, Object> row(String q, Object... args) {
    var list = all(q, args);
    if (list.isEmpty()) throw new ResponseStatusException(
      HttpStatus.NOT_FOUND,
      "Record unavailable"
    );
    return list.getFirst();
  }

  int run(String q, Object... args) {
    return sql.update(q, args);
  }

  void updateOne(String q, Object... args) {
    if (run(q, args) != 1) throw new ResponseStatusException(
      HttpStatus.NOT_FOUND,
      "Record unavailable"
    );
  }

  long id(String q, Object... args) {
    var k = new GeneratedKeyHolder();
    sql.update(c -> {
      var p = c.prepareStatement(q, new String[] { "id" });
      for (int i = 0; i < args.length; i++) p.setObject(i + 1, args[i]);
      return p;
    }, k);
    return k.getKey().longValue();
  }

  void log(Long actor, String action, Object subject) {
    audit.save(new Audit(actor, action, String.valueOf(subject)));
    if (
      TransactionSynchronizationManager.isSynchronizationActive()
    ) TransactionSynchronizationManager.registerSynchronization(
      new TransactionSynchronization() {
        public void afterCommit() {
          live.signal();
        }
      }
    );
  }

  long location(Input p) {
    return id(
      "insert into locations(district,lat,lng) values(?,?,?)",
      p.one("district", Seed.DISTRICTS),
      p.geo("lat", 90),
      p.geo("lng", 180)
    );
  }

  @org.springframework.beans.factory.annotation.Value("${SMS_OUTBOX:false}")
  boolean sms;

  void notice(long owner, String text, String priority) {
    long notice = id(
      "insert into notices(owner,body,priority,stamp) values(?,?,?,?)",
      owner,
      text,
      priority,
      now()
    );
    if (priority.equals("Critical") || priority.equals("High")) {
      for (String channel : sms ? List.of("EMAIL", "SMS") : List.of("EMAIL"))
        run(
          "insert into deliveries(notice_id,channel,destination,stamp) values(?,?,?,?)",
          notice,
          channel,
          "local-user-" + owner,
          now()
        );
    }
  }
}

record Input(Map<String, Object> data) {
  String opt(String k) {
    return Objects.toString(data.get(k), "").strip();
  }

  String str(String k) {
    String s = opt(k);
    if (s.isBlank() || s.length() > 2000) throw new IllegalArgumentException(
      "Check " + k
    );
    return s;
  }

  String one(String k, String... options) {
    String s = str(k);
    if (!List.of(options).contains(s)) throw new IllegalArgumentException(
      "Check " + k
    );
    return s;
  }

  boolean yes(String k) {
    return "true".equals(opt(k));
  }

  int num(String k) {
    int x = Integer.parseInt(str(k));
    if (x < 0 || x > 10000000) throw new IllegalArgumentException("Check " + k);
    return x;
  }

  int pos(String k) {
    int x = num(k);
    if (x == 0) throw new IllegalArgumentException(
      "Positive " + k + " required"
    );
    return x;
  }

  double geo(String k, int max) {
    double x = Double.parseDouble(str(k));
    if (
      !Double.isFinite(x) || Math.abs(x) > max
    ) throw new IllegalArgumentException("Invalid coordinates");
    return x;
  }
}

record Operator(long id, String role, List<String> grants) {
  boolean can(String action) {
    return grants.contains(action);
  }

  void need(String action) {
    Db.allow(can(action));
  }
}
