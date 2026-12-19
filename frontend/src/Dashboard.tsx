import { freeUnits, firstAssignmentTimes } from "./kit";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  Activity,
  TriangleAlert,
  Users,
  House,
  ArrowUpRight,
  ChevronRight,
  Waves,
  Flame,
  Wind,
  Building2,
  Boxes,
  ClipboardCheck,
  HeartHandshake,
  Bell,
  Clock,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  useApp,
  active,
  total,
  pct,
  stamp,
  Row,
  Badge,
  Table,
  CaseLink,
  Export,
  api,
  levels,
  categories,
  districts,
} from "./kit";
import { MapView } from "./Map";
import { ReportButton } from "./Incidents";
import { t } from "./language";
const day = 86400000;
function chart(data: Row[], key = "reports") {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -28, top: 10, right: 15 }}>
          <defs>
            <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#0eab9b" stopOpacity=".32" />
              <stop offset="100%" stopColor="#0eab9b" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 5"
            vertical={false}
            stroke="#90a8bb55"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            fontSize={11}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            fontSize={11}
          />
          <Tooltip contentStyle={{ color: "#184252" }} />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey={key}
            stroke="#08a291"
            strokeWidth={2.5}
            fill="url(#fade)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
type Metric = [string, string | number, typeof Activity, string];
function Metrics({ data }: { data: Metric[] }) {
  return (
    <div className="metrics">
      {data.map(([title, n, Icon, sub]) => (
        <section key={title}>
          <div>
            <small>{t(title)}</small>
            <strong>{n}</strong>
            <p>{sub}</p>
          </div>
          <div className="tile">
            <Icon />
          </div>
        </section>
      ))}
    </div>
  );
}
const shortcuts: Record<string, [string, string]> = {
  officer: ["Review incoming reports", "incidents?status=Review"],
  dispatch: ["Awaiting assignment", "incidents?status=Awaiting+Assignment"],
  leader: ["My team assignments", "incidents?scope=team"],
  volunteer: ["My field tasks", "volunteers"],
  ngo: ["Relief campaigns", "organizations"],
  shelter: ["Manage arrivals", "shelters"],
  citizen: ["My reports", "incidents?scope=mine"],
  warehouse: ["Stock and requests", "inventory"],
  analyst: ["Performance reports", "reports"],
};
const mean = (a: number[]) =>
  a.length
    ? (a.reduce((n, x) => n + x, 0) / a.length / 60000).toFixed(1) + " min"
    : "—";
