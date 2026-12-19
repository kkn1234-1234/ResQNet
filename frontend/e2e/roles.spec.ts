import { test, expect } from "@playwright/test";
test("ten role dashboards, protected routes, and real CSV downloads", async ({
  browser,
}) => {
  for (const role of [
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
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 960 },
    });
    await page.goto("/login");
    await page.getByLabel("Demo role").selectOption(role);
    await page.getByLabel("Password", { exact: true }).fill("Riverbend!42");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("heading", { name: "Command centre" }),
    ).toBeVisible();
    await expect(page.locator(".user small")).toHaveText(role);
    const headline: Record<string, string> = {
      admin: "Active incidents",
      officer: "Review required",
      dispatch: "Awaiting assignment",
      leader: "Team incidents",
      volunteer: "My offers",
      ngo: "My campaigns",
      shelter: "Open shelters",
      citizen: "Reports I filed",
      warehouse: "Depots",
      analyst: "Period reports",
    };
    await expect(page.locator(".metrics small").first()).toHaveText(
      headline[role],
    );
    if (role === "citizen") {
      const state = await (await page.request.get("/api/state")).json();
      const owned = state.cases.filter(
        (x: { owner: number }) => x.owner === state.me.id,
      );
      await page.locator("a.shortcut").click();
      await expect(page.getByLabel("Report ownership")).toHaveValue("mine");
      await expect(
        page.getByRole("heading", {
          name: "Report queue · " + owned.length,
          exact: true,
        }),
      ).toBeVisible();
      await page.getByLabel("Report ownership").selectOption("all");
      await expect(
        page.getByRole("heading", {
          name: "Report queue · " + state.cases.length,
          exact: true,
        }),
      ).toBeVisible();
    }
    if (role === "analyst") {
      await expect(page.getByText("New report", { exact: true })).toHaveCount(
        0,
      );
      await page.goto("/users");
      await expect(page.getByText("Access denied")).toBeVisible();
      for (const route of ["incidents", "reports"]) {
        await page.goto("/" + route);
        const wait = page.waitForEvent("download");
        await page.getByRole("button", { name: "Export CSV" }).click();
        const data = await wait;
        const chunks = [];
        for await (const chunk of await data.createReadStream())
          chunks.push(chunk);
        const text = Buffer.concat(chunks).toString();
        expect(text).toContain(route === "incidents" ? "district" : "metric");
        expect(text.split("\n").length).toBeGreaterThan(5);
      }
    }
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await page.close();
  }
});
