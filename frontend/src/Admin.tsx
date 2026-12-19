import { freeUnits, freeBeds, sitePlans } from "./kit";
import { useState } from "react";
import {
  useApp,
  api,
  Row,
  Form,
  Table,
  Modal,
  roles,
  districts,
  stamp,
  Export,
  total,
  active,
} from "./kit";
export function Simulator() {
  const { s, can, run } = useApp();
  const [p, edit] = useState<Row>({
    hazard: "Flood",
    incidents: 12,
    extra: 1,
    unavailable: 2,
    loss: 60,
    demand: 40,
    beds: 100,
    storage: 0,
    offline: false,
  });
  const supply = s.batches.reduce((n, b) => n + freeUnits(b), 0),
    places = s.shelters.reduce((n, h) => n + freeBeds(h), 0);
  const change = (k: string, v: any) => edit({ ...p, [k]: v });
  const needed = p.demand * (p.incidents + s.cases.filter(active).length);
  const plans = [
    {
      title: "Shelter placements",
      rows: sitePlans(
        s.shelters
          .filter((h) => h.opened)
          .map((h) => ({ name: h.name, capacity: freeBeds(h) })),
        needed,
        p.beds,
      ),
    },
    {
      title: "Warehouse issues",
      rows: sitePlans(
        s.warehouses.map((w) => ({
          name: w.name,
          capacity: s.batches
            .filter((b) => b.warehouse_id === w.id)
            .reduce((n, b) => n + freeUnits(b), 0),
        })),
        needed,
        p.storage,
        p.loss,
      ),
    },
  ];
  const compare = (improve: boolean) => {
    const count = p.incidents + s.cases.filter(active).length;
    const seats = Math.max(
      0,
      s.teams.filter((x) => x.available && !x.incident_id).length -
        p.unavailable +
        (improve ? p.extra : 0),
    );
    const ordered = [
      ...s.cases
        .filter(active)
        .sort((a, b) => a.created - b.created)
        .map((c) =>
          c.severity === "Critical" ? 3 : c.severity === "High" ? 2 : 1,
        ),
      ...Array.from(
        { length: p.incidents },
        (_, i) => ((i % 3) + 1) * (p.hazard === "Flood" ? 1 : 2),
      ),
    ];
    const score = (improve ? ordered.sort((a, b) => b - a) : ordered)
      .slice(0, p.offline ? 0 : seats)
      .reduce((n, x) => n + x, 0);
    return {
      plan: improve ? "Priority first" : "Queue order",
      waiting: Math.max(0, count - (p.offline ? 0 : seats)),
      priority_points: score,
      shortfall: Math.max(
        0,
        Math.ceil(
          p.demand * count -
            ((supply * (100 - p.loss)) / 100 + (improve ? p.storage : 0)),
        ),
      ),
      overflow: Math.max(0, p.demand * count - places - (improve ? p.beds : 0)),
    };
  };
  return (
    <div className="stack">
      <section>
        <h2>What-if exercise</h2>
        <p>
          Uses current available teams, stock and beds. One team per case.
          Existing incidents use recorded severity. Each added flood case uses
          one to three points and a cyclone doubles those simulated weights. No
          changes to operational records.
        </p>
        <div className="fields two">
          <label>
            Scenario
            <select
              value={p.hazard}
              onChange={(e) => change("hazard", e.target.value)}
            >
              <option>Flood</option>
              <option>Cyclone</option>
            </select>
          </label>
          {Object.entries({
            incidents: "Simultaneous reports",
            extra: "Extra teams",
            unavailable: "Unavailable teams",
            loss: "Stock loss (%)",
            demand: "People and units per case",
            beds: "Additional shelter beds",
            storage: "Additional stored units",
          }).map(([k, v]) => (
            <label key={k}>
              {v}
              <input
                type="number"
                min="0"
                value={p[k]}
                onChange={(e) =>
                  change(
                    k,
                    Math.min(
                      k === "loss" ? 100 : 1000,
                      Math.max(0, Math.floor(+e.target.value)),
                    ),
                  )
                }
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={p.offline}
              onChange={(e) => change("offline", e.target.checked)}
            />{" "}
            Connectivity loss · pause approvals
          </label>
        </div>
        <Table
          rows={[compare(false), compare(true)]}
          cols={["plan", "waiting", "priority_points", "shortfall", "overflow"]}
        />
        {can("simulate") && (
          <button className="primary" onClick={() => run("scenario", p)}>
            Save exercise
          </button>
        )}
      </section>
      <section>
        <h2>Alternative allocations</h2>
        <p>
          Both plans include added capacity and stock loss. Sequential
          allocation fills sites in list order. Proportional allocation shares
          demand by available capacity. This exercise pools materials across
          categories and ignores travel constraints.
        </p>
        <div className="grid2">
          {plans.map(({ title, rows }) => (
            <div key={title} style={{ minWidth: 0 }}>
              <h3>{title}</h3>
              <p>
                {needed} requested ·{" "}
                {Math.max(0, needed - total(rows, "capacity"))} unfilled
              </p>
              <Table
                rows={rows}
                cols={["site", "capacity", "sequential", "proportional"]}
              />
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2>Saved exercises</h2>
        {s.scenarios.map((x) => (
          <button
            key={x.id}
            onClick={() => {
              const { key, action, ...rest } = JSON.parse(x.settings);
              edit(rest);
            }}
          >
            {JSON.parse(x.settings).hazard} · {stamp(x.stamp)}
          </button>
        ))}
      </section>
    </div>
  );
}
export function Admin({ page }: { page: string }) {
  const { s, can, run, toast, refresh } = useApp(),
    [channel, set] = useState("General"),
    [secret, show] = useState(""),
    [dark, mode] = useState(localStorage.mode === "dark");
  const me = s.me;
  if (page === "messages")
    return (
      <section>
        <div className="row">
          <h2>Communication centre</h2>
          <select
            aria-label="Channel"
            value={channel}
            onChange={(e) => set(e.target.value)}
          >
            {[
              "General",
              ...s.teams
                .filter(
                  (x) =>
                    can("dispatch") ||
                    s.team_members.some(
                      (m) => m.team_id === x.id && m.member_id === me.id,
                    ),
                )
                .map((x) => "Team #" + x.id),
              ...s.cases.map((x) => "Incident #" + x.id),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <p>
          General and incident channels are shared by training staff. Team
          channels are limited to members and coordinators.
        </p>
        <Form
          fields={[["body", "Message"]]}
          submit={(p) => run("message", { ...p, channel })}
          label="Send to channel"
        />
        <Table
          rows={s.messages.filter((x) => x.channel === channel)}
          cols={["name", "body", "stamp"]}
        />
      </section>
    );
  if (page === "notifications")
    return (
      <section>
        <div className="row">
          <h2>Notification history</h2>
          <div className="tools">
            {can("admin") && (
              <Modal label="Announcement">
                <Form
                  fields={[
                    ["body", "Announcement"],
                    ["priority", "Priority", ["Routine", "High", "Critical"]],
                  ]}
                  label="Send in app"
                  submit={(p) => run("announce", p)}
                />
              </Modal>
            )}
            <button onClick={() => run("read")}>Mark all read</button>
          </div>
        </div>
        <Table
          rows={s.notices}
          cols={["priority", "body", "stamp", "seen"]}
          actions={(x) =>
            !x.seen && (
              <button onClick={() => run("read", { id: x.id })}>
                Mark read
              </button>
            )
          }
        />
      </section>
    );
  if (page === "users")
    return (
      <div className="stack">
        <section>
          <h2>Account approval</h2>
          <Table
            rows={s.users}
            cols={["id", "name", "role_code", "verified", "active"]}
            actions={(x) =>
              x.id !== me.id && (
                <Modal label="Manage">
                  <Form
                    label="Update access"
                    fields={[
                      ["role", "Role", roles, x.role_code],
                      ["active", "Approved and active", "check", x.active],
                    ]}
                    submit={(p) => run("account", { id: x.id, ...p })}
                  />
                </Modal>
              )
            }
          />
        </section>
        <section>
          <h2>Local outbox · simulated delivery</h2>
          <Table
            rows={s.deliveries ?? []}
            cols={["channel", "notice_id", "destination", "stamp"]}
          />
        </section>
        <section>
          <h2>Permissions</h2>
          <Form
            label="Apply permission"
            fields={[
              ["role", "Role", roles.slice(1, -1)],
              [
                "capability",
                "Capability",
                s.permissions.filter((x) => x !== "admin"),
              ],
              ["enabled", "Grant permission (clear to revoke)", "check"],
            ]}
            submit={(p) => run("permission", p)}
          />
          <Table rows={s.grants} cols={["role_code", "capability"]} />
        </section>
      </div>
    );
  if (page === "audit")
    return (
      <section>
        <div className="row">
          <h2>Recent audit events</h2>
          <Export rows={s.audit} name="audit" />
        </div>
        <Table
          rows={s.audit}
          cols={["id", "actor", "action", "subject", "stamp"]}
        />
      </section>
    );
  if (page === "help")
    return (
      <section className="prose">
        <h2>Exercise guide</h2>
        <h3>1. Report</h3>
        <p>
          Choose New report. Enter fictional details and pick a point. An
          offline receipt stays pending until the server confirms. Retry from
          the header.
        </p>
        <h3>2. Verify</h3>
        <p>
          Open a report, inspect possible duplicates, and compare the AI
          recommendation with the original text. Officers move it through
          verification to Awaiting Assignment.
        </p>
        <h3>3. Coordinate</h3>
        <p>
          A dispatcher approves an eligible team. The assigned leader or
          dispatcher starts work and records resolution. Reserved inventory is
          released at resolution.
        </p>
        <h3>4. Review</h3>
        <p>
          Use Reports to export performance and Incidents to export filtered
          records. The local map is illustrative and all routes are unverified.
        </p>
      </section>
    );
  return (
    <div className="grid2">
      <section>
        <h2>{me.email}</h2>
        <Form
          key={[me.id, me.name, me.lang, me.district, me.alerts].join("-")}
          label="Save preferences"
          fields={[
            ["name", "Display name", "text", me.name],
            [
              "district",
              "District notifications",
              ["All", ...districts],
              me.district,
            ],
            ["lang", "Language", ["en", "te", "hi"], me.lang],
            ["alerts", "Receive announcements and reports", "check", me.alerts],
          ]}
          submit={async (p) => {
            await run("profile", p);
            localStorage.lang = p.lang;
            refresh();
          }}
        />
        <button
          onClick={() => {
            document.documentElement.classList.toggle("dark", !dark);
            localStorage.mode = dark ? "light" : "dark";
            mode(!dark);
          }}
        >
          {dark ? "Light" : "Dark"} mode
        </button>
        <p>
          Telugu and Hindi are unverified translations of navigation and
          reporting fields. Other text appears in English.
        </p>
      </section>
      <section>
        <h2>Two-factor authentication</h2>
        <p>
          {me.mfa
            ? "Provide your current code to disable."
            : "Enter your password and leave code blank to generate a key. Add the key to an authenticator, then enter your password and code."}
        </p>
        {secret && <code>{secret}</code>}
        <Form
          fields={[
            ["password", "Password", "password"],
            ["code", "Authenticator code", "optional"],
          ]}
          label={me.mfa ? "Disable authenticator" : "Set up authenticator"}
          submit={async (p) => {
            const res = await api("totp", p);
            show(res.secret || "");
            if (!res.secret) toast("Authentication updated");
            refresh();
          }}
        />
      </section>
    </div>
  );
}
