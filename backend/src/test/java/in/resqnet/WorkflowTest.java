package in.resqnet;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest(
  properties = {
    "spring.datasource.url=jdbc:h2:mem:test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE",
    "spring.flyway.locations=classpath:db/migrations",
    "app.size=quick",
  }
)
class WorkflowTest extends Suite {}

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = "app.size=large")
class SpatialTest extends Suite {

  @Container
  static final PostgreSQLContainer<?> db = new PostgreSQLContainer<>(
    DockerImageName.parse("postgis/postgis:16-3.5").asCompatibleSubstituteFor(
      "postgres"
    )
  );

  @DynamicPropertySource
  static void props(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", db::getJdbcUrl);
    r.add("spring.datasource.username", db::getUsername);
    r.add("spring.datasource.password", db::getPassword);
    r.add(
      "spring.flyway.locations",
      () -> "classpath:db/migrations,classpath:db/postgis"
    );
  }

  @Test
  void spatial() {
    assertFalse(api.near(16.5, 80.64, 12).isEmpty());
    assertTrue(d.all("select id from incidents").size() >= 1000);
  }
}

abstract class Suite {

  @Autowired
  Api api;

  @Autowired
  Db d;

  Operator admin = new Operator(1, "admin", List.of(Seed.RIGHTS[0].split(" ")));

  Map<String, Object> body(Object... pairs) {
    var data = new HashMap<String, Object>();
    data.put("key", UUID.randomUUID().toString());
    for (int i = 0; i < pairs.length; i += 2) data.put(
      pairs[i].toString(),
      pairs[i + 1]
    );
    return data;
  }

  long act(String cmd, Object... pairs) {
    var b = body(pairs);
    b.put("action", cmd);
    return api.command(admin, b).get("id");
  }

  Map<String, Object> example() {
    return body(
      "action",
      "report",
      "district",
      "Guntur",
      "lat",
      16.3,
      "lng",
      80.43,
      "service",
      "Rescue",
      "category",
      "Flood",
      "severity",
      "High",
      "description",
      "Water crossing the bridge",
      "people",
      3,
      "assistance",
      "Boat"
    );
  }

  long ready() {
    long id = api.command(admin, example()).get("id");
    int v = 0;
    for (String s : List.of(
      "Under Verification",
      "Verified",
      "Awaiting Assignment"
    ))
      act("transition", "id", id, "version", v++, "status", s);
    return id;
  }

  @Test
  void historicalFixturesRespectCapacityAndLifecycle() {
    assertTrue(
      d
        .all(
          "select a.id from assignments a join teams t on t.id=a.team_id join incidents i on i.id=a.incident_id where i.people>t.capacity"
        )
        .isEmpty()
    );
    assertTrue(
      d
        .all(
          "select i.id from incidents i where i.status in ('Closed','Resolved') and not exists(select 1 from history h where h.incident_id=i.id and (h.event='Assigned' or h.event like 'assign · %'))"
        )
        .isEmpty()
    );
    assertTrue(
      d
        .all(
          "select a.id from assignments a join assignments b on a.team_id=b.team_id and a.id<b.id and a.started<b.ended and b.started<a.ended"
        )
        .isEmpty()
    );
  }

  @Test
  void ownershipMismatchLeavesNoNewReports() {
    int before = d.all("select id from incidents").size();
    var payload = example();
    payload.put("expectedOwner", 8);
    assertThrows(ResponseStatusException.class, () ->
      api.command(admin, payload)
    );
    assertEquals(before, d.all("select id from incidents").size());
  }

  @Test
  void permissions() {
    assertThrows(ResponseStatusException.class, () ->
      api.command(new Operator(10, "analyst", List.of()), example())
    );
  }

  @Test
  void idempotent() {
    var p = example();
    var result = api.command(admin, p);
    assertEquals(result, api.command(admin, p));
    p.put("people", 18);
    assertThrows(ResponseStatusException.class, () -> api.command(admin, p));
  }

