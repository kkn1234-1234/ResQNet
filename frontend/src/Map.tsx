import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import "leaflet.heat";
import "leaflet.markercluster/dist/MarkerCluster.css";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp, active, Row, api, stamp } from "./kit";
import { Expand, Minimize } from "lucide-react";
export const center: [number, number] = [16.44, 80.55];
const colors: Record<string, string> = {
  Critical: "#d23c50",
  High: "#e99026",
  Routine: "#079c89",
};
function point(r: Row): [number, number] {
  return [Number(r.lat), Number(r.lng)];
}
const pin = (color: string, text: string) =>
  L.divIcon({
    className: "pin",
    html: '<span style="background:' + color + '">' + text + "</span>",
    iconSize: [26, 26],
  });
type Props = {
  items: Row[];
  full?: boolean;
  pick?: (p: L.LatLng) => void;
  chosen?: Row;
};
export function MapView({ items, full, pick, chosen }: Props) {
  const { s } = useApp(),
    navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const [wide, expand] = useState(false),
    [focus, setFocus] = useState(center),
    [radius, range] = useState(15),
    [search, find] = useState(""),
    [line, route] = useState(""),
    [matches, nearby] = useState<Row[]>([]),
    [warning, warn] = useState("");
  const [layers, set] = useState<string[]>(["Incidents", "Shelters"]);
  const picker = useRef(pick);
  picker.current = pick;
  useEffect(() => {
    const m = L.map(box.current!, {
      zoomSnap: 0.1,
      minZoom: 9,
      maxZoom: 15,
      scrollWheelZoom: !!full,
      attributionControl: false,
    }).setView(center, 10);
    map.current = m;
    L.imageOverlay("/region.svg", [
      [15.65, 79.5],
      [17.25, 81.6],
    ]).addTo(m);
    m.on("click", (e) => {
      if (picker.current) picker.current(e.latlng);
      else if (full) setFocus([e.latlng.lat, e.latlng.lng]);
    });
    const observer = new ResizeObserver(() => {
      if (map.current === m) m.invalidateSize();
    });
    observer.observe(box.current!);
    const fit = () =>
      m.fitBounds(
        [
          [16.19, 80.29],
          [16.68, 80.72],
        ],
        { padding: [7, 7], animate: false },
      );
    fit();
    const timer = setTimeout(fit, 150);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      map.current = null;
      m.remove();
    };
  }, [full]);
  useEffect(() => {
    if (!full) return;
    let ignore = false;
    api("near?lat=" + focus[0] + "&lng=" + focus[1] + "&km=" + radius)
      .then((x) => {
        if (!ignore) {
          nearby(x);
          warn("");
        }
      })
      .catch(() => {
        if (!ignore) warn("Distance query unavailable");
      });
    return () => {
      ignore = true;
    };
  }, [focus, radius, full, s]);
  const places = [
    ...s.shelters.filter((x) => x.opened && x.occupied < x.capacity),
    ...s.teams.filter((x) => x.available && !x.incident_id),
    ...s.warehouses.filter((w) =>
      s.batches.some(
        (b) => b.warehouse_id === w.id && !b.expired && b.stock > b.reserved,
      ),
    ),
  ];
  const close = matches.flatMap((m) =>
    places
      .filter((x) => x.location_id === m.id)
      .map((x) => ({ ...x, km: m.km }) as Row),
  );
  useEffect(() => {
    const m = map.current!,
      over = L.layerGroup().addTo(m);
    const put = (x: Row, color: string, label: string, title: string) =>
      L.marker(point(x), { icon: pin(color, label), title })
        .bindTooltip(
          Object.assign(document.createElement("span"), { innerText: title }),
        )
        .addTo(over);
    if (chosen) put(chosen, "#1559b2", "+", "Selected report position");
    const visible = items.filter((x) =>
      [x.district, x.description, x.category]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
    if (layers.includes("Incidents")) {
      const group = L.markerClusterGroup({
        maxClusterRadius: 16,
        showCoverageOnHover: false,
        iconCreateFunction: (c) =>
          pin(
            c
              .getAllChildMarkers()
              .some((m) => m.options.title?.includes("Critical"))
              ? "#d23c50"
              : "#173e5d",
            String(c.getChildCount()),
          ),
      });
      visible.forEach((x) =>
        group.addLayer(
          L.marker(point(x), {
            icon: pin(colors[x.severity], "!"),
            title: "#" + x.id + " " + x.category + " · " + x.severity,
          }).on("click", () => !pick && navigate("/incidents/" + x.id)),
        ),
      );
      over.addLayer(group);
    }
    if (!pick) {
      const add = (
        layer: string,
        list: Row[],
        label: string,
        color: string,
      ) => {
        if (layers.includes(layer))
          list.forEach((x) => put(x, color, label, x.name));
      };
      add("Shelters", s.shelters, "S", "#266db7");
      add("Teams", s.teams, "T", "#31415e");
      add("Warehouses", s.warehouses, "W", "#785abd");
      add(
        "Volunteers",
        s.volunteers.filter((x) => x.lat != null),
        "V",
        "#037b65",
      );
      add(
        "Hospitals",
        [
          { lat: 16.49, lng: 80.61, name: "Training hospital A" },
          { lat: 16.31, lng: 80.45, name: "Training hospital B" },
        ],
        "+",
        "#b33052",
      );
      if (layers.includes("Zones"))
        for (const [i, j] of [
          [16.25, 80.44],
          [16.52, 80.44],
          [16.25, 80.67],
          [16.52, 80.67],
        ])
          L.rectangle(
            [
              [i - 0.135, j - 0.115],
              [i + 0.135, j + 0.115],
            ],
            { dashArray: "6", color: "#477b7e", weight: 2, fillOpacity: 0.04 },
          )
            .bindTooltip("Exercise zone " + i + " / " + j)
            .addTo(over);
      for (const name of ["Heatmap", "Shortages"])
        if (layers.includes(name)) {
          const points =
            name === "Heatmap"
              ? visible
              : s.warehouses.filter((w) =>
                  s.batches.some(
                    (b) =>
                      w.id === b.warehouse_id &&
                      (b.expired || b.stock - b.reserved < b.minimum),
                  ),
                );
          if (points.length)
            L.heatLayer(
              points.map((x) => [x.lat, x.lng, 1] as L.HeatLatLngTuple),
              { radius: 42, blur: 28, maxZoom: 10 },
            ).addTo(over);
        }
      if (full) {
        L.circle(focus, {
          radius: radius * 1000,
          color: "#087f86",
          weight: 1,
          dashArray: "4",
          fillOpacity: 0.055,
        }).addTo(over);
        L.circleMarker(focus, { radius: 5, color: "#163754" }).addTo(over);
        const dest = close.find((x) => x.name === line);
        if (dest)
          L.polyline(
            [focus, [(focus[0] + dest.lat) / 2, focus[1]], point(dest)],
            { color: "#2356ae", dashArray: "8", weight: 4 },
          ).addTo(over);
      }
    }
    return () => {
      over.clearLayers();
      m.removeLayer(over);
    };
  }, [s, items, chosen, focus, radius, line, matches, layers, search]);
  useEffect(() => {
    const timer = setTimeout(() => map.current?.invalidateSize(), 120);
    return () => clearTimeout(timer);
  }, [wide]);
  return (
    <div className={wide ? "wideMap" : ""}>
      {full && (
        <div className="tools filters">
          <input
            aria-label="Search district"
            placeholder="Find district or incident"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <button
            onClick={() => {
              const x = items.find(
                (x) =>
                  x.district.toLowerCase().includes(search.toLowerCase()) ||
                  x.description.toLowerCase().includes(search.toLowerCase()) ||
                  x.category.toLowerCase().includes(search.toLowerCase()),
              );
              if (x) {
                setFocus(point(x));
                map.current?.setView(point(x), 12);
                warn("");
              } else warn("No matching incident");
            }}
          >
            Locate
          </button>
          <label>
            Radius {radius} km
            <input
              type="range"
              min={1}
              max={65}
              value={radius}
              onChange={(e) => range(+e.target.value)}
            />
          </label>
          <button onClick={() => expand(!wide)}>
            {wide ? <Minimize /> : <Expand />}
            {wide ? "Restore" : "Full screen"}
          </button>
        </div>
      )}
      <div className={"map " + (full ? "large" : "")} ref={box} />
      <div className="legend">
        {Object.entries(colors).map(([k, v]) => (
          <span key={k}>
            <i style={{ background: v }} />
            {k}
          </span>
        ))}
        {!pick && (
          <span>
            <i style={{ background: "#266db7" }} />
            Shelter
          </span>
        )}
        <small>Simulated geography</small>
      </div>
      {full && (
        <>
          <div className="tools filters">
            {[
              "Incidents",
              "Shelters",
              "Teams",
              "Warehouses",
              "Hospitals",
              "Volunteers",
              "Zones",
              "Heatmap",
              "Shortages",
            ].map((l) => (
              <label key={l}>
                <input
                  type="checkbox"
                  checked={layers.includes(l)}
                  onChange={() =>
                    set(
                      layers.includes(l)
                        ? layers.filter((x) => x !== l)
                        : [...layers, l],
                    )
                  }
                />
                {l}
              </label>
            ))}
          </div>
          <p>
            Click to move the geofence.{" "}
            {warning || close.length + " available sites in range"}.
            Illustrative path only. Travel safety is unknown.
          </p>
          <select
            aria-label="Simulated route"
            value={line}
            onChange={(e) => route(e.target.value)}
          >
            <option value="">Route to a nearby site</option>
            {close.map((x) => (
              <option key={x.location_id} value={x.name}>
                {x.name} · {x.km.toFixed(1)} km
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
export function Atlas() {
  const { s } = useApp(),
    [day, set] = useState(0),
    [play, start] = useState(false);
  useEffect(() => {
    if (!play) return;
    const timer = setInterval(() => set((d) => Math.max(d - 1, 0)), 750);
    return () => clearInterval(timer);
  }, [play]);
  useEffect(() => {
    if (!day) start(false);
  }, [day]);
  const at = Date.now() - day * 86400000;
  const items = s.cases.filter((x) =>
    day ? x.created <= at && x.created >= at - 86400000 : active(x),
  );
  return (
    <section>
      <div className="row">
        <h2>
          {day ? "Reports in 24 hours ending " + stamp(at) : "Active incidents"}{" "}
          · {items.length}
        </h2>
        <div className="tools">
          <input
            aria-label="Days ago"
            type="range"
            min="0"
            max="60"
            value={day}
            onChange={(e) => set(+e.target.value)}
          />
          <button
            onClick={() => {
              if (!day) set(30);
              start(!play);
            }}
          >
            {play ? "Pause" : "Replay"}
          </button>
        </div>
      </div>
      <MapView items={items} full />
    </section>
  );
}
