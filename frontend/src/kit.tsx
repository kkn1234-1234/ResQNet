import { createContext, useContext, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Download, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { entries, set, del } from "idb-keyval";
import { t } from "./language";
export type Row = Record<string, any>;
export type State = Record<string, Row[]> & {
  me: Row;
  permissions: string[];
  conflicts: number;
  attempts: number;
};
export type Run = (action: string, data?: Row) => Promise<Row>;
export const Context = createContext<{
  s: State;
  can: (c: string) => boolean;
  run: Run;
  toast: (msg: string) => void;
  refresh: () => void;
}>(null!);
export const useApp = () => useContext(Context);
export const roles = [
  "admin",
  "officer",
  "dispatch",
  "leader",
  "volunteer",
  "ngo",
  "shelter",
  "citizen",
  "warehouse",
  "analyst",
];
export const districts = [
  "Vijayawada",
  "Guntur",
  "Mangalagiri",
  "Tenali",
  "Amaravati",
  "Kondapalli",
];
export const categories = [
  "Flood",
  "Cyclone",
  "Earthquake",
  "Landslide",
  "Fire",
  "Drought",
  "Heatwave",
  "Infrastructure failure",
  "Other natural disasters",
];
export const services = ["Rescue", "Supplies", "Transport"];
export const levels = ["Critical", "High", "Routine"];
export const statuses = [
  "Reported",
  "Under Verification",
  "Verified",
  "Awaiting Assignment",
  "Assigned",
  "In Progress",
  "Resolved",
  "Closed",
  "Reopened",
  "Merged",
];
export const active = (x: Row) =>
  !["Resolved", "Closed", "Merged"].includes(x.status);
export const stamp = (n: number) =>
  n
    ? new Date(n).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
export const total = (a: Row[], key: string) =>
  a.reduce((n, x) => n + Number(x[key] || 0), 0);
export const freeUnits = (batch: Row) =>
  batch.expired ? 0 : Math.max(0, batch.stock - batch.reserved);
export const freeBeds = (hall: Row) =>
  hall.opened ? Math.max(0, hall.capacity - hall.occupied) : 0;
// Compare a first-fit exercise with proportional distribution using largest remainders.
export function sitePlans(
  sites: { name: string; capacity: number }[],
  demand: number,
  extra: number,
  loss = 0,
) {
  const proportion = (values: number[], amount: number) => {
    const sum = values.reduce((a, b) => a + b, 0);
    if (!sum) return values.map(() => 0);
    const quotas = values.map((n) => (n / sum) * Math.min(amount, sum));
    const parts = quotas.map(Math.floor);
    const remainder = Math.min(amount, sum) - parts.reduce((a, b) => a + b, 0);
    const order = quotas
      .map((q, i) => ({ i, fraction: q - parts[i] }))
      .sort((a, b) => b.fraction - a.fraction);
    for (const { i } of order.slice(0, remainder)) parts[i]++;
    return parts;
  };
  const available = sites.map((s) => s.capacity);
  const total = available.reduce((a, b) => a + b, 0);
  const retained = proportion(
    available,
    Math.floor((total * (100 - loss)) / 100),
  );
  const rows = extra
    ? [...sites, { name: "Additional simulated capacity", capacity: 0 }]
    : sites;
  if (extra) retained.push(extra);
  const shared = proportion(retained, demand);
  let pending = demand;
  return rows.map((site, i) => {
    const first = Math.min(pending, retained[i]);
    pending -= first;
    return {
      site: site.name,
      capacity: retained[i],
      sequential: first,
      proportional: shared[i],
    };
  });
}
export function firstAssignmentTimes(cases: Row[], assignments: Row[]) {
  const starts = new Map<number, number>();
  for (const a of assignments)
    starts.set(
      a.incident_id,
      Math.min(starts.get(a.incident_id) ?? Infinity, a.started),
    );
  return cases
    .filter((x) => starts.has(x.id))
    .map((x) => starts.get(x.id)! - x.created)
    .filter((v) => v >= 0);
}
export const pct = (n: number, d: number) =>
  d ? Math.round((n * 100) / d) + "%" : "—";
export const nameOf = (a: Row[], id: number) =>
  a.find((r) => r.id === id)?.name ?? "#" + id;
export const key = () => crypto.randomUUID();
export class Failure extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
let renewing: Promise<any> | undefined;
export async function api(
  path: string,
  body?: unknown,
  retry = true,
): Promise<any> {
  const form = body instanceof FormData;
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: {
            "X-ResQNet": "1",
            ...(form ? {} : { "Content-Type": "application/json" }),
          },
          body: form ? body : JSON.stringify(body),
        }
      : {},
  );
  if (r.status === 401 && retry && !path.startsWith("auth/")) {
    renewing ??= api("auth/refresh", {}, false).finally(
      () => (renewing = undefined),
    );
    await renewing;
    return api(path, body, false);
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok)
    throw new Failure(
      r.status,
      json.error || "Request failed (" + r.status + ")",
    );
  return json;
}
export async function queued(owner: string) {
  return (await entries<string, Row>()).filter(([k]) =>
    k.startsWith("rq:" + owner + ":"),
  );
}
export async function queue(owner: string, data: Row) {
  await set("rq:" + owner + ":" + data.key, data);
}
export async function sync(owner: string) {
  const failed = [];
  for (const [id, data] of await queued(owner)) {
    try {
      const result = await api("command", {
        ...data,
        expectedOwner: Number(owner),
      });
      if (!result.id) throw Error("No report receipt. Pending verification.");
      await del(id);
    } catch (e) {
      failed.push((e as Error).message);
    }
  }
  return failed;
}
export function exportCSV(name: string, rows: Row[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const quote = (v: unknown) => {
    let s = String(v ?? "");
    if (/^\s*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const text = [
    cols.map(quote).join(","),
    ...rows.map((r) => cols.map((k) => quote(r[k])).join(",")),
  ].join("\r\n");
  download(name + ".csv", text, "text/csv");
}
export function download(file: string, text: string, mime = "text/plain") {
  const a = document.createElement("a");
  a.download = file;
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
export function Badge({ value }: { value: string }) {
  return <span className={"badge " + value?.split(" ")[0]}>{t(value)}</span>;
}
export function Title({
  children,
  more,
}: {
  children: ReactNode;
  more?: ReactNode;
}) {
  return (
    <div className="row">
      <h2>{children}</h2>
      {more}
    </div>
  );
}
export function Modal({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="primary">{label}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content className="modal" aria-describedby={undefined}>
          <div className="row">
            <Dialog.Title>{label}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export type Field = [
  string,
  string,
  (string[] | Row[] | string)?,
  (string | number | boolean)?,
];
export function Form({
  fields,
  label,
  submit,
  extra,
}: {
  fields: Field[];
  label: string;
  submit: (p: Row) => Promise<any>;
  extra?: ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [status, msg] = useState("");
  return (
    <form
      className="fields"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (busy) return;
        setBusy(true);
        msg("");
        try {
          await submit(Object.fromEntries(new FormData(form)));
          msg("Saved");
          form.reset();
        } catch (e) {
          msg((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {fields.map(([k, title, type = "text", v]) => (
        <label key={k}>
          {t(title)}
          {Array.isArray(type) ? (
            <select name={k} defaultValue={String(v ?? "")} required>
              <option value="" disabled>
                Select…
              </option>
              {type.map((o) =>
                typeof o === "string" ? (
                  <option key={o}>{o}</option>
                ) : (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ),
              )}
            </select>
          ) : type === "check" ? (
            <input name={k} type="checkbox" value="true" defaultChecked={!!v} />
          ) : (
            <input
              name={k}
              type={
                k === "password"
                  ? "password"
                  : type === "coord"
                    ? "number"
                    : type === "optional"
                      ? "text"
                      : type
              }
              defaultValue={String(v ?? "")}
              step={
                type === "coord" ? "any" : type === "number" ? 1 : undefined
              }
              min={
                type === "coord"
                  ? k === "lat"
                    ? -90
                    : -180
                  : type === "number"
                    ? [
                        "id",
                        "goal",
                        "capacity",
                        "incident",
                        "request",
                        "target",
                      ].includes(k)
                      ? 1
                      : 0
                    : undefined
              }
              max={
                type === "coord"
                  ? k === "lat"
                    ? 90
                    : 180
                  : type === "number"
                    ? 10000000
                    : undefined
              }
              maxLength={k === "password" ? 64 : k === "name" ? 80 : 2000}
              minLength={k === "password" ? 10 : undefined}
              required={!["optional", "date"].includes(type)}
            />
          )}
        </label>
      ))}
      {extra}
      <button
        disabled={
          busy ||
          fields.some(
            ([, , options]) => Array.isArray(options) && !options.length,
          )
        }
        className="primary"
      >
        {busy ? "Saving…" : label}
      </button>
      <span role="status">
        {status ||
          fields
            .filter(([, , o]) => Array.isArray(o) && o.length === 0)
            .map(([, label]) => "No choices available for " + label + ".")
            .join(" ")}
      </span>
    </form>
  );
}
export function Table({
  rows,
  cols,
  actions,
  limit = 10,
}: {
  rows: Row[];
  cols: string[];
  actions?: (r: Row) => ReactNode;
  limit?: number;
}) {
  const [page, setPage] = useState(0),
    [sort, by] = useState(""),
    [desc, reverse] = useState(false);
  const list = sort
    ? [...rows].sort(
        (a, b) =>
          String(a[sort]).localeCompare(String(b[sort]), "en", {
            numeric: true,
          }) * (desc ? -1 : 1),
      )
    : rows;
  const p = Math.min(page, Math.max(0, Math.ceil(list.length / limit) - 1));
  return !rows.length ? (
    <p className="empty">No matching records</p>
  ) : (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {cols.map((k) => (
                <th key={k}>
                  <button
                    onClick={() => {
                      by(k);
                      reverse(sort === k && !desc);
                    }}
                  >
                    {k.replaceAll("_", " ")}
                    {sort === k ? (desc ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
              {actions && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {list.slice(p * limit, (p + 1) * limit).map((r, i) => (
              <tr key={r.id ?? i}>
                {cols.map((k) => (
                  <td key={k}>
                    {["status", "severity", "priority"].includes(k) ? (
                      <Badge value={r[k]} />
                    ) : [
                        "created",
                        "stamp",
                        "started",
                        "ended",
                        "arrived",
                        "departed",
                        "delivered",
                      ].includes(k) ? (
                      stamp(r[k])
                    ) : typeof r[k] === "boolean" ? (
                      r[k] ? (
                        "Yes"
                      ) : (
                        "No"
                      )
                    ) : (
                      (r[k] ?? "—")
                    )}
                  </td>
                ))}
                {actions && (
                  <td>
                    <div className="tools">{actions(r)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > limit && (
        <div className="tools pager">
          <button disabled={!p} onClick={() => setPage(p - 1)}>
            Previous
          </button>
          {p + 1} / {Math.ceil(list.length / limit)}
          <button
            disabled={(p + 1) * limit >= list.length}
            onClick={() => setPage(p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function Export({ rows, name }: { rows: Row[]; name: string }) {
  return (
    <button disabled={!rows.length} onClick={() => exportCSV(name, rows)}>
      <Download />
      Export CSV
    </button>
  );
}
export function CaseLink({ id }: { id: number }) {
  return (
    <Link className="btn" to={"/incidents/" + id}>
      View #{id}
    </Link>
  );
}