  @Test
  void race() throws Exception {
    long a = ready(),
      b = ready();
    try (var pool = Executors.newFixedThreadPool(2)) {
      var futures = pool.invokeAll(
        List.<Callable<Long>>of(() -> assign(a), () -> assign(b))
      );
      long winner = futures.getFirst().get() + futures.getLast().get();
      assertTrue(winner == a || winner == b);
      act("transition", "id", winner, "version", 4, "status", "In Progress");
      act("transition", "id", winner, "version", 5, "status", "Resolved");
      assertTrue(
        d.all("select * from assignments where active_team=1").isEmpty()
      );
    }
  }

  long assign(long id) {
    try {
      return act("assign", "team", 1, "approved", true, "version", 3, "id", id);
    } catch (ResponseStatusException e) {
      assertEquals(409, e.getStatusCode().value());
      return 0;
    }
  }

  @Test
  void approvalRequiresConsentAndAnEligibleTeam() {
    long id = ready();
    assertThrows(ResponseStatusException.class, () ->
      act("assign", "id", id, "version", 3, "approved", false, "team", 1)
    );
    assertThrows(ResponseStatusException.class, () ->
      act("assign", "id", id, "version", 3, "approved", true, "team", 2)
    );
    assertEquals(
      3,
      d.row("select version from incidents where id=?", id).get("version")
    );
    assertTrue(
      d.all("select id from assignments where active_case=?", id).isEmpty()
    );
  }

  @Test
  void reassignmentAndCancellationReleaseCommitments() {
    long id = ready();
    assertEquals(id, assign(id));
    act("move", "type", "Reserve", "batch", 2, "qty", 3, "incident", id);
    act("reassign", "team", 4, "approved", true, "version", 4, "id", id);
    assertEquals(
      4L,
      d
        .row("select active_team from assignments where active_case=?", id)
        .get("active_team")
    );
    assertThrows(ResponseStatusException.class, () ->
      act("cancel", "id", id, "version", 4)
    );
    act("cancel", "id", id, "version", 5);
    assertTrue(
      d.all("select id from assignments where active_case=?", id).isEmpty()
    );
    assertEquals(
      "Released",
      d
        .row("select status from reservations where incident_id=?", id)
        .get("status")
    );
    assertEquals(
      0,
      d.row("select reserved from batches where id=2").get("reserved")
    );
    assertEquals(
      "Awaiting Assignment",
      d.row("select status from incidents where id=?", id).get("status")
    );
  }

  @Test
  void inventory() {
    long id = ready();
    act("move", "type", "Reserve", "batch", 1, "qty", 7, "incident", id);
    assertThrows(ResponseStatusException.class, () ->
      act("move", "type", "Out", "batch", 1, "qty", 2)
    );
    assertEquals(8, d.row("select * from batches where id=1").get("stock"));
  }

  @Test
  void capacity() {
    assertThrows(ResponseStatusException.class, () ->
      act("checkin", "shelter", 1, "qty", 7, "family", "A")
    );
    act("checkin", "shelter", 1, "qty", 6, "family", "B");
    assertEquals(
      100,
      d.row("select * from shelters where id=1").get("occupied")
    );
  }

  @Test
  void duplicate() {
    long a = ready(),
      b = ready();
    assertFalse(((List<?>) api.detail(a).get("matches")).isEmpty());
    act("relate", "id", a, "target", b, "version", 3, "decision", "Merge");
    act("relate", "id", a, "target", b, "version", 4, "decision", "Undo");
    assertEquals(
      "Awaiting Assignment",
      d.row("select * from incidents where id=?", a).get("status")
    );
  }

  @Test
  void invalidStep() {
    long id = api.command(admin, example()).get("id");
    assertThrows(ResponseStatusException.class, () ->
      act("transition", "id", id, "version", 0, "status", "Closed")
    );
  }

  @Test
  void similarity() {
    assertEquals(1, Cases.similarity("Bridge water", "Water bridge"), .001);
  }
}
