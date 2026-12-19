import { useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import {
  useNavigate,
  Link,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { z } from "zod";
import {
  Badge,
  CaseLink,
  Export,
  Table,
  Form,
  api,
  Row,
  active,
  categories,
  levels,
  statuses,
  districts,
  services,
  useApp,
  key,
  queue,
  Failure,
  stamp,
  pct,
} from "./kit";
import { MapView, center } from "./Map";
import { t } from "./language";
import { LocateFixed, Sparkles, Plus } from "lucide-react";

export function ReportButton() {
  const { can } = useApp();
  return can("report") ? (
    <Link className="btn primary" to="/new">
      <Plus />
      {t("New report")}
    </Link>
  ) : null;
}
function Advice({ result: r, apply }: { result: Row; apply?: () => void }) {
  return (
    <div className="advice">
      <strong>
        {r.review ? "Low confidence · review required" : "Advisory prediction"}
      </strong>
      <p>
        {r.category} {pct(r.categoryConfidence, 1)} · {r.severity}{" "}
        {pct(r.severityConfidence, 1)}
      </p>
      <p>
        {r.resource} ·{" "}
        {Object.values<string[]>(r.reasons).flat().join(", ") ||
          "No familiar terms"}
      </p>
      <small>
        {r.version} · {r.source}
      </small>
      {apply && (
        <button onClick={apply} type="button">
          Use suggestions
        </button>
      )}
    </div>
  );
}
export function Report({ offline = false }: { offline?: boolean }) {
  const { s, toast, refresh } = useApp(),
    nav = useNavigate();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm<Row>({
    defaultValues: {
      lat: center[0],
      lng: center[1],
      people: 1,
      district: districts[0],
      service: "Rescue",
      severity: "High",
      category: "Flood",
    },
  });
  const [advice, suggest] = useState<Row>(),
    [status, msg] = useState(""),
    [nonce, change] = useState(key);
  const p = watch();
  const locate = (lat: number, lng: number) => {
    setValue("lat", lat.toFixed(5));
    setValue("lng", lng.toFixed(5));
  };
  const send = handleSubmit(async (data) => {
    const payload = {
      ...data,
      key: nonce,
      action: "report",
      expectedOwner: s.me.id,
    };
    if (!s.me.id) return msg("Sign in before saving a report.");
    if (
      !z
        .object({
          description: z.string().trim().min(5).max(2000),
          assistance: z.string().trim().min(1).max(2000),
          people: z.coerce.number().int().positive().max(10000000),
          lat: z.coerce.number().min(-90).max(90),
          lng: z.coerce.number().min(-180).max(180),
        })
        .safeParse(data).success
    )
      return msg(
        "Include a description of at least five characters and valid coordinates.",
      );
    try {
      const { id } = await api("command", payload);
      if (!id) throw Error("Missing acknowledgement");
      change(key());
      refresh();
      toast("Report #" + id + " received");
      nav("/incidents/" + id);
    } catch (e) {
      if (e instanceof Failure && e.code < 500) return msg(e.message);
      try {
        await queue(String(s.me.id), payload);
      } catch {
        return msg(
          "Device storage unavailable. This report is unconfirmed. Keep this page open and retry.",
        );
      }
      change(key());
      reset();
      suggest(undefined);
      msg(
        "Saved on this device · pending synchronization. Server receipt unconfirmed.",
      );
      refresh();
    }
  });
  return (
    <form onSubmit={send} className="grid2">
      <section>
        <h2>{t("New report")}</h2>
        <p>
          Exercise only. Use fictional information. Attach evidence after
          confirmation.
        </p>
        <div className="fields two">
          {(
            [
              ["district", "District", districts],
              ["service", "Service", services],
              ["category", "Category", categories],
              ["severity", "Severity", levels],
            ] as [string, string, string[]][]
          ).map(([k, title, list]) => (
            <label key={k}>
              {t(title)}
              <select {...register(k)}>
                {list.map((x) => (
                  <option key={x} value={x}>
                    {t(x)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            {t("People affected")}
            <input
              {...register("people")}
              type="number"
              min="1"
              max="10000000"
              required
            />
          </label>
          <label>
            {t("Assistance")}
            <input
              {...register("assistance")}
              required
              placeholder="e.g. Rescue boat"
            />
          </label>
        </div>
        <label>
          {t("Description")}
          <textarea
            {...register("description")}
            placeholder="Describe what happened and where"
            rows={4}
            required
            maxLength={2000}
          />
        </label>
        {!offline &&
          s.cases.some(
            (x) =>
              active(x) && x.district === p.district && x.service === p.service,
          ) && (
            <p className="warning">
              Possible duplicate · same district and service. You can still
              submit.
            </p>
          )}
        {!offline && (
          <button
            type="button"
            disabled={!p.description?.trim()}
            onClick={() =>
              api("classify", { text: p.description })
                .then((r) => suggest({ ...r, sourceText: p.description }))
                .catch((e) => msg(e.message))
            }
          >
            <Sparkles />
            Suggest classification
          </button>
        )}
        {advice && advice.sourceText === p.description && (
          <Advice
            result={advice}
            apply={() => {
              setValue("category", advice.category);
              setValue("severity", advice.severity);
            }}
          />
        )}
        <p role="status">{status}</p>
        <button className="primary" disabled={isSubmitting}>
          {t("Submit report")}
        </button>
      </section>
      <section>
        <h2>Report location</h2>
        <p>Click the schematic map or enter coordinates.</p>
        <MapView
          items={[]}
          pick={(x) => locate(x.lat, x.lng)}
          chosen={Number.isFinite(+p.lat + +p.lng) ? p : undefined}
        />
        <div className="fields two">
          {["lat", "lng"].map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                {...register(k)}
                type="number"
                step="any"
                min={k === "lat" ? -90 : -180}
                max={k === "lat" ? 90 : 180}
                required
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            navigator.geolocation?.getCurrentPosition(
              (x) => locate(x.coords.latitude, x.coords.longitude),
              () => msg("Location unavailable. Use the map."),
            )
          }
        >
          <LocateFixed />
          Use my location once
        </button>
        <p>
          Only use GPS with consent. The coordinates will be shared when
          submitted.
        </p>
      </section>
    </form>
  );
}
export function Incidents() {
  const { s } = useApp(),
    [params, update] = useSearchParams();
  const q = params.get("q") ?? "",
    scope = params.get("scope") ?? "all",
    state = params.get("status") ?? "All",
    district = params.get("district") ?? "All";
  const pick = (k: string, v: string) => {
    params.set(k, v);
    update(params, { replace: true });
  };
  const rows = s.cases.filter(
    (x) =>
      (scope === "all" ||
        (scope === "mine" && x.owner === s.me.id) ||
        (scope === "team" &&
          s.team_members.some(
            (m) => m.member_id === s.me.id && m.team_id === x.team_id,
          ))) &&
      (state === "All" ||
        x.status === state ||
        (state === "Review" &&
          ["Reported", "Under Verification", "Reopened"].includes(x.status)) ||
        (state === "Active" && active(x))) &&
      (district === "All" || x.district === district) &&
      [x.id, x.district, x.category, x.description, x.severity, x.service]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <section>
      <div className="row">
        <h2>Report queue · {rows.length}</h2>
        <div className="tools">
          <Export rows={rows} name="reports" />
          <ReportButton />
        </div>
      </div>
      <div className="tools filters">
        <input
          type="search"
          aria-label="Filter incidents"
          placeholder="Search reports"
          value={q}
          onChange={(e) => pick("q", e.target.value)}
        />
        <select
          aria-label="Status"
          value={state}
          onChange={(e) => pick("status", e.target.value)}
        >
          {["All", "Active", "Review", ...statuses].map((x) => (
            <option key={x} value={x}>
              {t(x)}
            </option>
          ))}
        </select>
        <select
          aria-label="Report ownership"
          value={scope}
          onChange={(e) => pick("scope", e.target.value)}
        >
          <option value="all">All reporters</option>
          <option value="mine">My reports</option>
          <option value="team">My teams</option>
        </select>
        <select
          aria-label="District"
          value={district}
          onChange={(e) => pick("district", e.target.value)}
        >
          {["All", ...districts].map((x) => (
            <option key={x} value={x}>
              {t(x)}
            </option>
          ))}
        </select>
      </div>
      <Table
        rows={rows}
        cols={[
          "id",
          "category",
          "district",
          "severity",
          "service",
          "status",
          "created",
        ]}
        actions={(x) => <CaseLink id={x.id} />}
      />
    </section>
  );
}
export function Detail() {
  const { s, run, can, toast, refresh } = useApp(),
    id = Number(useParams().id);
  const c = s.cases.find((x) => x.id === id),
    [result, suggest] = useState<Row>();
  const {
    data: d,
    refetch,
    error,
  } = useQuery({
    queryKey: ["case", id, c?.version],
    queryFn: () => api("cases/" + id),
  });
  if (!c || error) return <section>Report unavailable</section>;
  if (!d) return <div className="skeleton" />;
  const act = (a: string, p: Row = {}) => {
    const request = run(a, { ...p, id, version: c.version });
    request.then(
      () => refetch(),
      () => {},
    );
    return request;
  };
  const next: Record<string, string> = {
    Reported: "Under Verification",
    Reopened: "Under Verification",
    "Under Verification": "Verified",
    Verified: "Awaiting Assignment",
    Assigned: "In Progress",
    "In Progress": "Resolved",
    Resolved: "Closed",
    Closed: "Reopened",
  };
  const team = !!c.team_id,
    eligible = d.teams.filter((x: Row) => x.eligible);
  const field =
    can("dispatch") ||
    (can("field") &&
      s.team_members.some(
        (m) => m.team_id === c.team_id && m.member_id === s.me.id,
      ));
  return (
    <div className="grid2">
      <div className="stack">
        <section>
          <div className="row">
            <h2>
              #{id} · {c.category}
            </h2>
            <Badge value={c.status} />
          </div>
          <div className="tools">
            <Badge value={c.severity} />
            {c.district} · {stamp(c.created)}
          </div>
          <h3>{c.description}</h3>
          <p>
            {c.people} affected · {c.service} · {c.assistance}
          </p>
          <p>
            {c.lat.toFixed(4)}, {c.lng.toFixed(4)}{" "}
            {team && " · " + s.teams.find((t) => t.id === c.team_id)?.name}
          </p>
          <div className="tools">
            {next[c.status] && (team ? field : can("verify")) && (
              <button
                className="primary"
                onClick={() => act("transition", { status: next[c.status] })}
              >
                Move to {next[c.status]}
              </button>
            )}
            {can("verify") && active(c) && c.severity !== "Critical" && (
              <button onClick={() => act("escalate")}>Escalate</button>
            )}
            {team && can("dispatch") && (
              <button onClick={() => act("cancel")}>Cancel assignment</button>
            )}
          </div>
        </section>
        {(team || c.status === "Awaiting Assignment") && (
          <section>
            <h2>Team recommendations</h2>
            <p>
              Lower scores favor shorter distance, available capacity and
              lighter workload. Critical cases double the distance weight.
            </p>
            {d.teams.map((x: Row) => (
              <div className="line" key={x.team}>
                <b>
                  {x.name} · {x.cost.toFixed(1)}
                </b>
                <p>
                  {x.km.toFixed(1)} km · capacity {x.capacity} · {x.workload}{" "}
                  past assignments{" "}
                  {x.eligible ? "" : " · insufficient capacity"}
                </p>
              </div>
            ))}
            {!eligible.length ? (
              <p>No eligible team available</p>
            ) : (
              can("dispatch") && (
                <Form
                  fields={[
                    [
                      "team",
                      "Qualified team",
                      eligible.map((x: Row) => ({ id: x.team, name: x.name })),
                    ],
                  ]}
                  label={team ? "Approve reassignment" : "Approve assignment"}
                  submit={(p) =>
                    act(team ? "reassign" : "assign", { ...p, approved: true })
                  }
                />
              )
            )}
          </section>
        )}
        <section>
          <h2>Evidence</h2>
          {(can("verify") || s.me.id === c.owner) && (
            <label>
              PNG, JPEG or PDF · up to 2 MB
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const data = new FormData();
                  data.append("file", f);
                  try {
                    await api("cases/" + id + "/file", data);
                    refetch();
                    refresh();
                  } catch {
                    toast("Check attachment format or size");
                  }
                }}
              />
            </label>
          )}
          {(can("verify") || can("dispatch") || s.me.id === c.owner) &&
            d.files.map((x: Row) => (
              <a key={x.id} className="btn" href={"/api/files/" + x.id}>
                File #{x.id} · {x.mime}
              </a>
            ))}
        </section>
        <section>
          <h2>Timeline</h2>
          {d.history.map((x: Row) => (
            <div key={x.id} className="row line">
              {x.event}
              <small>{stamp(x.stamp)}</small>
            </div>
          ))}
        </section>
      </div>
      <div className="stack">
        <section>
          <h2>Advisory review</h2>
          <button
            onClick={() =>
              api("classify", { id })
                .then((r) => {
                  suggest(r);
                  refetch();
                })
                .catch((e) => toast(e.message))
            }
          >
            <Sparkles />
            Classify report
          </button>
          {(result || d.predictions.length > 0) && (
            <Advice
              result={result || JSON.parse(d.predictions[0].prediction)}
            />
          )}
          {can("verify") && active(c) && (
            <Form
              key={c.version}
              label="Confirm human review"
              fields={[
                ["category", "Category", categories, c.category],
                ["severity", "Severity", levels, c.severity],
              ]}
              submit={(p) => act("review", p)}
            />
          )}
        </section>
        <section>
          <h2>Duplicate review</h2>
          {!d.matches.length && <p>No open candidates above threshold.</p>}
          {d.matches.map((x: Row) => (
            <div className="line" key={x.id}>
              <div className="row">
                <b>
                  {x.score}% · {x.category}
                </b>
                <CaseLink id={x.id} />
              </div>
              <p>
                {x.km.toFixed(2)} km · {x.hours.toFixed(1)} h apart ·{" "}
                {pct(x.text, 1)} word similarity
              </p>
            </div>
          ))}
          {d.links.map((x: Row) => (
            <div className="tools" key={x.source_id + "-" + x.target_id}>
              {x.decision}
              <CaseLink id={x.source_id === id ? x.target_id : x.source_id} />
              {can("verify") && x.source_id === id && (
                <button
                  onClick={() =>
                    act("relate", { target: x.target_id, decision: "Undo" })
                  }
                >
                  Undo
                </button>
              )}
            </div>
          ))}
          {can("verify") && active(c) && (
            <>
              <p>
                Merging requires two verified, unassigned records. Original
                evidence is retained.
              </p>
              <Form
                label="Record decision"
                fields={[
                  ["target", "Other report ID", "number"],
                  ["decision", "Decision", ["Separate", "Link", "Merge"]],
                ]}
                submit={(p) => act("relate", p)}
              />
            </>
          )}
        </section>
        <MapView items={[c]} />
      </div>
    </div>
  );
}
