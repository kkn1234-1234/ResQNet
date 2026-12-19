package in.resqnet;

import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class Seed implements ApplicationRunner {

  static final String[] ROLES = {
    "admin",
    "officer",
    "dispatch",
    "leader",
    "volunteer",
    "ngo",
    "shelter",
    "citizen",
    "warehouse",
    "analyst",
  };
  static final String[] TITLES = {
    "Super Administrator",
    "Disaster Management Officer",
    "Emergency Dispatch Coordinator",
    "Rescue Team Leader",
    "Field Volunteer",
    "NGO Representative",
    "Shelter Manager",
    "Citizen",
    "Resource and Warehouse Manager",
    "Read-only Analyst",
  };
  static final String[] SERVICES = { "Rescue", "Supplies", "Transport" };
  static final String[] CATEGORIES = {
    "Flood",
    "Cyclone",
    "Earthquake",
    "Landslide",
    "Fire",
    "Drought",
    "Heatwave",
    "Infrastructure failure",
    "Other natural disasters",
  };
  static final String[] DISTRICTS = {
    "Vijayawada",
    "Guntur",
    "Mangalagiri",
    "Tenali",
    "Amaravati",
    "Kondapalli",
  };
  static final double[][] GEO = {
    { 16.506, 80.648 },
    { 16.306, 80.436 },
    { 16.435, 80.568 },
    { 16.24, 80.64 },
    { 16.57, 80.36 },
    { 16.62, 80.54 },
  };
  static final String[] RIGHTS = {
    "admin audit report verify dispatch field volunteer stock shelter ngo message donate simulate",
    "audit report verify dispatch field message",
    "report dispatch message",
    "report field message",
    "report volunteer message",
    "report ngo donate message",
    "report shelter message",
    "report donate",
    "report stock message",
    "",
  };
  final Db d;

  @Value("${app.demo}")
  boolean demo;

  @Value("${app.size}")
  String size;

  @Value("${DEMO_PASSWORD:Riverbend!42}")
  String password;

  final Random rng = new Random(42);

  Seed(Db d) {
    this.d = d;
  }

  long place(int i) {
    int k = i % 6;
    return d.id(
      "insert into locations(district,lat,lng) values(?,?,?)",
      DISTRICTS[k],
      GEO[k][0] + rng.nextDouble(-.036, .036),
      GEO[k][1] + rng.nextDouble(-.04, .04)
    );
  }

  private void seedEvent(long id, String event, long at) {
    d.run(
      "insert into history(incident_id,event,stamp) values(?,?,?)",
      id,
      event,
      at
    );
  }

  // Old fixtures used plain template text for original. User reports always hold JSON.
  // Restrict this one-time backfill to unedited fixture histories with a seeded assignment.
  private void backfillDemo() {
    for (var row : d.all(
      """
      select i.id,i.created,i.status,i.people,t.capacity,a.started,a.ended
        from incidents i join reports r on r.incident_id=i.id
        join assignments a on a.incident_id=i.id join teams t on t.id=a.team_id
       where i.version=0 and i.status in ('Resolved','Closed')
        and r.owner=8 and r.original not like '{%' and r.description=concat(r.original,' · Sector ',i.id)
        and a.approved_by=3 and a.outcome='Resolved' and a.ended=i.created+3600000
        and not exists (select 1 from history h where h.incident_id=i.id and (h.event='Assigned' or h.actor is not null))
      """
    )) {
      long id = (long) row.get("id"),
        t = (long) row.get("created"),
        start = (long) row.get("started");
      if ((int) row.get("people") > (int) row.get("capacity")) d.run(
        "update incidents set people=? where id=? and version=0",
        row.get("capacity"),
        id
      );
      seedEvent(id, "Under Verification", t + 10000);
      seedEvent(id, "Verified", t + 20000);
      seedEvent(id, "Awaiting Assignment", t + 30000);
      seedEvent(id, "Assigned", start);
      seedEvent(id, "In Progress", start + 10000);
      if ("Closed".equals(row.get("status"))) seedEvent(
        id,
        "Resolved",
        (long) row.get("ended") - 1
      );
      d.log(1L, "Backfilled synthetic timeline", id);
    }
  }

  @Transactional
  public void run(ApplicationArguments args) {
    if (!d.all("select code from roles").isEmpty()) {
      if (demo) backfillDemo();
      return;
    }
    for (int i = 0; i < ROLES.length; i++) {
      d.run("insert into roles values(?,?)", ROLES[i], TITLES[i]);
      for (String cap : RIGHTS[i].split(" "))
        if (!cap.isEmpty()) d.run(
          "insert into permissions values(?,?)",
          ROLES[i],
          cap
        );
    }
    if (!demo) return;
    boolean big = size.equals("large");
    long now = d.now(),
      day = 86400000;
    for (int i = 0; i < ROLES.length; i++) d.run(
      "insert into users(email,name,password_hash,role_code,active,verified) values(?,?,?,?,true,true)",
      ROLES[i] + "@demo.test",
      "Demo " + ROLES[i],
      new BCryptPasswordEncoder().encode(password),
      ROLES[i]
    );
    for (int i = 0; i < (big ? 20 : 6); i++) d.run(
      "insert into teams(name,service,location_id,capacity) values(?,?,?,?)",
      SERVICES[i % 3] + " " + (1 + i / 3),
      SERVICES[i % 3],
      place(i),
      10 + i * 3
    );
    d.run("insert into team_members values(1,4)");
    for (String name : SERVICES)
      d.run("insert into skills(name) values(?)", name);
    for (int i = 0; i < (big ? 100 : 8); i++) {
      d.run(
        "insert into volunteers(owner,name,qualification,area,verified) values(?,?,?,?,true)",
        i == 0 ? 5L : null,
        "Volunteer " + (i + 1),
        SERVICES[i % 3],
        DISTRICTS[i % 6]
      );
      d.run("insert into volunteer_skills values(?,?)", i + 1, (i % 3) + 1);
    }
    String[] notes = {
      "Four residents stranded near the footbridge",
      "Relief centre requests drinking water",
      "Families waiting for a shuttle",
      "Blanket delivery requested at the school",
      "Smoke reported at the depot",
      "Crop fields dry near the canal",
      "Heat stress at the market",
      "Road bridge damaged near the station",
      "Coastal erosion beside the jetty",
    };
    for (int i = 0; i < (big ? 1000 : 36); i++) {
      int k = i % 9;
      boolean closed = i >= (big ? 120 : 12);
      long t =
        now -
        (closed ? ((i % 60) + 1) * day + (i / 60) * 4200000L : i * 900000L);
      String status = closed
        ? i % 2 == 0
          ? "Closed"
          : "Resolved"
        : new String[] {
            "Reported",
            "Under Verification",
            "Verified",
            "Awaiting Assignment",
          }[i % 4];
      long id = d.id(
        "insert into incidents(location_id,category,severity,people,service,assistance,status,created) values(?,?,?,?,?,?,?,?)",
        place(i),
        CATEGORIES[k],
        new String[] { "Critical", "High", "Routine" }[(i + i / 7) % 3],
        closed ? Math.min(2 + (i % 20), 10 + 3 * (i % 3)) : 2 + (i % 20),
        SERVICES[i % 3],
        SERVICES[i % 3],
        status,
        t
      );
      d.run(
        "insert into reports values(?,?,?,?)",
        id,
        8,
        notes[k] + " · Sector " + (i + 1),
        notes[k]
      );
      d.run(
        "insert into history(incident_id,event,stamp) values(?,'Reported',?)",
        id,
        t
      );
      if (!status.equals("Reported")) seedEvent(
        id,
        "Under Verification",
        t + 10000
      );
      if (
        closed ||
        status.equals("Verified") ||
        status.equals("Awaiting Assignment")
      ) seedEvent(id, "Verified", t + 20000);
      if (closed || status.equals("Awaiting Assignment")) seedEvent(
        id,
        "Awaiting Assignment",
        t + 30000
      );
      if (closed) {
        long started = t + ((i % 15) + 1) * 60000L;
        seedEvent(id, "Assigned", started);
        seedEvent(id, "In Progress", started + 10000);
        seedEvent(id, "Resolved", t + 3600000);
        if (status.equals("Closed")) seedEvent(id, "Closed", t + 3610000);
        d.run(
          "insert into assignments(incident_id,team_id,approved_by,started,ended,outcome) values(?,?,3,?,?,'Resolved')",
          id,
          (i % 3) + 1,
          t + ((i % 15) + 1) * 60000L,
          t + 3600000
        );
      }
    }
    for (int i = 0; i < (big ? 15 : 4); i++) {
      long id = d.id(
        "insert into shelters(name,location_id,access_info,capacity,food,water) values(?,?,?,100,?,?)",
        DISTRICTS[i % 6] + " Hall " + (i + 1),
        place(i),
        "Ramp and step-free entrance",
        30 * i,
        160
      );
      int n = i == 0 ? 94 : rng.nextInt(10, 75);
      d.run(
        "insert into occupancy(shelter_id,family,qty,arrived) values(?,?,?,?)",
        id,
        "Demo group " + id,
        n,
        now - day
      );
      d.run("update shelters set occupied=? where id=?", n, id);
    }
    for (int i = 0; i < (big ? 10 : 3); i++) {
      d.run(
        "insert into warehouses(name,location_id) values(?,?)",
        DISTRICTS[i % 6] + " Depot " + (i + 1),
        place(i)
      );
      d.run(
        "insert into organizations(owner,name,verified) values(6,?,true)",
        "Relief Circle " + (i + 1)
      );
    }
    d.run("insert into suppliers(name) values('Training co-operative')");
    String[] names =
      "Food packages,Drinking water,Blankets,Ambulances,Transport vehicles,Equipment kits,Temporary accommodation,Relief supplies,Stretchers,Water tanks,Tarps,Lanterns,Radios,Batteries,Chargers,Ropes,Life jackets,Boats,Pumps,Buckets,Gloves,Helmets,Towels,Raincoats,Shoes,Mats,Beds,Chairs,Tables,Soap,Detergent,Sanitary kits,Baby kits,Mosquito nets,Sandbags,Generators,Tool kits,Utensils,Stoves,Storage bins,Wheelchairs,Crutches,Tents,Flashlights,Flags,Vests,Shovels,Carts,Filters,Cots".split(
        ","
      );
    for (int i = 0; i < (big ? 50 : 10); i++) {
      d.run("insert into resources(name,minimum) values(?,20)", names[i]);
      int qty = i % 4 == 0 ? 8 : 80 + i;
      long b = d.id(
        "insert into batches(warehouse_id,resource_id,supplier_id,lot,stock) values(?,?,1,?,?)",
        1 + (i % (big ? 10 : 3)),
        i + 1,
        "AP-" + (100 + i),
        qty
      );
      d.run(
        "insert into movements(batch_id,action,qty,stamp) values(?,'In',?,?)",
        b,
        qty + 21,
        now - 30 * day
      );
      for (int a = 1; a <= 6; a++) d.run(
        "insert into movements(batch_id,action,qty,stamp) values(?,'Out',?,?)",
        b,
        a,
        now - a * day
      );
    }
    d.run(
      "insert into requests(resource_id,shelter_id,qty,stamp) values(1,1,70,?)",
      now
    );
    d.run(
      "insert into campaigns(org_id,name,resource_id,goal) values(1,'Food for shelter kitchens',1,250)"
    );
    for (int i = 0; i < 60; i++) d.run(
      "insert into weather(district,rainfall,temperature,wind,humidity,stamp) values(?,?,?,?,?,?)",
      DISTRICTS[i % 6],
      rng.nextInt(100),
      25 + rng.nextInt(12),
      rng.nextInt(60),
      50 + rng.nextInt(40),
      now - i * 3600000L
    );
    for (long i = 1; i <= 10; i++) d.notice(
      i,
      "Training session ready. Use fictional information only.",
      "Routine"
    );
    d.run(
      "insert into models values('tfidf-42-v1','Synthetic training corpus')"
    );
    d.log(1L, "Demo initialized", size);
  }
}
