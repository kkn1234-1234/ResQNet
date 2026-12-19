package in.resqnet;

import java.util.*;
import java.util.concurrent.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Component
class Live extends TextWebSocketHandler {

  private final Set<WebSocketSession> sockets = ConcurrentHashMap.newKeySet();

  public void afterConnectionEstablished(WebSocketSession s) {
    sockets.add(s);
  }

  public void afterConnectionClosed(WebSocketSession s, CloseStatus c) {
    sockets.remove(s);
  }

  void signal() {
    for (var s : sockets)
      try {
        synchronized (s) {
          if (s.isOpen()) s.sendMessage(new TextMessage("refresh"));
        }
      } catch (Exception e) {
        sockets.remove(s);
      }
  }
}

@Configuration
@EnableWebSocket
class SocketConfig implements WebSocketConfigurer {

  final Live live;

  @Value("${app.origin}")
  String origin;

  SocketConfig(Live live) {
    this.live = live;
  }

  public void registerWebSocketHandlers(WebSocketHandlerRegistry r) {
    r.addHandler(live, "/events").setAllowedOrigins(
      origin,
      "http://localhost:5174"
    );
  }
}
