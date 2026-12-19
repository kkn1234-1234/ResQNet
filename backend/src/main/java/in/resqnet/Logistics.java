package in.resqnet;

import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
class Logistics {

  final Db d;

  Logistics(Db d) {
    this.d = d;
  }

  void active(long id) {
    d.check(
      !List.of("Resolved", "Merged", "Closed").contains(
        d
          .row("select status from incidents where id=? for update", id)
          .get("status")
      ),
      "Inactive report"
    );
  }

  void move(long actor, long id, String type, int qty) {
    d.run(
      "insert into movements(batch_id,actor,action,qty,stamp) values(?,?,?,?,?)",
      id,
      actor,
      type,
      qty,
      d.now()
    );
    var b = d.row(
      "select b.stock-b.reserved as available,r.minimum,r.name from batches b join resources r on b.resource_id=r.id where b.id=?",
      id
    );
    if (
      (int) b.get("available") < (int) b.get("minimum")
    ) for (var user : d.all(
      "select id from users where active and alerts and role_code in ('admin','warehouse')"
    ))
      d.notice(
        (long) user.get("id"),
        "Low stock · " + b.get("name") + " #" + id,
        "High"
      );
  }

  void stock(Operator u, String action, Input p) {
    u.need("stock");
    long actor = u.id();
    switch (action) {
      case "warehouse" -> d.run(
        "insert into warehouses(name,location_id) values(?,?)",
        p.str("name"),
        d.location(p)
      );
      case "supplier" -> d.run(
        "insert into suppliers(name) values(?)",
        p.str("name")
      );
      case "resource" -> d.run(
        "insert into resources(name,minimum) values(?,?)",
        p.str("name"),
        p.num("minimum")
      );
      case "batch" -> {
        int q = p.pos("qty");
        long b = d.id(
          "insert into batches(warehouse_id,resource_id,supplier_id,lot,expiry,stock) values(?,?,?,?,?,?)",
          p.pos("warehouse"),
          p.pos("resource"),
          p.pos("supplier"),
          p.str("lot"),
          p.opt("expiry").isBlank() ? null : LocalDate.parse(p.str("expiry")),
          q
        );
        move(actor, b, "In", q);
      }
      case "release", "consume" -> {
        var r = d.row(
          "select * from reservations where id=? and status='Reserved' for update",
          p.pos("id")
        );
        int qty = (int) r.get("qty");
        long b = (long) r.get("batch_id");
        d.check(
          d.run(
            "update batches set reserved=reserved-?,stock=stock-? where id=? and (? or expiry is null or expiry>=current_date)",
            qty,
            action.equals("consume") ? qty : 0,
            b,
            action.equals("release")
          ) == 1,
          "Expired batch"
        );
        d.run(
          "update reservations set status=? where id=?",
          action.equals("release") ? "Released" : "Consumed",
          r.get("id")
        );
        move(actor, b, action.equals("release") ? "Release" : "Consume", qty);
      }
      case "move" -> {
        String type = p.one(
          "type",
          "In",
          "Out",
          "Reserve",
          "Transfer",
          "Reconcile",
          "Fulfill"
        );
        int q = type.equals("Reconcile") ? p.num("qty") : p.pos("qty");
        long id = p.pos("batch");
        if (type.equals("Reserve")) active(p.pos("incident"));
        var b = d.row("select * from batches where id=? for update", id);
        int stock = (int) b.get("stock"),
          reserved = (int) b.get("reserved");
        if (type.equals("In")) d.run(
          "update batches set stock=stock+? where id=?",
          q,
          id
        );
        else if (type.equals("Reconcile")) {
          d.check(q >= reserved, "Reservations exceed count");
          d.run("update batches set stock=? where id=?", q, id);
          q -= stock;
        } else {
          d.check(stock - reserved >= q, "Insufficient free stock");
          d.check(
            b.get("expiry") == null ||
              !((java.sql.Date) b.get("expiry"))
                .toLocalDate()
                .isBefore(LocalDate.now()),
            "Expired batch"
          );
          if (type.equals("Reserve")) {
            d.run("update batches set reserved=reserved+? where id=?", q, id);
            d.run(
              "insert into reservations(batch_id,incident_id,qty,status) values(?,?,?,'Reserved')",
              id,
              p.pos("incident"),
              q
            );
          } else {
            d.run("update batches set stock=stock-? where id=?", q, id);
            if (type.equals("Transfer")) {
              long dest = p.pos("destination");
              d.check(
                dest != (long) b.get("warehouse_id"),
                "Select a different warehouse"
              );
              var rows = d.all(
                "select * from batches where warehouse_id=? and resource_id=? and lot=? for update",
                dest,
                b.get("resource_id"),
                b.get("lot")
              );
              long target;
              if (rows.isEmpty()) target = d.id(
                "insert into batches(warehouse_id,resource_id,supplier_id,lot,expiry,stock) values(?,?,?,?,?,?)",
                dest,
                b.get("resource_id"),
                b.get("supplier_id"),
                b.get("lot"),
                b.get("expiry"),
                q
              );
              else {
                var t = rows.getFirst();
                d.check(
                  Objects.equals(t.get("expiry"), b.get("expiry")) &&
                    Objects.equals(t.get("supplier_id"), b.get("supplier_id")),
                  "Incompatible lot"
                );
                target = (long) t.get("id");
                d.run("update batches set stock=stock+? where id=?", q, target);
              }
              move(actor, target, "Transfer in", q);
            }
            if (type.equals("Fulfill")) d.check(
              d.run(
                "update requests set status='Filled' where id=? and qty=? and resource_id=? and status='Pending'",
                p.pos("request"),
                q,
                b.get("resource_id")
              ) == 1,
              "Request and quantity must match"
            );
          }
        }
        move(actor, id, type, q);
      }
      default -> throw new IllegalArgumentException();
    }
  }