export function Dashboard({ page }: { page: string }) {
  const { s } = useApp(),
    [period, filter] = useState(30),
    [series, choose] = useState("Incidents");
  const feeds = useQuery({
    queryKey: ["feeds"],
    queryFn: () => api("feeds"),
    enabled: page === "" || page === "reports",
    refetchInterval: 900000,
  });
  const { data, error, isLoading } = useQuery({
    queryKey: ["forecast"],
    queryFn: () => api("forecast"),
    enabled: page === "forecasts",
  });
  const now = Date.now(),
    cases = s.cases.filter((x) => x.created >= now - period * day),
    open = cases.filter(active),
    urgent = open.filter((x) => x.severity === "Critical");
  const registered = s.teams.filter((x) => x.available && !x.incident_id),
    beds = total(s.shelters, "capacity"),
    used = total(s.shelters, "occupied"),
    pending = s.requests.filter((x) => x.status === "Pending"),
    low = s.batches.filter((x) => freeUnits(x) < x.minimum);
  const assigned = s.assignments.filter((x) => x.active_team),
    complete = s.assignments.filter((x) => x.outcome === "Resolved");
  const waiting = open.filter((x) =>
    ["Under Verification", "Reported", "Reopened"].includes(x.status),
  );
  const available = s.volunteers.filter(
    (v) => v.verified && v.available && !s.tasks.some((x) => x.busy === v.id),
  );
  const role = s.me.role_code,
    shortcut = shortcuts[role],
    priority = [...open].sort(
      (a, b) => levels.indexOf(a.severity) - levels.indexOf(b.severity),
    );
  const focus =
    role === "citizen"
      ? cases.filter((c) => c.owner === s.me.id)
      : role === "officer"
        ? waiting
        : role === "dispatch"
          ? open.filter((c) => c.status === "Awaiting Assignment")
          : role === "leader"
            ? open.filter((c) =>
                s.team_members.some(
                  (x) => x.member_id === s.me.id && x.team_id === c.team_id,
                ),
              )
            : priority;
  function distribution(field: string, options: string[]) {
    return options
      .map((name) => ({
        name,
        reports: cases.filter((x) => x[field] === name).length,
        active: open.filter((x) => x[field] === name).length,
      }))
      .sort((a, b) => b.reports - a.reports);
  }
  if (page === "forecasts")
    return (
      <section>
        <div className="row">
          <h2>Next day · simulated demand</h2>
          {data && (
            <select value={series} onChange={(e) => choose(e.target.value)}>
              {Object.keys(data).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
        {isLoading ? (
          <div className="skeleton" />
        ) : error ? (
          <p>Forecast unavailable. Check the AI service.</p>
        ) : (
          data && (
            <>
              <h1>{data[series].next.toFixed(1)} units</h1>
              <p>
                Empirical range {data[series].lower.toFixed(1)}–
                {data[series].upper.toFixed(1)} · recent 90th percentile
                absolute error. No coverage guarantee.
              </p>
              {data[series].sparse && (
                <p className="warning">
                  Sparse observations. Treat this estimate as exploratory.
                </p>
              )}
              {chart(
                data[series].history.map((v: number, i: number) => ({
                  label: "D" + (i - 59),
                  units: v,
                })),
                "units",
              )}
              <Table
                rows={["ridge", "movingAverage"].map((model) => ({
                  model,
                  ...Object.fromEntries(
                    Object.entries<number>(data[series][model]).map(
                      ([k, v]) => [k, v.toFixed(2)],
                    ),
                  ),
                }))}
                cols={["model", "mae", "rmse", "smape"]}
              />
              <p>
                Daily totals, UTC · rolling seven-day input. Missing days use
                zero. Volunteer demand counts recorded task offers. Error
                measured on the final quarter. sMAPE in percent.
              </p>
            </>
          )
        )}
      </section>
    );
  if (page === "quality" || page === "ai") {
    const issues = s.cases
      .map((x) => ({
        ...x,
        issue: [
          !x.assistance || !x.description ? "Missing information" : "",
          Math.abs(x.lat) > 90 || Math.abs(x.lng) > 180
            ? "Invalid location"
            : "",
          active(x) && now - x.created > 2 * day ? "Stale" : "",
          !x.team_id && ["Assigned", "In Progress"].includes(x.status)
            ? "Assignment incomplete"
            : "",
          open.some(
            (y) =>
              y.id !== x.id &&
              x.district === y.district &&
              x.service === y.service,
          )
            ? "Check overlap"
            : "",
        ]
          .filter(Boolean)
          .join(", "),
      }))
      .filter((x) => x.issue);
    return (
      <section>
        <h2>
          {page === "quality" ? "Data quality flags" : "Pending human review"}
        </h2>
        <p>
          {page === "quality"
            ? "Overlap is a broad district and service check. Open a record to score nearby reports."
            : "Open a report to request model advice and review the original evidence."}
        </p>
        <Table
          rows={page === "quality" ? issues : waiting}
          cols={[
            "id",
            "district",
            "category",
            "status",
            page === "quality" ? "issue" : "severity",
          ]}
          actions={(x) => <CaseLink id={x.id} />}
        />
      </section>
    );
  }
  if (page === "reports") {
    const elapsed = (a: Row[], k: string) =>
      mean(
        a
          .map(
            (x) => x[k] - s.cases.find((i) => i.id === x.incident_id)?.created,
          )
          .filter((n) => n >= 0),
      );
    const report = Object.entries({
      "Time to assignment": mean(firstAssignmentTimes(s.cases, s.assignments)),
      "Time to resolution": elapsed(complete, "ended"),
      "Active team utilization": pct(assigned.length, s.teams.length),
      "Inventory reserved": pct(
        total(s.batches, "reserved"),
        total(s.batches, "stock"),
      ),
      "Unfilled units": total(pending, "qty"),
      "Merged report rate": pct(
        s.cases.filter((c) => c.status === "Merged").length,
        s.cases.length,
      ),
      Occupancy: pct(used, beds),
      "Volunteer utilization": pct(
        s.tasks.filter((x) => x.busy).length,
        s.volunteers.length,
      ),
      "Assignment conflicts this process": pct(s.conflicts, s.attempts),
      "Available volunteers": available.length,
      "Low batches": low.length,
    }).map(([metric, value]) => ({ metric, value }));
    return (
      <div className="stack">
        <section>
          <div className="row">
            <h2>Operations performance · all records</h2>
            <Export rows={report} name="performance" />
          </div>
          <Table rows={report} cols={["metric", "value"]} limit={15} />
        </section>
        <div className="grid2">
          {[
            ["district", districts],
            ["category", categories],
            ["severity", levels],
          ].map(([k, options]) => (
            <section key={String(k)}>
              <h2>30 days by {k}</h2>
              <Table
                rows={distribution(String(k), options as string[])}
                cols={["name", "reports", "active"]}
              />
            </section>
          ))}
          <section>
            <h2>Daily resolutions · two weeks</h2>
            {chart(
              Array.from({ length: 14 }, (_, i) => ({
                label: String(i - 13),
                resolved: complete.filter(
                  (x) => Math.floor((now - x.ended) / day) === 13 - i,
                ).length,
              })),
              "resolved",
            )}
          </section>
        </div>
        <section>
          <h2>External data sources</h2>
          <p>
            Reference only. No public warnings. Cache refreshes every 15
            minutes.
          </p>
          {feeds.error && <p>Provider status unavailable</p>}
          {feeds.data?.map((x: Row) => (
            <div key={x.source} className="line">
              <div className="row">
                <a target="_blank" rel="noreferrer" href={x.link}>
                  {x.source}
                </a>
                <small>
                  {x.status} · checked {stamp(x.stamp)}
                </small>
              </div>
              <p>{x.summary}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }
  const mine = s.volunteers.find((v) => v.owner === s.me.id);
  const tasks = mine ? s.tasks.filter((x) => x.volunteer_id === mine.id) : [];
  const orgIds = new Set(
    s.organizations.filter((x) => x.owner === s.me.id).map((x) => x.id),
  );
  const campaigns = s.campaigns.filter((x) => orgIds.has(x.org_id));
  const donationIds = new Set(campaigns.map((x) => x.id));
  const donations = s.donations.filter((x) => donationIds.has(x.campaign_id));
  const availableBeds = s.shelters
    .filter((h) => h.opened)
    .reduce((sum, h) => sum + h.capacity - h.occupied, 0);
  const completedInWindow = complete.filter(
    (x) => x.ended >= now - period * day,
  );
  const unread: Metric = [
    "Unread notices",
    s.notices.filter((n) => !n.seen).length,
    Bell,
    "In your inbox",
  ];
  const readyTeams: Metric = [
    "Teams available",
    registered.length,
    Users,
    assigned.length + " assigned",
  ];
  const metrics: Record<string, Metric[]> = {
    officer: [
      [
        "Review required",
        waiting.length,
        ClipboardCheck,
        "New, reopened or in review",
      ],
      [
        "Critical reviews",
        waiting.filter((c) => c.severity === "Critical").length,
        TriangleAlert,
        "Awaiting verification",
      ],
      [
        "Verified",
        open.filter((c) => c.status === "Verified").length,
        Activity,
        "Ready for the dispatch queue",
      ],
      unread,
    ],
    dispatch: [
      ["Awaiting assignment", focus.length, Clock, "In the selected period"],
      [
        "Critical waiting",
        focus.filter((c) => c.severity === "Critical").length,
        TriangleAlert,
        "Need team approval",
      ],
      readyTeams,
      [
        "Volunteers ready",
        available.length,
        HeartHandshake,
        "Verified and free",
      ],
    ],
    leader: [
      ["Team incidents", focus.length, Users, "Your assigned teams"],
      [
        "Awaiting start",
        focus.filter((c) => c.status === "Assigned").length,
        Clock,
        "Approved assignments",
      ],
      [
        "In Progress",
        focus.filter((c) => c.status === "In Progress").length,
        Activity,
        "Work under way",
      ],
      unread,
    ],
    volunteer: [
      [
        "My offers",
        tasks.filter((x) => x.status === "Offered").length,
        HeartHandshake,
        "Awaiting your response",
      ],
      [
        "Active tasks",
        tasks.filter((x) => x.busy && x.status !== "Offered").length,
        Activity,
        "Accepted or in progress",
      ],
      [
        "Completed tasks",
        tasks.filter((x) => x.status === "Checked out").length,
        ClipboardCheck,
        "All checkouts",
      ],
      unread,
    ],
    ngo: [
      [
        "My campaigns",
        campaigns.length,
        HeartHandshake,
        orgIds.size + " organizations",
      ],
      [
        "To distribute",
        donations.filter((x) => !x.delivered).length,
        Boxes,
        "Outstanding contributions",
      ],
      [
        "Units donated",
        total(donations, "qty"),
        Users,
        "Across your campaigns",
      ],
      [
        "Units distributed",
        total(
          donations.filter((x) => x.delivered),
          "qty",
        ),
        ClipboardCheck,
        "Recorded destinations",
      ],
    ],
    shelter: [
      [
        "Open shelters",
        s.shelters.filter((h) => h.opened).length,
        House,
        availableBeds + " usable spaces",
      ],
      [
        "Near capacity",
        s.shelters.filter((h) => h.opened && h.occupied >= 0.9 * h.capacity)
          .length,
        TriangleAlert,
        "At least 90% occupied",
      ],
      [
        "Shelter occupancy",
        pct(used, beds),
        Users,
        used + " people checked in",
      ],
      [
        "Supply requests",
        pending.filter((r) => r.shelter_id).length,
        Boxes,
        "Pending for shelters",
      ],
    ],
    citizen: [
      [
        "Reports I filed",
        focus.length,
        ClipboardCheck,
        "In the selected period",
      ],
      [
        "Still open",
        focus.filter(active).length,
        Activity,
        "Reports in the queue",
      ],
      ["Usable spaces", availableBeds, House, "At open shelters"],
      unread,
    ],
    warehouse: [
      [
        "Depots",
        s.warehouses.length,
        Building2,
        s.batches.length + " tracked batches",
      ],
      ["Low stock", low.length, TriangleAlert, "Batches below minimum"],
      [
        "Reserved units",
        total(s.batches, "reserved"),
        Boxes,
        "Held for incidents",
      ],
      [
        "Unfilled units",
        total(pending, "qty"),
        Clock,
        pending.length + " requests",
      ],
    ],
    analyst: [
      [
        "Period reports",
        cases.length,
        ClipboardCheck,
        open.length + " still active",
      ],
      [
        "Critical share",
        pct(urgent.length, open.length),
        TriangleAlert,
        "Of active incidents",
      ],
      [
        "Team utilization",
        pct(assigned.length, s.teams.length),
        Users,
        "Current assignments",
      ],
      [
        "Mean time in field",
        mean(completedInWindow.map((x) => x.ended - x.started)),
        Clock,
        completedInWindow.length + " resolutions",
      ],
    ],
  };
  return (
    <div className="stack">
      <div className="row">
        <div>
          <h1>{t("Command centre")}</h1>
          <p>Andhra Pradesh · {s.roles.find((x) => x.code === role)?.title}</p>
        </div>
        <div className="tools">
          <select
            aria-label="Time window"
            value={period}
            onChange={(e) => filter(+e.target.value)}
          >
            {[1, 7, 30, 90].map((n) => (
              <option key={n} value={n}>
                Last {n === 1 ? "24 hours" : n + " days"}
              </option>
            ))}
          </select>
          <ReportButton />
        </div>
      </div>
      <Metrics
        data={
          metrics[role] ?? [
            [
              "Active incidents",
              open.length,
              Activity,
              waiting.length + " pending verification",
            ],
            [
              "Critical",
              urgent.length,
              TriangleAlert,
              "Active priority reports",
            ],
            [
              "Teams available",
              registered.length + " / " + s.teams.length,
              Users,
              assigned.length + " assigned",
            ],
            [
              "Shelter occupancy",
              pct(used, beds),
              House,
              used + " of " + beds + " places",
            ],
          ]
        }
      />
      {shortcut && (
        <Link className="shortcut row" to={"/" + shortcut[1]}>
          {shortcut[0]}
          <ArrowUpRight />
        </Link>
      )}
      <div className="mainGrid">
        <section className="mapCard">
          <div className="row">
            <h2>Incident map</h2>
            <Link to="/map">
              Open map <ArrowUpRight />
            </Link>
          </div>
          <MapView items={open} />
        </section>
        <section className="focus">
          <div className="row">
            <h2>
              {["officer", "dispatch", "leader", "citizen"].includes(role)
                ? shortcut[0]
                : "Priority queue"}
            </h2>
            <Link
              to={
                ["citizen", "leader", "dispatch", "officer"].includes(role)
                  ? "/" + shortcut[1]
                  : "/incidents"
              }
            >
              View all <ArrowUpRight />
            </Link>
          </div>
          {focus.slice(0, 5).map((x) => {
            const Icon =
              x.category === "Flood"
                ? Waves
                : x.category === "Fire"
                  ? Flame
                  : x.category === "Cyclone"
                    ? Wind
                    : Building2;
            return (
              <Link key={x.id} className="case" to={"/incidents/" + x.id}>
                <div className={"symbol " + x.severity}>
                  <Icon />
                </div>
                <div>
                  <strong>{x.category}</strong>
                  <small>
                    #{x.id} · {x.district}
                  </small>
                </div>
                <Badge value={x.severity} />
                <ChevronRight />
              </Link>
            );
          })}
          {!focus.length && <p className="empty">No reports in this queue</p>}
        </section>
      </div>
      <div className="mainGrid">
        <section>
          <div className="row">
            <h2>Incident trend</h2>
            <small>{cases.length} reports</small>
          </div>
          {chart(
            Array.from({ length: Math.min(period, 14) }, (_, i) => {
              const span = period / Math.min(period, 14),
                ago = (Math.min(period, 14) - 1 - i) * span;
              return {
                label: new Date(now - ago * day).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                }),
                reports: cases.filter(
                  (x) =>
                    (now - x.created) / day >= ago &&
                    (now - x.created) / day < ago + span,
                ).length,
              };
            }),
          )}
        </section>
        <section>
          <h2>Resource availability</h2>
          {[
            ["Volunteers ready", available.length],
            [
              "Free stock units",
              s.batches.reduce((n, b) => n + freeUnits(b), 0),
            ],
            ["Pending requests", pending.length],
            ["Low stock batches", low.length],
          ].map(([title, n]) => (
            <div className="line row" key={title}>
              {title}
              <b>{n}</b>
            </div>
          ))}
        </section>
      </div>
      <div className="grid2">
        <section>
          <h2>Recent activity</h2>
          {s.activities.slice(0, 5).map((x) => (
            <Link
              key={x.id}
              to={"/incidents/" + x.incident_id}
              className="row line"
            >
              #{x.incident_id} · {x.event}
              <small>{stamp(x.stamp)}</small>
            </Link>
          ))}
        </section>
        <section>
          <h2>Weather · local simulation</h2>
          <Table
            rows={s.weather}
            cols={[
              "district",
              "rainfall",
              "temperature",
              "wind",
              "humidity",
              "stamp",
            ]}
          />
          <p>Rain (mm), °C, wind (km/h), humidity (%). Seed data only.</p>
        </section>
      </div>
      <section>
        <h2>External data sources</h2>
        <p>
          Reference only. No public warnings. Cache refreshes every 15 minutes.
        </p>
        {feeds.error && <p>Provider status unavailable</p>}
        {feeds.data?.map((x: Row) => (
          <div key={x.source} className="line">
            <div className="row">
              <a target="_blank" rel="noreferrer" href={x.link}>
                {x.source}
              </a>
              <small>
                {x.status} · checked {stamp(x.stamp)}
              </small>
            </div>
            <p>{x.summary}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
