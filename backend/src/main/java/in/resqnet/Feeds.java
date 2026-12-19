package in.resqnet;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.*;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
class Feeds {

  @Value("${FEEDS:false}")
  boolean enabled;

  final Db d;
  final HttpClient http = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(2))
    .build();
  volatile long updated;
  List<Map<String, Object>> cache = List.of();

  Feeds(Db d) {
    this.d = d;
  }

  static final String[] names = {
    "Open-Meteo",
    "NASA EONET",
    "Microsoft Planetary Computer",
  };
  static final String[] links = {
    "https://api.open-meteo.com/v1/forecast?latitude=16.51&longitude=80.65&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m",
    "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=3",
    "https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a/items?bbox=80.3,16.2,80.8,16.7&limit=1",
  };

  Map<String, Object> read(int i) {
    if (enabled) for (int n = 0; n < 2; n++) {
      try {
        var request = HttpRequest.newBuilder(URI.create(links[i]))
          .timeout(Duration.ofSeconds(3))
          .GET()
          .build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) continue;
        JsonNode data = d.mapper.readTree(response.body());
        String summary = switch (i) {
          case 0 -> {
            var v = data.required("current");
            yield "Vijayawada · " +
              v.required("time").asText() +
              " UTC · " +
              v.required("temperature_2m") +
              " °C, " +
              v.required("rain") +
              " mm rain, " +
              v.required("wind_speed_10m") +
              " km/h, " +
              v.required("relative_humidity_2m") +
              "% humidity";
          }
          case 1 -> "Global event sample · " +
            data.required("events").required(0).required("title").asText();
          default -> {
            var f = data.required("features").required(0);
            yield "Sentinel-2 · " +
              f.required("id").asText() +
              " · " +
              f.required("properties").required("datetime").asText();
          }
        };
        return Map.of(
          "source",
          names[i],
          "status",
          "Provider response",
          "summary",
          summary,
          "stamp",
          d.now(),
          "link",
          links[i]
        );
      } catch (Exception ignored) {}
    }
    return Map.of(
      "source",
      names[i],
      "status",
      enabled ? "Unavailable · simulated" : "Disabled · simulated",
      "summary",
      List.of(
        "Vijayawada · use the local weather table",
        "Fictional flood exercise near Guntur",
        "Training scene AP-42 · metadata only"
      ).get(i),
      "stamp",
      d.now(),
      "link",
      links[i]
    );
  }

  @GetMapping("/api/feeds")
  synchronized List<Map<String, Object>> get() {
    if (cache.isEmpty() || d.now() - updated > 900000) {
      var futures = List.of(0, 1, 2)
        .stream()
        .map(i -> CompletableFuture.supplyAsync(() -> read(i)))
        .toList();
      cache = futures.stream().map(CompletableFuture::join).toList();
      updated = d.now();
    }
    return cache;
  }
}
