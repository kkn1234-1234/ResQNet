import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useApp, Row, Table, api, stamp, Export, pct } from "./kit";
import { MapView } from "./Map";

export function Performance() {
  const { s } = useApp();
  const rows = s.volunteers
    .map((person) => {
      const tasks = s.tasks.filter((t) => t.volunteer_id === person.id);
      const completed = tasks.filter((t) => t.status === "Checked out").length;
      const rejected = tasks.filter((t) => t.status === "Rejected").length;
      const decided = tasks.filter(
        (t) => !["Offered", "Cancelled", "Resolved"].includes(t.status),
      ).length;
      return {
        volunteer: person.name,
        skill: person.skill,
        offers: tasks.length,
        active: tasks.filter((x) => x.busy).length,
        declined: rejected,
        completed,
        completion: pct(completed, decided),
        last_update: tasks.length
          ? stamp(Math.max(...tasks.map((t) => t.stamp)))
          : "—",
      };
    })
    .sort((a, b) => b.completed - a.completed || b.offers - a.offers);
  return (
    <section>
      <div className="row">
        <h2>Volunteer performance</h2>
        <Export name="volunteer-participation" rows={rows} />
      </div>
      <p>
        Completion compares checked-out tasks with offers the volunteer accepted
        or declined. Pending, cancelled and automatically released tasks are
        excluded.
      </p>
      <Table
        rows={rows}
        cols={[
          "volunteer",
          "skill",
          "offers",
          "active",
          "declined",
          "completed",
          "completion",
          "last_update",
        ]}
        limit={6}
      />
    </section>
  );
}
export function Replay() {
  const { s } = useApp();
  const [id, select] = useState(0),
    [frame, jump] = useState(0),
    [playing, setPlay] = useState(false);
  const item = s.cases.find((x) => x.id === id);
  const result = useQuery({
    queryKey: ["case", id, item?.version],
    queryFn: () => api("cases/" + id),
    enabled: !!item,
  });
  const events: Row[] = result.data ? [...result.data.history].reverse() : [];
  const now = events[frame];
  useEffect(() => {
    if (!playing || frame >= events.length - 1) {
      setPlay(false);
      return;
    }
    const timer = setTimeout(() => jump((i) => i + 1), 1600);
    return () => clearTimeout(timer);
  }, [playing, frame, events.length]);
  const record = s.assignments.find(
    (a) =>
      a.incident_id === id &&
      a.started <= now?.stamp &&
      (!a.ended || a.ended > now.stamp),
  );
  const team = s.teams.find((t) => t.id === record?.team_id);
  return (
    <section>
      <div className="row">
        <h2>Incident timeline replay</h2>
        <select
          aria-label="Replay incident"
          value={id}
          onChange={(e) => {
            select(+e.target.value);
            jump(0);
            setPlay(false);
          }}
        >
          <option value={0}>Choose a report</option>
          {s.cases.map((x) => (
            <option key={x.id} value={x.id}>
              #{x.id} · {x.district} · {x.category}
            </option>
          ))}
        </select>
      </div>
      {result.isError && <p role="alert">History unavailable</p>}
      {!item && (
        <p>
          Choose an incident to step through its recorded actions and team
          assignments.
        </p>
      )}
      {item && now && (
        <div className="grid2">
          <div>
            <h3>{now.event}</h3>
            <p>
              {stamp(now.stamp)} · {frame + 1} of {events.length}
            </p>
            <p>Team at this time · {team?.name || "No active assignment"}</p>
            <input
              type="range"
              aria-label="Recorded event"
              min="0"
              max={events.length - 1}
              value={frame}
              onChange={(e) => {
                jump(+e.target.value);
                setPlay(false);
              }}
            />
            <div className="tools">
              <button disabled={frame === 0} onClick={() => jump(frame - 1)}>
                Previous event
              </button>
              <button
                disabled={events.length < 2}
                onClick={() => {
                  if (frame === events.length - 1) jump(0);
                  setPlay(!playing);
                }}
              >
                {playing ? "Pause events" : "Play events"}
              </button>
              <button
                disabled={frame === events.length - 1}
                onClick={() => jump(frame + 1)}
              >
                Next event
              </button>
            </div>
            <p>
              Location and marker severity reflect the current case. The team
              point uses the recorded assignment and its current base.
            </p>
            <Link to={"/incidents/" + id}>Open report #{id}</Link>
          </div>
          <MapView items={[item]} chosen={team} />
        </div>
      )}
    </section>
  );
}
