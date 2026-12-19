import { test, expect, Page, Locator } from "@playwright/test";
const btn = (p: Page | Locator, name: string) =>
  p.getByRole("button", { name, exact: true });
const pos = { lat: "16.42", lng: "80.51", district: "Guntur" };
const label = () => "UI " + Date.now();
async function login(page: Page, role = "admin") {
  await page.goto("/login");
  await page.getByLabel("Demo role").selectOption(role);
  await page.getByLabel("Password", { exact: true }).fill("Riverbend!42");
  await btn(page, "Sign in").click();
  await expect(page.locator(".online")).toHaveText("Live", { timeout: 15000 });
}
async function command(page: Page, control: Locator, action: string) {
  const reply = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/command") &&
      r.request().postDataJSON().action === action,
  );
  await control.click();
  const r = await reply;
  expect(r.status(), action + " " + (await r.text())).toEqual(200);
  return (await r.json()).id as number;
}
type Input = Record<string, string | number>;
async function fill(form: Locator, values: Input) {
  for (const [key, v] of Object.entries(values)) {
    const f = form.locator('[name="' + key + '"]');
    if (typeof v === "number") await f.selectOption({ index: v });
    else if (await f.evaluate((el) => el.tagName === "SELECT"))
      await f.selectOption({ label: v });
    else await f.fill(v);
  }
}
async function modal(
  page: Page,
  title: string,
  action: string,
  values: Input,
  submit = "Save",
) {
  await btn(page, title).click();
  const dialog = page.getByRole("dialog");
  await fill(dialog, values);
  const id = await command(page, btn(dialog, submit), action);
  await btn(dialog, "Close").click();
  return id;
}
test.beforeEach(async ({ baseURL, page }) => {
  test.skip(
    baseURL !== "http://127.0.0.1:15174",
    "Use only the disposable audit project",
  );
  page.setDefaultTimeout(9000);
});
test("public routes, mobile layout, account request and password recovery", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of [
    "",
    "about",
    "features",
    "register",
    "login",
    "forgot",
    "confirm",
    "missing",
  ]) {
    await page.goto("/" + path);
    await expect(page.locator("main")).toBeVisible();
    if (path === "missing")
      await expect(page.getByText("Page not found")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      path,
    ).toBeLessThanOrEqual(2);
  }
  const email = "web-" + Date.now() + "@demo.test";
  await page.goto("/register");
  const f = page.locator("form");
  await fill(f, { name: "Test person", email, password: "Exercise!2026" });
  await f.locator("button").click();
  await expect(page.getByText(/Account #/)).toBeVisible();
  await page.goto("/forgot");
  await fill(f, { email: "citizen@demo.test" });
  await f.locator("button").click();
  await expect(page.getByText(/Check the local mailbox/)).toBeVisible();
  await page.goto("/confirm");
  await expect(f.locator("[name=password]")).toHaveAttribute(
    "type",
    "password",
  );
});
test("warehouse, supplier, resource, batch, reservation, release and ledger download", async ({
  page,
}) => {
  await login(page, "warehouse");
  const name = label();
  await page.goto("/warehouses");
  await modal(page, "Add warehouse", "warehouse", { name, ...pos });
  await modal(page, "Add supplier", "supplier", { name });
  await page.goto("/inventory");
  await modal(page, "New resource", "resource", { name, minimum: "4" });
  await modal(page, "Receive batch", "batch", {
    warehouse: name,
    resource: name,
    supplier: name,
    lot: name,
    expiry: "2031-01-04",
    qty: "16",
  });
  const form = page
    .locator("form")
    .filter({ has: page.locator("[name=batch]") });
  const opt = form.locator("[name=batch] option").filter({ hasText: name });
  const batch = await opt.getAttribute("value");
  expect(batch).toBeTruthy();
  await form.locator("[name=batch]").selectOption(batch!);
  await fill(form, { qty: "4", incident: 1 });
  await command(page, btn(form, "Reserve"), "move");
  const row = page
    .getByRole("row")
    .filter({ has: btn(page, "Release") })
    .filter({
      has: page.getByRole("cell", { name: String(batch), exact: true }),
    });
  await command(page, btn(row, "Release"), "release");
  const wait = page.waitForEvent("download");
  await btn(page, "Export CSV").click();
  expect((await wait).suggestedFilename()).toContain("movement");
});
test("shelter supplies and occupancy reconciliation", async ({ page }) => {
  await login(page, "shelter");
  const name = label();
  await page.goto("/shelters");
  await modal(page, "Add shelter", "shelter", {
    name,
    ...pos,
    capacity: "10",
    access: "Level entrance",
    food: "20",
    water: "30",
  });
  await modal(page, "Update supplies", "supplies", {
    shelter: name,
    food: "13",
    water: "28",
  });
  await modal(page, "Check in", "checkin", {
    shelter: name,
    family: name,
    qty: "4",
  });
  const row = page
    .getByRole("row")
    .filter({ hasText: name })
    .filter({ has: btn(page, "Check out") });
  await command(page, btn(row, "Check out"), "checkout");
  const s = await (await page.request.get("/api/state")).json();
  expect(s.shelters.find((h: any) => h.name === name)).toMatchObject({
    occupied: 0,
    food: 13,
    water: 28,
  });
});
test("verified campaign, material donation, receipt and delivery", async ({
  page,
}) => {
  await login(page);
  const name = label();
  await page.goto("/organizations");
  await modal(page, "Register organization", "organization", { name });
  const org = page.getByRole("row").filter({ hasText: name });
  await command(page, btn(org, "Verify"), "approveOrg");
  await modal(page, "Launch campaign", "campaign", {
    org: name,
    name,
    resource: 1,
    goal: "30",
  });
  await modal(page, "Record donation", "donate", { campaign: name, qty: "10" });
  await page.goto("/donations");
  const row = page
    .getByRole("row")
    .filter({ hasText: name })
    .filter({ has: btn(page, "Receipt") });
  const d = page.waitForEvent("download");
  await btn(row, "Receipt").click();
  const file = await d;
  const data = [];
  for await (const chunk of await file.createReadStream()) data.push(chunk);
  expect(Buffer.concat(data).toString()).toContain(name + " · 10 units");
  await btn(row, "Distribute").click();
  const dialog = page.getByRole("dialog");
  await fill(dialog, { destination: "Exercise hall" });
  await command(page, btn(dialog, "Confirm distribution"), "distribute");
  await expect(row).toContainText("Exercise hall");
});
test("team, member, messaging, notices, preferences and scenario playback", async ({
  page,
}) => {
  await login(page);
  const name = label();
  await page.goto("/teams");
  await modal(page, "Add team", "team", {
    name,
    service: "Rescue",
    capacity: "12",
    ...pos,
  });
  await modal(page, "Add member", "member", { team: name, member: 1 });
  await page.goto("/messages");
  const f = page.locator("main form.fields").first();
  await fill(f, { body: name });
  await command(page, btn(page, "Send to channel"), "message");
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.goto("/notifications");
  await modal(
    page,
    "Announcement",
    "announce",
    { body: name, priority: "Routine" },
    "Send in app",
  );
  await command(page, btn(page, "Mark all read"), "read");
  await page.goto("/profile");
  await command(page, btn(page, "Save preferences"), "profile");
  await page.goto("/simulator");
  await expect(
    page.getByRole("heading", { name: "Alternative allocations" }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "proportional" }),
  ).toHaveCount(2);
  await page.getByLabel("Scenario").selectOption("Cyclone");
  await page.getByLabel("Simultaneous reports").fill("67");
  await page.getByLabel(/Connectivity loss/).check();
  await command(page, btn(page, "Save exercise"), "scenario");
  await page.reload();
  await page
    .getByRole("button", { name: /Cyclone ·/ })
    .last()
    .click();
  await expect(page.getByLabel("Simultaneous reports")).toHaveValue("67");
  await expect(page.getByLabel(/Connectivity loss/)).toBeChecked();
});
test("AI fault leaves manual reporting and attachment download usable", async ({
  page,
}) => {
  await login(page, "citizen");
  await page.goto("/new");
  await page.getByLabel("Description").fill("Flood training " + Date.now());
  await page.getByLabel("Assistance").fill("Boat");
  await page.route("**/api/classify", (r) =>
    r.fulfill({
      status: 503,
      json: { message: "AI unavailable", error: "AI unavailable" },
    }),
  );
  await btn(page, "Suggest classification").click();
  await expect(page.getByText(/AI unavailable/)).toBeVisible();
  await btn(page, "Submit report").click();
  const input = page.locator("input[type=file]");
  await expect(input).toBeVisible();
  const png = await page.locator("h1").first().screenshot();
  await input.setInputFiles({
    name: "training.png",
    mimeType: "image/png",
    buffer: png,
  });
  const file = page.getByRole("link", { name: /File #/ });
  await expect(file).toBeVisible();
  const r = await page.request.get((await file.getAttribute("href"))!);
  expect(await r.body()).toEqual(png);
});
test("volunteer task progress and certificate across two live roles", async ({
  page,
  browser,
}) => {
  const field = await browser.newPage();
  try {
    await login(page, "dispatch");
    await login(field, "volunteer");
    await page.goto("/volunteers");
    await field.goto("/volunteers");
    await modal(page, "Offer task", "offer", {
      incident: 1,
      volunteer: "Volunteer 1",
    });
    for (const step of [
      "Accepted",
      "Checked in",
      "In progress",
      "Checked out",
    ]) {
      await command(field, btn(field, step), "task");
    }
    const download = field.waitForEvent("download");
    await btn(field, "Certificate").first().click();
    const chunks = [];
    for await (const part of await (await download).createReadStream())
      chunks.push(part);
    expect(Buffer.concat(chunks).toString()).toContain(
      "Volunteer 1 completed task #",
    );
    await expect(
      page.getByText("Checked out", { exact: true }).first(),
    ).toBeVisible();
  } finally {
    await field.close();
  }
});
test("mobile navigation, all map layers, search, radius, route and replay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await btn(page, "Toggle navigation").click();
  await page.locator('aside a[href="/map"]').click();
  await page.getByLabel("Search district").fill("Guntur");
  await btn(page, "Locate").click();
  await page.getByLabel(/Radius .* km/).fill("65");
  await page.getByLabel("Simulated route").selectOption({ index: 1 });
  for (const layer of [
    "Incidents",
    "Shelters",
    "Teams",
    "Warehouses",
    "Hospitals",
    "Volunteers",
    "Zones",
    "Heatmap",
    "Shortages",
  ])
    await page.getByLabel(layer, { exact: true }).click();
  await btn(page, "Full screen").click();
  await btn(page, "Restore").click();
  await btn(page, "Replay").click();
  await btn(page, "Pause").click();
  await expect(
    page.getByRole("heading", { name: /Reports in 24 hours/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});
test("WebSocket interruption falls back to polling and analyst totals follow period", async ({
  page,
}) => {
  await page.routeWebSocket("**/events", (ws) => ws.close({ code: 1011 }));
  await page.goto("/login");
  await page.getByLabel("Demo role").selectOption("analyst");
  await page.getByLabel("Password", { exact: true }).fill("Riverbend!42");
  await btn(page, "Sign in").click();
  await expect(page.locator(".online")).toHaveText("Polling");
  const poll = page.waitForResponse(
    (r) => r.url().endsWith("/api/state") && r.status() === 200,
    { timeout: 14000 },
  );
  const { cases: rows } = await (await page.request.get("/api/state")).json();
  for (const n of [1, 7, 30, 90]) {
    await page.getByLabel("Time window").selectOption(String(n));
    const count = rows.filter(
      (r: any) => r.created >= Date.now() - 86400000 * n,
    ).length;
    await expect(page.locator(".metrics strong").first()).toHaveText(
      String(count),
    );
  }
  await poll;
});
test("offline cold start respects saved reporting permission", async ({
  page,
  context,
}) => {
  for (const role of ["analyst", "citizen"]) {
    await login(page, role);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.reload();
    if (role === "citizen")
      await expect(page.getByLabel("Description")).toBeVisible();
    else
      await expect(
        page.getByText("Reconnect to confirm your reporting permissions."),
      ).toBeVisible();
    await context.setOffline(false);
    await expect(page.locator(".online")).toHaveText("Live", {
      timeout: 15000,
    });
    await btn(page, "Sign out").click();
    await expect(btn(page, "Sign in")).toBeVisible();
  }
});
