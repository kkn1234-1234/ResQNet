import { freeUnits, freeBeds } from "./kit";
import { Performance } from "./Review";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import jsQR from "jsqr";
import {
  Form,
  Modal,
  Table,
  Field,
  Row,
  active,
  Export,
  useApp,
  services,
  districts,
  nameOf,
  download,
  pct,
  total,
  stamp,
} from "./kit";
const loc: Field[] = [
  ["district", "District", districts],
  ["lat", "Latitude", "coord"],
  ["lng", "Longitude", "coord"],
];
const name: Field = ["name", "Name"],
  qty: Field = ["qty", "Quantity", "number"],
  person: Field = ["family", "Fictional group"];
function Create({
  action,
  title,
  fields,
}: {
  action: string;
  title: string;
  fields: Field[];
}) {
  const { run } = useApp();
  return (
    <Modal label={title}>
      <Form fields={fields} label="Save" submit={(p) => run(action, p)} />
    </Modal>
  );
}
async function readQr(file: File, kind: string) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = bitmap.width * scale;
    canvas.height = bitmap.height * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const result = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    const parts = result?.data.split(":") || [];
    if (
      parts.length !== 3 ||
      parts[0] !== "ResQNet" ||
      parts[1] !== kind ||
      !Number.isSafeInteger(+parts[2])
    )
      throw Error();
    return parts[2];
  } finally {
    bitmap.close();
  }
}
export function Operations({ page }: { page: string }) {
  const { s, can, run, toast } = useApp(),
    [type, set] = useState("Reserve"),
    [scan, code] = useState("");
  const stock = can("stock"),
    dispatch = can("dispatch"),
    shelter = can("shelter"),
    ngo = can("ngo"),
    me = s.me.id;
  const incident: Field = [
    "incident",
    "Incident",
    s.cases.filter(active).map((x) => ({
      id: x.id,
      name: "#" + x.id + " · " + x.district + " " + x.category,
    })),
  ];
  const resource: Field = ["resource", "Resource", s.resources],
    hall: Field = ["shelter", "Shelter", s.shelters],
    warehouse: Field = ["warehouse", "Warehouse", s.warehouses];
  const own = s.volunteers.find((v) => v.owner === me),
    myOrg = s.organizations.filter(
      (o) => o.verified && (o.owner === me || can("admin")),
    );
  const available = s.volunteers.filter(
    (v) => v.verified && v.available && !s.tasks.some((x) => x.busy === v.id),
  );
  const moves = s.movements.map((x) => ({
    ...x,
    resource: nameOf(s.batches, x.batch_id),
  }));
  const requests = (
    <section>
      <div className="row">
        <h2>Supply requests</h2>
        {(shelter || stock || dispatch) && (
          <Create
            title="Request supplies"
            action="request"
            fields={[resource, qty, shelter ? hall : incident]}
          />
        )}
      </div>
      <Table
        rows={s.requests.map((r) => ({
          ...r,
          resource: nameOf(s.resources, r.resource_id),
          for: r.shelter_id
            ? nameOf(s.shelters, r.shelter_id)
            : "#" + r.incident_id,
        }))}
        cols={["id", "resource", "for", "qty", "status", "stamp"]}
      />
    </section>
  );
  switch (page) {
    case "teams":
      return (
        <div className="stack">
          <section>
            <div className="row">
              <h2>Response teams</h2>
              {dispatch && (
                <div className="tools">
                  <Create
                    title="Add team"
                    action="team"
                    fields={[
                      name,
                      ["service", "Service", services],
                      ["capacity", "Capacity", "number"],
                      ...loc,
                    ]}
                  />
                  <Create
                    title="Add member"
                    action="member"
                    fields={[
                      ["team", "Team", s.teams],
                      ["member", "Member", s.people],
                    ]}
                  />
                </div>
              )}
            </div>
            <Table
              rows={s.teams.map((x) => ({
                ...x,
                members: s.team_members.filter((m) => m.team_id === x.id)
                  .length,
                status: x.incident_id
                  ? "Assigned"
                  : x.available
                    ? "Available"
                    : "Unavailable",
              }))}
              cols={[
                "id",
                "name",
                "service",
                "district",
                "capacity",
                "members",
                "status",
                "incident_id",
              ]}
              actions={
                dispatch
                  ? (x) => (
                      <button
                        disabled={!!x.incident_id}
                        onClick={() =>
                          run("availability", {
                            id: x.id,
                            available: !x.available,
                          })
                        }
                      >
                        {x.available ? "Stand down" : "Restore"}
                      </button>
                    )
                  : undefined
              }
            />
          </section>
          <section>
            <h2>Assignment history</h2>
            <Table
              rows={s.assignments}
              cols={[
                "incident_id",
                "team_id",
                "approved_by",
                "started",
                "ended",
                "outcome",
              ]}
            />
          </section>
          {requests}
        </div>
      );
    case "volunteers":
      return (
        <div className="stack">
          <section>
            <div className="row">
              <h2>{available.length} volunteers ready</h2>
              <div className="tools">
                {can("volunteer") && (
                  <Create
                    title="My volunteer record"
                    action="enroll"
                    fields={[
                      name,
                      ["skill", "Skill", s.skills],
                      ["qualification", "Qualification"],
                      ["area", "Preferred area", districts],
                      ["contact", "Emergency contact · private", "optional"],
                      ["consent", "Share these coordinates", "check"],
                      ["district", "District", districts, districts[0]],
                      ["lat", "Latitude", "optional"],
                      ["lng", "Longitude", "optional"],
                    ]}
                  />
                )}
                {dispatch && (
                  <Create
                    title="Offer task"
                    action="offer"
                    fields={[incident, ["volunteer", "Volunteer", available]]}
                  />
                )}
                {own && (
                  <button
                    onClick={() => run("duty", { available: !own.available })}
                  >
                    {own.available ? "Off duty" : "On duty"}
                  </button>
                )}
              </div>
            </div>
            <Table
              rows={s.volunteers}
              cols={[
                "id",
                "name",
                "area",
                "skill",
                "qualification",
                "verified",
                "available",
              ]}
              actions={
                can("verify")
                  ? (v) =>
                      !v.verified && (
                        <button
                          onClick={() => run("verifyVolunteer", { id: v.id })}
                        >
                          Verify
                        </button>
                      )
                  : undefined
              }
            />
          </section>
          <Performance />
          <section>
            <h2>Volunteer activity</h2>
            <Table
              rows={[...(s.task_events || [])].reverse().map((event) => {
                const task = s.tasks.find((t) => t.id === event.task_id);
                return {
                  ...event,
                  incident: task?.incident_id,
                  volunteer: nameOf(s.volunteers, task?.volunteer_id),
                };
              })}
              cols={["task_id", "incident", "volunteer", "status", "stamp"]}
              limit={6}
            />
          </section>
          <section>
            <h2>
              Task history ·{" "}
              {s.tasks.filter((x) => x.status === "Checked out").length}{" "}
              completed
            </h2>
            <Table
              rows={s.tasks
                .slice()
                .reverse()
                .map((x) => ({
                  ...x,
                  volunteer: nameOf(s.volunteers, x.volunteer_id),
                }))}
              cols={["volunteer", "incident_id", "status", "stamp"]}
              actions={(x) => (
                <>
                  {x.busy && dispatch && (
                    <button
                      onClick={() =>
                        run("task", { id: x.id, status: "Cancelled" })
                      }
                    >
                      Cancel
                    </button>
                  )}
                  {own?.id === x.volunteer_id &&
                    (
                      (
                        {
                          Offered: ["Accepted", "Rejected"],
                          Accepted: ["Checked in"],
                          "Checked in": ["In progress"],
                          "In progress": ["Checked out"],
                        } as Record<string, string[]>
                      )[x.status] || []
                    ).map((status) => (
                      <button
                        key={status}
                        onClick={() => run("task", { id: x.id, status })}
                      >
                        {status}
                      </button>
                    ))}
                  {x.status === "Checked out" && (
                    <button
                      onClick={() =>
                        download(
                          "participation-" + x.id + ".txt",
                          "ResQNet | Certificate of simulated participation\n" +
                            x.volunteer +
                            " completed task #" +
                            x.id +
                            " for incident #" +
                            x.incident_id +
                            " on " +
                            stamp(x.stamp),
                        )
                      }
                    >
                      Certificate
                    </button>
                  )}
                </>
              )}
            />
          </section>
        </div>
      );
    case "shelters":
      return (
        <div className="stack">
          <section>
            <div className="row">
              <h2>
                {s.shelters.reduce((n, h) => n + freeBeds(h), 0)} spaces
                remaining
              </h2>
              {shelter && (
                <div className="tools">
                  <Create
                    title="Add shelter"
                    action="shelter"
                    fields={[
                      name,
                      ...loc,
                      ["capacity", "Capacity", "number"],
                      ["access", "Accessibility"],
                      ["food", "Food", "number"],
                      ["water", "Water", "number"],
                    ]}
                  />
                  <Create
                    action="supplies"
                    title="Update supplies"
                    fields={[
                      hall,
                      ["opened", "Open for arrivals", "check", true],
                      ["food", "Food", "number"],
                      ["water", "Water", "number"],
                    ]}
                  />
                  <Create
                    action="checkin"
                    title="Check in"
                    fields={[hall, person, qty]}
                  />
                </div>
              )}
            </div>
            <Table
              rows={s.shelters.map((x) => ({
                ...x,
                free: freeBeds(x),
                status: !x.opened
                  ? "Closed"
                  : x.occupied >= 0.9 * x.capacity
                    ? "High occupancy"
                    : "Open",
              }))}
              cols={[
                "name",
                "district",
                "status",
                "occupied",
                "capacity",
                "free",
                "food",
                "water",
                "access_info",
              ]}
            />
          </section>
          {shelter && (
            <section>
              <h2>Occupancy history</h2>
              <Table
                rows={s.occupancy}
                cols={["shelter_id", "family", "qty", "arrived", "departed"]}
                actions={(x) =>
                  !x.departed && (
                    <button onClick={() => run("checkout", { id: x.id })}>
                      Check out
                    </button>
                  )
                }
              />
            </section>
          )}
          {requests}
        </div>
      );
    case "warehouses":
      return (
        <div className="grid2">
          <section>
            <div className="row">
              <h2>Depots</h2>
              {stock && (
                <Create
                  action="warehouse"
                  title="Add warehouse"
                  fields={[name, ...loc]}
                />
              )}
            </div>
            <Table
              rows={s.warehouses.map((x) => ({
                ...x,
                units: total(
                  s.batches.filter((b) => b.warehouse_id === x.id),
                  "stock",
                ),
              }))}
              cols={["id", "name", "district", "units"]}
            />
          </section>
          <section>
            <div className="row">
              <h2>Suppliers</h2>
              {stock && (
                <Create
                  title="Add supplier"
                  action="supplier"
                  fields={[name]}
                />
              )}
            </div>
            <Table rows={s.suppliers} cols={["id", "name"]} />
          </section>
        </div>
      );
    case "inventory":
      return (
        <div className="stack">
          <section>
            <div className="row">
              <h2>Stock by batch</h2>
              {stock && (
                <div className="tools">
                  <Create
                    title="New resource"
                    action="resource"
                    fields={[name, ["minimum", "Minimum", "number"]]}
                  />
                  <Create
                    title="Receive batch"
                    action="batch"
                    fields={[
                      warehouse,
                      resource,
                      ["supplier", "Supplier", s.suppliers],
                      ["lot", "Lot"],
                      ["expiry", "Expiry", "date"],
                      qty,
                    ]}
                  />
                </div>
              )}
            </div>
            <Table
              rows={s.batches.map((x) => ({
                ...x,
                free: freeUnits(x),
                status: x.expired
                  ? "Expired"
                  : !freeUnits(x)
                    ? "No free stock"
                    : freeUnits(x) < x.minimum
                      ? "Low stock"
                      : "Available",
              }))}
              cols={[
                "id",
                "name",
                "depot",
                "lot",
                "expiry",
                "stock",
                "reserved",
                "free",
                "status",
              ]}
              actions={(x) => (
                <Modal label={"QR #" + x.id}>
                  <QRCodeSVG size={180} value={"ResQNet:batch:" + x.id} />
                  <p>
                    {x.name} · {x.lot}
                  </p>
                </Modal>
              )}
            />
          </section>
          <div className="grid2">
            {stock && (
              <section>
                <h2>Record transaction</h2>
                <div className="tools">
                  {[
                    "Reserve",
                    "In",
                    "Out",
                    "Transfer",
                    "Reconcile",
                    "Fulfill",
                  ].map((v) => (
                    <button
                      className={type === v ? "selected" : ""}
                      key={v}
                      onClick={() => set(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <Form
                  key={type + scan}
                  label={type}
                  fields={[
                    [
                      "batch",
                      "Stock batch",
                      s.batches
                        .filter(
                          (x) =>
                            !x.expired || ["Reconcile", "In"].includes(type),
                        )
                        .map((x) => ({
                          id: x.id,
                          name: "#" + x.id + " " + x.name + " · " + x.depot,
                        })),
                      scan,
                    ],
                    qty,
                    ...(type === "Reserve"
                      ? [incident]
                      : type === "Transfer"
                        ? [
                            [
                              "destination",
                              "To warehouse",
                              s.warehouses,
                            ] as Field,
                          ]
                        : type === "Fulfill"
                          ? [
                              [
                                "request",
                                "Pending request ID",
                                "number",
                              ] as Field,
                            ]
                          : []),
                  ]}
                  submit={(p) => run("move", { ...p, type })}
                />
                <label>
                  Scan a batch QR from a photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={async (e) => {
                      try {
                        const batch = await readQr(e.target.files![0], "batch");
                        if (
                          !s.batches.some(
                            (x) => String(x.id) === batch && !x.expired,
                          )
                        )
                          throw Error();
                        code(batch);
                      } catch {
                        toast("Could not read a ResQNet batch code");
                      }
                    }}
                  />
                </label>
              </section>
            )}
            <section>
              <h2>Reservations</h2>
              <Table
                rows={s.reservations}
                cols={["batch_id", "incident_id", "qty", "status"]}
                actions={
                  stock
                    ? (x) =>
                        x.status === "Reserved" && (
                          <>
                            <button
                              onClick={() => run("release", { id: x.id })}
                            >
                              Release
                            </button>
                            <button
                              onClick={() => run("consume", { id: x.id })}
                            >
                              Consume
                            </button>
                          </>
                        )
                    : undefined
                }
              />
            </section>
          </div>
          {requests}
          <section>
            <div className="row">
              <h2>Movement ledger</h2>
              <Export rows={moves} name="movements" />
            </div>
            <Table
              rows={moves}
              cols={["id", "resource", "action", "qty", "stamp"]}
            />
          </section>
        </div>
      );
    default:
      return (
        <div className="stack">
          {page === "organizations" && (
            <section>
              <div className="row">
                <h2>Relief partners</h2>
                {ngo && (
                  <Create
                    title="Register organization"
                    action="organization"
                    fields={[name]}
                  />
                )}
              </div>
              <Table
                rows={s.organizations}
                cols={["name", "verified"]}
                actions={
                  can("verify")
                    ? (x) =>
                        !x.verified && (
                          <button
                            onClick={() => run("approveOrg", { id: x.id })}
                          >
                            Verify
                          </button>
                        )
                    : undefined
                }
              />
            </section>
          )}
          <section>
            <div className="row">
              <h2>Material relief campaigns</h2>
              <div className="tools">
                {ngo && (
                  <Create
                    action="campaign"
                    title="Launch campaign"
                    fields={[
                      ["org", "Verified organization", myOrg],
                      name,
                      resource,
                      ["goal", "Goal", "number"],
                    ]}
                  />
                )}
                {can("donate") && (
                  <Create
                    action="donate"
                    title="Record donation"
                    fields={[["campaign", "Campaign", s.campaigns], qty]}
                  />
                )}
              </div>
            </div>
            <p>Training contributions only. No payments.</p>
            <Table
              rows={s.campaigns.map((x) => {
                const received = total(
                  s.donations.filter((d) => d.campaign_id === x.id),
                  "qty",
                );
                return {
                  ...x,
                  organization: nameOf(s.organizations, x.org_id),
                  resource: nameOf(s.resources, x.resource_id),
                  received,
                  progress: pct(received, x.goal),
                };
              })}
              cols={[
                "name",
                "organization",
                "resource",
                "goal",
                "received",
                "progress",
              ]}
            />
          </section>
          <section>
            <div className="row">
              <h2>Distribution history</h2>
              <Export rows={s.donations} name="contributions" />
            </div>
            <label>
              Scan a donation receipt
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={async (e) => {
                  try {
                    code(await readQr(e.target.files![0], "donation"));
                  } catch {
                    toast("Invalid donation QR");
                  }
                }}
              />
            </label>
            {scan && (
              <button onClick={() => code("")}>Clear scan #{scan}</button>
            )}
            <Table
              rows={s.donations
                .filter((d) => !scan || String(d.id) === scan)
                .reverse()
                .map((x) => ({
                  ...x,
                  campaign: nameOf(s.campaigns, x.campaign_id),
                }))}
              cols={[
                "id",
                "campaign",
                "qty",
                "stamp",
                "destination",
                "delivered",
              ]}
              actions={(x) => (
                <>
                  {ngo && !x.delivered && (
                    <Modal label="Distribute">
                      <Form
                        label="Confirm distribution"
                        fields={[["destination", "Recipient site"]]}
                        submit={(p) => run("distribute", { ...p, id: x.id })}
                      />
                    </Modal>
                  )}
                  <button
                    onClick={() =>
                      download(
                        "receipt-" + x.id + ".txt",
                        "ResQNet | Simulated donation receipt #" +
                          x.id +
                          "\n" +
                          x.campaign +
                          " · " +
                          x.qty +
                          " units · " +
                          stamp(x.stamp),
                      )
                    }
                  >
                    Receipt
                  </button>
                  <Modal label="QR">
                    <QRCodeSVG value={"ResQNet:donation:" + x.id} />
                  </Modal>
                </>
              )}
            />
          </section>
        </div>
      );
  }
}
