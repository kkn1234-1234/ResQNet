package in.resqnet;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class NotificationTest {

  @Test
  void onlyAlertRecipientsReceiveLowStockNotice() {
    Db db = mock(Db.class);
    when(db.row(startsWith("select b.stock-b.reserved"), eq(9L))).thenReturn(
      Map.of("available", 3, "minimum", 5, "name", "Water")
    );
    when(
      db.all(startsWith("select id from users where active and alerts"))
    ).thenReturn(List.of(Map.of("id", 17L)));
    new Logistics(db).move(2, 9, "Out", 4);
    verify(db).notice(17, "Low stock · Water #9", "High");
    verify(db, times(1)).notice(anyLong(), anyString(), anyString());
  }

  @Test
  void unauthorizedMovementDoesNotReachTheDatabase() {
    Db db = mock(Db.class);
    var analyst = new Operator(10, "analyst", List.of());
    var data = new Input(Map.of("type", "In", "batch", 1, "qty", 1));
    var failure = assertThrows(ResponseStatusException.class, () ->
      new Logistics(db).stock(analyst, "move", data)
    );
    assertEquals(403, failure.getStatusCode().value());
    verifyNoInteractions(db);
  }
}
