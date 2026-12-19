import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  useNavigate,
  Routes,
  Route,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  LayoutDashboard,
  Map,
  RadioTower,
  UsersRound,
  Handshake,
  Boxes,
  Warehouse,
  House,
  Building2,
  HeartHandshake,
  BrainCircuit,
  ChartSpline,
  SlidersHorizontal,
  MessagesSquare,
  Bell,
  ChartColumn,
  ScrollText,
  Users,
  Settings,
  LifeBuoy,
  Search,
  PanelLeft,
  LogOut,
  ArrowRight,
  ShieldCheck,
  UserRound,
  ListChecks,
  X,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import {
  api,
  roles,
  Context,
  key,
  Form,
  Field,
  Failure,
  queued,
  sync,
  Row,
  Run,
  districts,
} from "./kit";
import { t } from "./language";
import { Dashboard } from "./Dashboard";
import { Incidents, Detail, Report } from "./Incidents";
import { Replay } from "./Review";
import { Atlas } from "./Map";
import { Operations } from "./Operations";
import { Admin, Simulator } from "./Admin";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const pages: [string, string, typeof Map, string?, string?][] = [
  ["", "Overview", LayoutDashboard, "", "Operations"],
  ["incidents", "Incidents", RadioTower],
  ["map", "Operations map", Map],
  ["teams", "Teams", UsersRound, "", "Coordination"],
  ["volunteers", "Volunteers", Handshake],
  ["inventory", "Inventory", Boxes],
  ["warehouses", "Warehouses", Warehouse],
  ["shelters", "Shelters", House],
  ["organizations", "Organizations", Building2],
  ["donations", "Donations", HeartHandshake],
  ["ai", "AI review", BrainCircuit, "", "Intelligence"],
  ["forecasts", "Forecasts", ChartSpline],
  ["simulator", "Simulator", SlidersHorizontal],
  ["quality", "Data quality", ListChecks],
  ["reports", "Reports", ChartColumn],
  ["messages", "Messages", MessagesSquare, "message", "Workspace"],
  ["notifications", "Notifications", Bell],
  ["users", "Users", Users, "admin"],
  ["audit", "Audit log", ScrollText, "audit"],
  ["settings", "Settings", Settings],
  ["help", "Help", LifeBuoy],
  ["profile", "Profile", UserRound],
];
const Brand = () => (
  <Link className="brand" to="/">
    <img width="35" height="35" src="/mark.svg" alt="" />
    <b>
      ResQ<span>Net</span>
    </b>
  </Link>
);
function Public({ login }: { login: () => void }) {
  const { pathname: path } = useLocation(),
    nav = useNavigate();
  const [status, msg] = useState(""),
    [role, choose] = useState("admin");
  const fields: Record<string, Field[]> = {
    "/login": [
      ["email", "Email", "email", role + "@demo.test"],
      ["password", "Password", "password"],
      ["otp", "Authenticator code (if enabled)", "optional"],
    ],
    "/register": [
      ["name", "Display name"],
      ["email", "Email", "email"],
      ["password", "Password · 10 to 64 characters", "password"],
      ["role", "Requested role", roles.slice(1), "citizen"],
    ],
    "/forgot": [["email", "Email", "email"]],
    "/confirm": [
      ["code", "Code from local mailbox"],
      ["password", "New password for reset only", "optional"],
    ],
  };
  const titles: Record<string, string> = {
    "/login": "Sign in",
    "/register": "Request access",
    "/forgot": "Reset password",
    "/confirm": "Verify or reset",
  };
  if (
    !fields[path] &&
    !["/", "/about", "/features"].includes(path) &&
    !pages.some(([p]) => path === "/" + p) &&
    !/^\/incidents\/\d+$/.test(path) &&
    path !== "/new"
  )
    return (
      <main className="offline">
        <section>
          <h1>Page not found</h1>
          <Link to="/">Return home</Link>
        </section>
      </main>
    );
  async function send(p: Row) {
    const data = await api("auth" + path, p);
    if (path === "/login") {
      login();
      nav("/");
      return;
    }
    msg(
      path === "/confirm"
        ? "Code confirmed. New accounts require administrator approval."
        : "Check the local mailbox in .local/outbox. " +
            (data.account ? "Account #" + data.account : ""),
    );
  }
  return (
    <div className="public">
      <header>
        <Brand />
        <div className="tools">
          <Link to="/about">About</Link>
          <Link to="/features">Features</Link>
          <Link className="btn" to="/login">
            Sign in
          </Link>
        </div>
      </header>
      <main>
        <div>
          <div className="eyebrow">
            <ShieldCheck />
            TRAINING ENVIRONMENT
          </div>
          <h1>
            {path === "/about"
              ? "Built for classroom exercises."
              : path === "/features"
                ? "One shared response plan."
                : "Coordinate disaster relief."}
          </h1>
          <p>
            {path === "/about"
              ? "ResQNet is Marla Karthikeyan’s Full Stack Application Development project 42. It models emergency coordination in Andhra Pradesh using fictional scenarios."
              : path === "/features"
                ? "Track reports on a local map, review possible duplicates, compare team recommendations and manage supplies. Every assignment needs human approval."
                : "Follow incidents from first report to resolution. Coordinate teams, shelters and supplies in a shared disaster response simulation."}
          </p>
          <div className="tools">
            <Link to="/login" className="btn primary">
              Enter workspace <ArrowRight />
            </Link>
            <Link to="/register">Request access</Link>
          </div>
        </div>
        {fields[path] ? (
          <section key={path}>
            <h2>{titles[path]}</h2>
            {path === "/login" && (
              <>
                <label>
                  Demo role
                  <select value={role} onChange={(e) => choose(e.target.value)}>
                    {roles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <p>
                  Local training password <b>Riverbend!42</b>
                </p>
              </>
            )}
            <Form
              key={role}
              fields={fields[path]}
              label={titles[path]}
              submit={send}
            />
            <p role="status">{status}</p>
            <div className="tools">
              <Link to="/forgot">Forgot password?</Link>
              <Link to="/confirm">Enter mailbox code</Link>
            </div>
          </section>
        ) : (
          <div className="cover">
            <div className="coverBadge">
              <RadioTower /> Andhra Pradesh · Exercise map
            </div>
            {[
              [33, 40],
              [58, 49],
              [62, 76],
              [45, 68],
            ].map(([x, y], i) => (
              <div
                key={x}
                className={"marker m" + i}
                style={{ left: x + "%", top: y + "%" }}
              >
                !
              </div>
            ))}
            <div className="coverInfo">
              <b>Simulated incident</b>
              <span>Vijayawada · Flood exercise</span>
            </div>
          </div>
        )}
      </main>
      <footer>Simulation only · No emergency services are contacted</footer>
    </div>
  );
}
function App() {
  const nav = useNavigate(),
    { pathname } = useLocation();
  const [toastText, say] = useState(""),
    [live, connected] = useState(false),
    [online, network] = useState(navigator.onLine),
    [menu, toggle] = useState(false),
    [collapsed, fold] = useState(false),
    [pending, count] = useState(0);
  const [signed, sign] = useState(!!localStorage.owner);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["state", signed],
    queryFn: () => api("state"),
    enabled: signed && online,
    refetchInterval: live ? 60000 : 8000,
  });
  const s = data ?? {
    me: { id: Number(localStorage.owner) },
    cases: [],
    teams: [],
    shelters: [],
    warehouses: [],
    batches: [],
    volunteers: [],
    permissions: [],
    notices: [],
  };
  const owner = String(s.me.id);
  const can = (perm: string) => s.permissions.includes(perm);
  const refresh = () => {
    queued(owner).then((a) => count(a.length));
    if (navigator.onLine && signed) refetch();
  };
  const retry = async () => {
    if (!data || !online) return;
    const failures = await sync(owner);
    if (failures.length) say("Pending · " + failures[0]);
    else say("Queued reports confirmed by the server");
    refresh();
  };
  useEffect(() => {
    if (error instanceof Failure && error.code === 401) {
      delete localStorage.owner;
      delete localStorage.reportOwner;
      sign(false);
      client.clear();
      nav("/login");
    }
  }, [error]);
  useEffect(() => {
    if (data) {
      localStorage.owner = owner;
      localStorage.reportOwner = can("report") ? owner : "";
      localStorage.lang = s.me.lang;
      document.documentElement.lang = s.me.lang;
      queued(owner).then((q) => {
        count(q.length);
        if (q.length) retry();
      });
    }
  }, [owner, !!data, online, s.me.lang, can("report")]);
  useEffect(() => {
    const change = () => network(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  useEffect(() => {
    if (!data || !online) return;
    let done = false,
      timer: number,
      socket: WebSocket;
    const connect = () => {
      socket = new WebSocket(
        (location.protocol === "https:" ? "wss://" : "ws://") +
          location.host +
          "/events",
      );
      socket.onopen = () => {
        connected(true);
        refetch();
      };
      socket.onmessage = () => {
        client.invalidateQueries({ queryKey: ["state"] });
        client.invalidateQueries({ queryKey: ["case"] });
        client.invalidateQueries({ queryKey: ["forecast"] });
      };
      socket.onclose = () => {
        connected(false);
        if (!done) timer = window.setTimeout(connect, 3500);
      };
    };
    connect();
    return () => {
      done = true;
      clearTimeout(timer);
      socket.close();
    };
  }, [!!data, online]);
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (toastText) {
      const x = setTimeout(() => say(""), 5000);
      return () => clearTimeout(x);
    }
  }, [toastText]);
  const run: Run = (action, p = {}) => {
    const task = api("command", { ...p, action, key: key() });
    task.then(
      () => {
        say("Change saved");
        refresh();
      },
      (e) => {
        say(e.message);
        refresh();
      },
    );
    return task;
  };
  const signOut = async () => {
    try {
      await api("auth/logout", {});
      sign(false);
      delete localStorage.owner;
      delete localStorage.reportOwner;
      delete localStorage.lang;
      document.documentElement.lang = "en";
      client.clear();
      nav("/login");
    } catch {
      say("Sign out needs a server connection");
    }
  };
  if (!signed)
    return (
      <Public
        key={pathname}
        login={() => {
          localStorage.owner = "0";
          sign(true);
        }}
      />
    );
  if (isLoading)
    return (
      <div className="skeleton" role="status">
        Opening workspace…
      </div>
    );
  const content = (page: string) =>
    ["", "forecasts", "reports", "ai", "quality"].includes(page) ? (
      <Dashboard key={page} page={page} />
    ) : page === "incidents" ? (
      <Incidents />
    ) : page === "map" ? (
      <div className="stack">
        <Atlas />
        <Replay />
      </div>
    ) : page === "simulator" ? (
      <Simulator />
    ) : [
        "teams",
        "volunteers",
        "inventory",
        "warehouses",
        "shelters",
        "donations",
        "organizations",
      ].includes(page) ? (
      <Operations key={page} page={page} />
    ) : (
      <Admin page={page} />
    );
  const denied = (
    <section>
      <h2>Access denied</h2>
      <Link to="/">Return to overview</Link>
    </section>
  );
  const current =
    pages.find(([p]) => p === pathname.split("/")[1])?.[1] ??
    (pathname === "/new" ? "New report" : "Page not found");
  return (
    <Context.Provider value={{ s, can, run, refresh, toast: say }}>
      {!data ? (
        <main className="offline">
          <Brand />
          {online ? (
            <section>
              <h1>Server unavailable</h1>
              <p>{error?.message}</p>
              <button onClick={refresh}>Reconnect</button>
            </section>
          ) : (
            <>
              <p>Offline · local reports stay on this device until confirmed</p>
              {owner === localStorage.reportOwner ? (
                <Report offline />
              ) : (
                <p>Reconnect to confirm your reporting permissions.</p>
              )}
            </>
          )}
        </main>
      ) : (
        <div
          className={
            "app " + (menu ? "open " : "") + (collapsed ? "compact" : "")
          }
        >
          {menu && (
            <button
              aria-label="Close menu"
              className="scrim"
              onClick={() => toggle(false)}
            />
          )}
          <aside>
            <Brand />
            <nav>
              {pages
                .filter(([, , , perm]) => !perm || can(perm))
                .map(([path, label, Icon, , group]) => (
                  <React.Fragment key={path}>
                    {group && <small>{group}</small>}
                    <NavLink title={t(label)} to={"/" + path} end={!path}>
                      <Icon />
                      <span>{t(label)}</span>
                    </NavLink>
                  </React.Fragment>
                ))}
            </nav>
            <div className="user">
              <Link to="/profile">
                <span className="avatar">{s.me.name[0].toUpperCase()}</span>
                <span>
                  {s.me.name}
                  <small>{s.me.role_code}</small>
                </span>
              </Link>
              <button
                aria-label={t("Sign out")}
                title={t("Sign out")}
                onClick={signOut}
              >
                <LogOut />
              </button>
            </div>
          </aside>
          <div className="workspace">
            <header>
              <div className="tools">
                <button
                  className="icon"
                  aria-label="Toggle navigation"
                  onClick={() =>
                    window.innerWidth < 960 ? toggle(!menu) : fold(!collapsed)
                  }
                >
                  <PanelLeft />
                </button>
                <span className="crumb">Workspace　/</span>
                <b>{t(current)}</b>
              </div>
              <div className="tools">
                <form
                  className="search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    nav(
                      "/incidents?q=" +
                        encodeURIComponent(
                          String(new FormData(e.currentTarget).get("q")),
                        ),
                    );
                  }}
                >
                  <Search />
                  <input
                    name="q"
                    aria-label="Search incidents"
                    placeholder="Search incidents…"
                  />
                </form>
                <span
                  className={"online " + (!online ? "off" : "")}
                  role="status"
                >
                  {!online ? "Offline" : live ? "Live" : "Polling"}
                </span>
                <Link
                  to="/notifications"
                  className="bell"
                  aria-label="Notifications"
                >
                  <Bell />
                  {s.notices.some((x: Row) => !x.seen) && <i />}
                </Link>
                <Link to="/profile" className="avatar">
                  {s.me.name[0].toUpperCase()}
                </Link>
              </div>
            </header>
            <main>
              <div className="notice">
                <ShieldCheck /> Simulation only · No emergency services
                contacted{" "}
                {pending > 0 && (
                  <button onClick={retry}>{pending} pending · Retry</button>
                )}
              </div>
              {pathname !== "/" && pathname !== "/new" && <h1>{t(current)}</h1>}
              <Routes>
                {pages.map(([path, , , perm]) => (
                  <Route
                    path={"/" + path}
                    key={path}
                    element={perm && !can(perm) ? denied : content(path)}
                  />
                ))}
                <Route
                  path="/incidents/:id"
                  element={<Detail key={pathname} />}
                />
                <Route
                  path="/new"
                  element={can("report") ? <Report /> : denied}
                />
                <Route
                  path="*"
                  element={
                    <section>
                      Page not found · <Link to="/">Return home</Link>
                    </section>
                  }
                />
              </Routes>
            </main>
          </div>
        </div>
      )}
      {toastText && (
        <button className="toast" role="status" onClick={() => say("")}>
          {toastText}
          <X />
        </button>
      )}
    </Context.Provider>
  );
}
if (localStorage.mode === "dark")
  document.documentElement.classList.add("dark");
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js");
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
