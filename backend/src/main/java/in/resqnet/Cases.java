package in.resqnet;

import java.util.*;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class Cases {

  final Db d;

  @Value("${app.threshold}")
  double threshold;

  Cases(Db d) {
    this.d = d;
  }

  static final String JOIN =
    "select i.*,l.district,l.lat,l.lng,r.description,r.owner,a.team_id from incidents i join locations l on l.id=i.location_id join reports r on r.incident_id=i.id left join assignments a on a.active_case=i.id ";
  static final String TEAMS =
    "select t.*,l.lat,l.lng,l.district,a.incident_id,(select count(*) from assignments x where x.team_id=t.id) as workload from teams t join locations l on l.id=t.location_id left join assignments a on a.active_team=t.id ";

  static double distance(Map<String, Object> a, Map<String, Object> b) {
    double x = Math.toRadians((double) a.get("lat")),
      y = Math.toRadians((double) b.get("lat")),
      dl = Math.toRadians((double) a.get("lng") - (double) b.get("lng"));
    return (
      12742 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.pow(Math.sin((x - y) / 2), 2) +
              Math.cos(x) * Math.cos(y) * Math.pow(Math.sin(dl / 2), 2)
          )
        )
      )
    );
  }

  static Set<String> terms(Object s) {
    return new HashSet<>(
      List.of(s.toString().toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))
    );
  }

  static double similarity(Object x, Object y) {
    var a = terms(x);
    var b = terms(y);
    double norm = Math.sqrt(a.size() * b.size());
    a.retainAll(b);
    return norm == 0 ? 0 : a.size() / norm;
  }

  Map<?, ?> advice(long id) {
    var c = d.row(JOIN + "where i.id=?", id);
    var matches = new ArrayList<Map<String, Object>>();
    for (var x : d.all(
      JOIN +
        "where i.id<>? and i.status not in ('Closed','Merged','Resolved') and not exists(select 1 from relationships r2 where (r2.source_id=? and r2.target_id=i.id) or (r2.source_id=i.id and r2.target_id=?))",
      id,
      id,
      id
    )) {
      double km = distance(c, x),
        hours =
          Math.abs((long) c.get("created") - (long) x.get("created")) /
          3600000.,
        sim = similarity(c.get("description"), x.get("description"));
      double score =
        .3 * Math.exp(-km / 4) +
        .2 * Math.exp(-hours / 18) +
        .3 * sim +
        (c.get("category").equals(x.get("category")) ? .2 : 0);
      if (score >= threshold) matches.add(
        Map.of(
          "id",
          x.get("id"),
          "score",
          Math.round(score * 100),
          "km",
          km,
          "hours",
          hours,
          "text",
          sim,
          "category",
          x.get("category"),
          "status",
          x.get("status")
        )
      );
    }
    var teams = new ArrayList<Map<String, Object>>();
    for (var t : d.all(
      TEAMS + "where t.available and a.id is null and t.service=?",
      c.get("service")
    )) {
      double km = distance(c, t);
      int capacity = (int) t.get("capacity"),
        people = (int) c.get("people");
      double cost =
        km * ("Critical".equals(c.get("severity")) ? 2 : 1) +
        ((Number) t.get("workload")).doubleValue() * .35 +
        Math.max(0, people - capacity) * 4;
      teams.add(
        Map.of(
          "team",
          t.get("id"),
          "name",
          t.get("name"),
          "km",
          km,
          "cost",
          cost,
          "capacity",
          capacity,
          "workload",
          t.get("workload"),
          "eligible",
          capacity >= people
        )
      );
    }
    teams.sort(Comparator.comparingDouble(t -> (double) t.get("cost")));
    matches.sort(Comparator.comparingLong(t -> -((long) t.get("score"))));
    return Map.of(
      "teams",
      teams,
      "matches",
      matches,
      "history",
      d.all(
        "select * from history where incident_id=? order by stamp desc,id desc",
        id
      ),
      "links",
      d.all(
        "select * from relationships where source_id=? or target_id=?",
        id,
        id
      ),
      "files",
      d.all("select id,mime from attachments where incident_id=?", id),
      "predictions",
      d.all(
        "select * from predictions where incident_id=? order by stamp desc",
        id
      )
    );
  }

  void event(Operator u, long id, String event) {
    d.run(
      "insert into history(incident_id,actor,event,stamp) values(?,?,?,?)",
      id,
      u.id(),
      event,
      d.now()
    );
  }

  long report(Operator u, Input p) {
    u.need("report");
    if (p.str("description").length() < 5) throw new IllegalArgumentException();
    if (!p.opt("expectedOwner").isBlank()) d.check(
      p.pos("expectedOwner") == u.id(),
      "Account changed. Sign in as the original reporter."
    );
    long id = d.id(
      "insert into incidents(location_id,category,severity,people,service,assistance,status,created) values(?,?,?,?,?,?,'Reported',?)",
      d.location(p),
      p.one("category", Seed.CATEGORIES),
      p.one("severity", "Critical", "High", "Routine"),
      p.pos("people"),
      p.one("service", Seed.SERVICES),
      p.str("assistance"),
      d.now()
    );
    d.run(
      "insert into reports values(?,?,?,?)",
      id,
      u.id(),
      p.str("description"),
      d.json(p.data())
    );
    event(u, id, "Reported");
    for (var to : d.all(
      "select id,lang from users where alerts and active and (district='All' or district=?)",
      p.str("district")
    ))
      d.notice(
        (long) to.get("id"),
        switch (to.get("lang").toString()) {
          case "te" -> "కొత్త నివేదిక";
          case "hi" -> "नई रिपोर्ट";
          default -> "New report";
        } +
          " #" +
          id +
          " · " +
          p.str("district"),
        p.str("severity")
      );
    return id;
  }

  void release(long id, String result) {
    d.run(
      "update assignments set ended=?,outcome=?,active_team=null,active_case=null where active_case=?",
      d.now(),
      result,
      id
    );
    for (var t : d.all(
      "select id from tasks where incident_id=? and busy is not null for update",
      id
    ))
      d.run(
        "insert into task_events(task_id,status,stamp) values(?,?,?)",
        t.get("id"),
        result,
        d.now()
      );
    d.run(
      "update tasks set busy=null,status=?,stamp=? where incident_id=? and busy is not null",
      result,
      d.now(),
      id
    );
    for (var r : d.all(
      "select * from reservations where incident_id=? and status='Reserved' order by batch_id for update",
      id
    )) {
      d.run(
        "update batches set reserved=reserved-? where id=?",
        r.get("qty"),
        r.get("batch_id")
      );
      d.run(
        "update reservations set status='Released' where id=?",
        r.get("id")
      );
      d.run(
        "insert into movements(batch_id,action,qty,stamp) values(?,'Release',?,?)",
        r.get("batch_id"),
        r.get("qty"),
        d.now()
      );
    }
  }

  void update(Operator u, Input p, long id, String action) {
    var c = d.row("select * from incidents where id=? for update", id);
    String from = c.get("status").toString(),
      to = from,
      msg = action;
    d.check(
      (int) c.get("version") == p.num("version"),
      "Report changed. Review before retrying."
    );
    boolean finished = List.of("Resolved", "Closed", "Merged").contains(from);
    switch (action) {
      case "transition" -> {
        to = p.str("status");
        if (to.equals("In Progress") || to.equals("Resolved")) {
          if (!u.can("dispatch")) {
            u.need("field");
            Db.allow(
              !d
                .all(
                  "select * from team_members m join assignments a on a.active_team=m.team_id where a.active_case=? and m.member_id=?",
                  id,
                  u.id()
                )
                .isEmpty()
            );
          }
        } else u.need("verify");
        d.check(
          switch (from) {
            case "Reported", "Reopened" -> to.equals("Under Verification");
            case "Under Verification" -> to.equals("Verified");
            case "Verified" -> to.equals("Awaiting Assignment");
            case "Assigned" -> to.equals("In Progress");
            case "In Progress" -> to.equals("Resolved");
            case "Resolved" -> to.equals("Closed") || to.equals("Reopened");
            case "Closed" -> to.equals("Reopened");
            default -> false;
          },
          "Invalid incident transition"
        );
        if (to.equals("Resolved")) release(id, to);
        msg = to;
      }
      case "assign", "reassign" -> {
        u.need("dispatch");
        d.check(p.yes("approved"), "Explicit approval required");
        boolean change = action.equals("reassign");
        d.check(
          change
            ? List.of("Assigned", "In Progress").contains(from)
            : from.equals("Awaiting Assignment"),
          "Assignment unavailable"
        );
        long team = p.pos("team");
        var t = d.row("select * from teams where id=? for update", team);
        d.check(
          (boolean) t.get("available") &&
            t.get("service").equals(c.get("service")) &&
            (int) t.get("capacity") >= (int) c.get("people") &&
            d
              .all("select id from assignments where active_team=?", team)
              .isEmpty(),
          "Team busy, under capacity or unqualified"
        );
        if (change) d.run(
          "update assignments set ended=?,outcome='Reassigned',active_team=null,active_case=null where active_case=?",
          d.now(),
          id
        );
        d.run(
          "insert into assignments(incident_id,team_id,approved_by,started,active_team,active_case) values(?,?,?,?,?,?)",
          id,
          team,
          u.id(),
          d.now(),
          team,
          id
        );
        to = "Assigned";
        msg = action + " · " + t.get("name");
      }
      case "cancel" -> {
        u.need("dispatch");
        d.check(
          List.of("Assigned", "In Progress").contains(from),
          "No assignment"
        );
        release(id, "Cancelled");
        to = "Awaiting Assignment";
      }
      case "review" -> {
        u.need("verify");
        d.check(!finished, "Report inactive");
        d.run(
          "update incidents set category=?,severity=? where id=?",
          p.one("category", Seed.CATEGORIES),
          p.one("severity", "Critical", "High", "Routine"),
          id
        );
        msg = "Human review · " + p.str("category") + " · " + p.str("severity");
      }
      case "escalate" -> {
        u.need("verify");
        d.check(!finished, "Report inactive");
        d.run("update incidents set severity='Critical' where id=?", id);
      }
      case "relate" -> {
        u.need("verify");
        long other = p.pos("target");
        String choice = p.one("decision", "Separate", "Link", "Merge", "Undo");
        var target = d.row(
          "select status from incidents where id=? for update",
          other
        );
        d.check(id != other, "Choose another report");
        if (choice.equals("Undo")) {
          var r = d.row(
            "select * from relationships where source_id=? and target_id=?",
            id,
            other
          );
          if (r.get("decision").equals("Merge")) {
            d.check(from.equals("Merged"), "No merge");
            to = (String) r.get("prior");
          }
          d.run(
            "delete from relationships where source_id=? and target_id=?",
            id,
            other
          );
        } else {
          d.check(
            !finished && !target.get("status").equals("Merged"),
            "Inactive report"
          );
          if (choice.equals("Merge")) {
            var ok = List.of("Verified", "Awaiting Assignment");
            d.check(
              ok.contains(from) &&
                ok.contains(target.get("status")) &&
                d
                  .all(
                    "select * from relationships where target_id=? and decision='Merge'",
                    id
                  )
                  .isEmpty(),
              "Both reports must be verified, unassigned and independent"
            );
            d.check(
              d
                .all(
                  "select id from reservations where incident_id=? and status='Reserved'",
                  id
                )
                .isEmpty() &&
                d
                  .all(
                    "select id from tasks where incident_id=? and busy is not null",
                    id
                  )
                  .isEmpty() &&
                d
                  .all(
                    "select id from requests where incident_id=? and status='Pending'",
                    id
                  )
                  .isEmpty(),
              "Clear active commitments first"
            );
            to = "Merged";
          }
          d.run(
            "insert into relationships values(?,?,?,?)",
            id,
            other,
            choice,
            from
          );
        }
        msg = choice + " #" + other;
        event(u, other, choice + " from #" + id);
      }
      default -> throw new IllegalArgumentException();
    }
    d.run("update incidents set status=?,version=version+1 where id=?", to, id);
    event(u, id, msg);
    d.notice(
      (long) d
        .row("select owner from reports where incident_id=?", id)
        .get("owner"),
      "#" + id + " · " + msg,
      "Routine"
    );
  }
}
