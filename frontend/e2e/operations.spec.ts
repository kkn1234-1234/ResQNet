import { test, expect, Page } from "@playwright/test";
import fs from "node:fs";
const folder = "../documentation/screenshots/";
fs.mkdirSync(folder, { recursive: true });
async function login(page: Page, role = "admin") {
  await page.goto("/login");
  await page.getByLabel("Demo role").selectOption(role);
  await page.getByLabel("Password", { exact: true }).fill("Riverbend!42");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Command centre" }),
  ).toBeVisible();
  await expect(page.locator(".online")).toHaveText("Live", { timeout: 12000 });
}
const shot = async (p: Page, name: string) => {
  await p.waitForTimeout(550);
  await p.screenshot({ path: folder + name + ".png" });
};
test("desktop, tablet and mobile routes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  await page.goto("/");
  await shot(page, "landing");
  await login(page);
  await shot(page, "dashboard");
  for (const [width, height] of [
    [1440, 960],
    [820, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of [
      "",
      "map",
      "incidents",
      "incidents/1",
      "new",
      "teams",
      "volunteers",
      "inventory",
      "warehouses",
      "shelters",
      "organizations",
      "donations",
      "ai",
      "forecasts",
      "simulator",
      "reports",
      "quality",
      "messages",
      "notifications",
      "users",
      "audit",
      "settings",
      "help",
      "profile",
    ]) {
      await page.goto("/" + path);
      await expect(page.locator("main section").first()).toBeVisible({
        timeout: 10000,
      });
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (overflow > 2)
        errors.push(path + " at " + width + " overflow " + overflow);
      if (
        (width !== 1440 && !path) ||
        (width === 1440 &&
          ["map", "inventory", "forecasts", "incidents/1"].includes(path))
      )
        await shot(page, (path || "dashboard").replace("/", "-") + width);
    }
  }
  expect(errors).toEqual([]);
});
test("two sessions, report and approve through resolution", async ({
  browser,
}) => {
  const first = await browser.newPage(),
    second = await browser.newPage();
  await login(first);
  await login(second, "officer");
  const label = "Flood river water rising " + Date.now();
  await second.goto("/incidents");
  await expect(second.locator(".online")).toHaveText("Live");
  await first.getByText("New report", { exact: true }).click();
  await first.getByLabel("Assistance").fill("Boat");
  await first.getByLabel("Description").fill(label);
  await first.getByRole("button", { name: "Suggest classification" }).click();
  await expect(first.locator(".advice")).toContainText("Flood");
  await first.getByRole("button", { name: "Submit report" }).click();
  await expect(first.getByText(label)).toBeVisible();
  const id = first.url().split("/").pop();
  await expect(second.getByText("View #" + id, { exact: true })).toBeVisible({
    timeout: 4500,
  });
  for (const name of [
    "Move to Under Verification",
    "Move to Verified",
    "Move to Awaiting Assignment",
  ])
    await first.getByRole("button", { name }).click();
  await first.getByLabel("Qualified team").selectOption({ index: 1 });
  await first.getByRole("button", { name: "Approve assignment" }).click();
  await first.getByRole("button", { name: "Move to In Progress" }).click();
  await first.getByRole("button", { name: "Move to Resolved" }).click();
  await expect(first.getByText("Move to Closed")).toBeVisible();
  await first.close();
  await second.close();
});
test("offline report remains pending, then synchronizes once", async ({
  page,
  context,
}) => {
  await login(page, "citizen");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto("/new");
  await expect(page.getByLabel("Description")).toBeVisible();
  await context.setOffline(true);
  const text = "Offline training " + Date.now();
  await page.getByLabel("Assistance").fill("Supplies");
  await page.getByLabel("Description").fill(text);
  await page.getByText("Submit report").click();
  await expect(page.getByText(/pending synchronization/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator(".online")).toHaveText("Live", { timeout: 15000 });
  await expect
    .poll(
      async () =>
        await page.evaluate(
          async (t) =>
            (await (await fetch("/api/state")).json()).cases.filter(
              (x: any) => x.description === t,
            ).length,
          text,
        ),
    )
    .toBe(1);
  await expect(page.getByText(/pending · Retry/)).toHaveCount(0);
});
