package in.resqnet;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class AuthWindowTest {

  @Test
  void admitsFortyPerAddressThenReportsTheRemainingWindow() {
    var now = new AtomicLong(60_000);
    var window = new Security.AuthWindow(now::get);
    for (int i = 0; i < 40; i++) {
      assertEquals(0, window.retryAfterSeconds("first"));
    }
    assertEquals(60, window.retryAfterSeconds("first"));
    assertEquals(0, window.retryAfterSeconds("second"));
    now.set(102_450);
    assertEquals(18, window.retryAfterSeconds("first"));
    now.set(119_999);
    assertEquals(1, window.retryAfterSeconds("first"));
    now.set(120_000);
    assertEquals(0, window.retryAfterSeconds("first"));
  }
}
