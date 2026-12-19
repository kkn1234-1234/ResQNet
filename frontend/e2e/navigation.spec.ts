import { test, expect, Page } from "@playwright/test";
import fs from "node:fs";
export function watch(page: Page, errors: string[]) {
  page.on("pageerror", (e) => errors.push(e.stack || e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  page.on("requestfailed", (r) => {
    if (!r.failure()?.errorText.includes("ABORTED"))
      errors.push(new URL(r.url()).pathname + " " + r.failure()?.errorText);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 180));
  });
}
test("all role routes, permission gates and sidebar links", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  const checks: Record<string, string[]> = {};
  for (const role of "admin officer dispatch leader volunteer ngo shelter citizen warehouse analyst".split(
    " ",
  )) {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 830 },
    });
    watch(page, errors);
    await page.goto("/login");
    await page.getByLabel("Demo role").selectOption(role);
    await page.getByLabel("Password", { exact: true }).fill("Riverbend!42");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator(".online")).toHaveText("Live", {
      timeout: 15000,
    });
    const { permissions } = await (await page.request.get("/api/state")).json();
    checks[role] = [];
    const gates: Record<string, string> = {
      messages: "message",
      users: "admin",
      audit: "audit",
      new: "report",
    };
    for (const path of [
      "",
      "incidents",
      "map",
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
      "quality",
      "reports",
      "messages",
      "notifications",
      "users",
      "audit",
      "settings",
      "help",
      "profile",
      "incidents/1",
      "new",
    ]) {
      const expected = !(path in gates) || permissions.includes(gates[path]);
      const a = page.locator('aside nav a[href="/' + path + '"]');
      if (path !== "new" && path !== "incidents/1")
        await expect(a).toHaveCount(expected ? 1 : 0);
      if (await a.count()) await a.click();
      else await page.goto("/" + path);
      await expect(page).toHaveURL(new URL("/" + path, baseURL).href);
      await expect(page.locator("main section").first()).toBeVisible();
      await expect(
        page.getByText("Access denied", { exact: true }),
      ).toHaveCount(expected ? 0 : 1);
      await expect(page.getByText(/Page not found/)).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(2);
      checks[role].push("/" + path + (expected ? "" : " (denied)"));
    }
    await page.close();
  }
  expect([...new Set(errors)]).toEqual([]);
  fs.mkdirSync("../testing/evidence", { recursive: true });
  fs.writeFileSync(
    "../testing/evidence/routes.json",
    JSON.stringify({ checks, errors }, null, 2),
  );
});