  void handle(Operator u, String a, Input p) {
    long me = u.id();
    switch (a) {
      case "request" -> {
        Db.allow(u.can("shelter") || u.can("dispatch") || u.can("stock"));
        boolean incident = p.opt("shelter").isBlank();
        if (incident) active(p.pos("incident"));
        d.run(
          "insert into requests(resource_id,shelter_id,incident_id,qty,stamp) values(?,?,?,?,?)",
          p.pos("resource"),
          incident ? null : p.pos("shelter"),
          incident ? p.pos("incident") : null,
          p.pos("qty"),
          d.now()
        );
      }
      case "shelter" -> {
        u.need("shelter");
        d.run(
          "insert into shelters(name,location_id,access_info,capacity,food,water) values(?,?,?,?,?,?)",
          p.str("name"),
          d.location(p),
          p.str("access"),
          p.pos("capacity"),
          p.num("food"),
          p.num("water")
        );
      }
      case "supplies" -> {
        u.need("shelter");
        d.updateOne(
          "update shelters set food=?,water=?,opened=? where id=?",
          p.num("food"),
          p.num("water"),
          p.yes("opened"),
          p.pos("shelter")
        );
      }
      case "checkin" -> {
        u.need("shelter");
        int n = p.pos("qty"),
          id = p.pos("shelter");
        d.check(
          d.run(
            "update shelters set occupied=occupied+? where id=? and opened and capacity-occupied>=?",
            n,
            id,
            n
          ) == 1,
          "Shelter closed or insufficient capacity"
        );
        d.run(
          "insert into occupancy(shelter_id,family,qty,arrived) values(?,?,?,?)",
          id,
          p.str("family"),
          n,
          d.now()
        );
      }
      case "checkout" -> {
        u.need("shelter");
        var g = d.row(
          "select * from occupancy where id=? and departed is null for update",
          p.pos("id")
        );
        d.run(
          "update shelters set occupied=occupied-? where id=?",
          g.get("qty"),
          g.get("shelter_id")
        );
        d.run(
          "update occupancy set departed=? where id=?",
          d.now(),
          g.get("id")
        );
      }
      case "organization" -> {
        u.need("ngo");
        d.run(
          "insert into organizations(owner,name) values(?,?)",
          me,
          p.str("name")
        );
      }
      case "approveOrg" -> {
        u.need("verify");
        d.updateOne(
          "update organizations set verified=true where id=?",
          p.pos("id")
        );
      }
      case "campaign" -> {
        u.need("ngo");
        d.check(
          d.run(
            "insert into campaigns(org_id,name,resource_id,goal) select id,?,?,? from organizations where id=? and verified and (owner=? or ?)",
            p.str("name"),
            p.pos("resource"),
            p.pos("goal"),
            p.pos("org"),
            me,
            u.can("admin")
          ) == 1,
          "Select your verified organization"
        );
      }
      case "donate" -> {
        u.need("donate");
        long receipt = d.id(
          "insert into donations(campaign_id,donor,qty,stamp) values(?,?,?,?)",
          p.pos("campaign"),
          me,
          p.pos("qty"),
          d.now()
        );
        d.notice(
          me,
          "Donation receipt #" + receipt + " · " + p.pos("qty") + " units",
          "Routine"
        );
      }
      case "distribute" -> {
        u.need("ngo");
        d.check(
          d.run(
            "update donations set delivered=?,destination=? where id=? and delivered is null and campaign_id in (select c.id from campaigns c join organizations o on o.id=c.org_id where o.owner=? or ?)",
            d.now(),
            p.str("destination"),
            p.pos("id"),
            me,
            u.can("admin")
          ) == 1,
          "Check ownership and delivery status"
        );
      }
      case "team" -> {
        u.need("dispatch");
        d.run(
          "insert into teams(name,service,location_id,capacity) values(?,?,?,?)",
          p.str("name"),
          p.one("service", Seed.SERVICES),
          d.location(p),
          p.pos("capacity")
        );
      }
      case "member" -> {
        u.need("dispatch");
        d.check(
          d.run(
            "insert into team_members(team_id,member_id) select ?,id from users where id=? and active and verified and role_code in ('leader','volunteer')",
            p.pos("team"),
            p.pos("member")
          ) == 1,
          "Choose an active leader or field volunteer"
        );
      }
      case "availability" -> {
        u.need("dispatch");
        d.row("select id from teams where id=? for update", p.pos("id"));
        d.check(
          d.run(
            "update teams set available=? where id=? and not exists(select 1 from assignments where active_team=?)",
            p.yes("available"),
            p.pos("id"),
            p.pos("id")
          ) == 1,
          "Team is assigned"
        );
      }
      case "enroll" -> {
        u.need("volunteer");
        var rows = d.all(
          "select * from volunteers where owner=? for update",
          me
        );
        Long loc = p.yes("consent") ? d.location(p) : null;
        long id;
        if (rows.isEmpty()) id = d.id(
          "insert into volunteers(owner,name,qualification) values(?,?,?)",
          me,
          p.str("name"),
          p.str("qualification")
        );
        else id = (long) rows.getFirst().get("id");
        d.run(
          "update volunteers set name=?,qualification=?,area=?,private_contact=?,location_id=?,verified=false where id=?",
          p.str("name"),
          p.str("qualification"),
          p.str("area"),
          p.opt("contact"),
          loc,
          id
        );
        if (
          !rows.isEmpty() && rows.getFirst().get("location_id") != null
        ) d.run(
          "delete from locations where id=?",
          rows.getFirst().get("location_id")
        );
        d.run("delete from volunteer_skills where volunteer_id=?", id);
        d.run("insert into volunteer_skills values(?,?)", id, p.pos("skill"));
      }
      case "verifyVolunteer" -> {
        u.need("verify");
        d.updateOne(
          "update volunteers set verified=true where id=?",
          p.pos("id")
        );
      }
      case "duty" -> {
        u.need("volunteer");
        d.updateOne(
          "update volunteers set available=? where owner=?",
          p.yes("available"),
          me
        );
      }
      case "offer" -> {
        u.need("dispatch");
        long v = p.pos("volunteer"),
          id = p.pos("incident");
        active(id);
        var who = d.row(
          "select * from volunteers where id=? and verified and available for update",
          v
        );
        long taskId = d.id(
          "insert into tasks(incident_id,volunteer_id,busy,status,stamp) values(?,?,?,'Offered',?)",
          id,
          v,
          v,
          d.now()
        );
        d.run(
          "insert into task_events(task_id,status,stamp) values(?,'Offered',?)",
          taskId,
          d.now()
        );
        if (who.get("owner") != null) d.notice(
          (long) who.get("owner"),
          "Task offer #" + id,
          "High"
        );
      }
      case "task" -> {
        var t = d.row(
          "select * from tasks where id=? and busy is not null for update",
          p.pos("id")
        );
        String to = p.str("status");
        boolean cancel = to.equals("Cancelled") && u.can("dispatch");
        if (!cancel) {
          u.need("volunteer");
          Db.allow(
            !d
              .all(
                "select id from volunteers where owner=? and id=?",
                me,
                t.get("volunteer_id")
              )
              .isEmpty()
          );
          d.check(
            switch (t.get("status").toString()) {
              case "Offered" -> List.of("Accepted", "Rejected").contains(to);
              case "Accepted" -> to.equals("Checked in");
              case "Checked in" -> to.equals("In progress");
              case "In progress" -> to.equals("Checked out");
              default -> false;
            },
            "Invalid task step"
          );
        }
        d.run(
          "insert into task_events(task_id,status,stamp) values(?,?,?)",
          t.get("id"),
          to,
          d.now()
        );
        d.run(
          "update tasks set status=?,busy=?,stamp=? where id=?",
          to,
          cancel || List.of("Checked out", "Rejected").contains(to)
            ? null
            : t.get("volunteer_id"),
          d.now(),
          t.get("id")
        );
      }
      default -> stock(u, a, p);
    }
  }
}
