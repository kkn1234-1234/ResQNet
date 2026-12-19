// @vitest-environment jsdom
import { it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  active,
  pct,
  Form,
  Table,
  freeUnits,
  freeBeds,
  firstAssignmentTimes,
  sitePlans,
} from "./kit";
it("excludes merged and resolved cases", () => {
  expect(
    ["Reported", "Merged", "Closed", "Resolved"].filter((status) =>
      active({ status }),
    ),
  ).toEqual(["Reported"]);
  expect(pct(1, 4)).toBe("25%");
});
it("paginates and sorts records", () => {
  render(
    <Table
      rows={[{ name: "Zed" }, { name: "Alex" }]}
      cols={["name"]}
      limit={1}
    />,
  );
  fireEvent.click(screen.getByText("name"));
  expect(screen.getByText("Alex")).toBeTruthy();
  fireEvent.click(screen.getByText("Next"));
  expect(screen.getByText("Zed")).toBeTruthy();
});
it("uses accessible labels and reports failed submissions", async () => {
  render(
    <Form
      label="Save"
      fields={[["name", "Name"]]}
      submit={async () => {
        throw Error("Duplicate");
      }}
    />,
  );
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Demo" },
  });
  fireEvent.click(screen.getByText("Save"));
  expect(await screen.findByText("Duplicate")).toBeTruthy();
});
it("conserves capacity across alternative plans, loss and zero demand", () => {
  const sites = [
    { name: "A", capacity: 4 },
    { name: "B", capacity: 6 },
  ];
  expect(
    sitePlans(sites, 5, 0).map((x) => [x.sequential, x.proportional]),
  ).toEqual([
    [4, 2],
    [1, 3],
  ]);
  for (const loss of [0, 33, 80, 100])
    for (const extra of [0, 5])
      for (const demand of [0, 1, 4, 9, 20]) {
        const rows = sitePlans(sites, demand, extra, loss);
        for (const method of ["sequential", "proportional"] as const) {
          expect(
            rows.every((r) => r[method] >= 0 && r[method] <= r.capacity),
          ).toBeTruthy();
          expect(rows.reduce((a, b) => a + b[method], 0)).toBe(
            Math.min(demand, Math.floor((10 * (100 - loss)) / 100) + extra),
          );
        }
      }
  expect(sitePlans([], 8, 0)).toEqual([]);
});
it("excludes expired lots and closed shelters from usable supply", () => {
  expect(freeUnits({ stock: 9, reserved: 4, expired: true })).toBe(0);
  expect(freeUnits({ stock: 9, reserved: 4, expired: false })).toBe(5);
  expect(freeBeds({ occupied: 5, capacity: 10, opened: false })).toBe(0);
  expect(freeBeds({ occupied: 5, capacity: 10, opened: true })).toBe(5);
});
it("measures assignment latency once per incident even after reassignment", () => {
  expect(
    firstAssignmentTimes(
      [
        { id: 1, created: 10 },
        { id: 2, created: 5 },
      ],
      [
        { incident_id: 1, started: 80 },
        { incident_id: 1, started: 30 },
      ],
    ),
  ).toEqual([20]);
});
it("keeps the reset password masked without requiring a password for verification", () => {
  render(
    <Form
      label="Verify"
      fields={[["password", "New password", "optional"]]}
      submit={async () => {}}
    />,
  );
  const field = screen.getByLabelText("New password") as HTMLInputElement;
  expect(field.type).toBe("password");
  expect(field.required).toBe(false);
});
