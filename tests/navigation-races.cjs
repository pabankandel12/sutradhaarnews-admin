// Run against the admin dev server. All API requests are mocked.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.ADMIN_TEST_URL || "http://localhost:3001";
const account = { role: "ADMIN", name: "Editor", email: "admin@example.com" };
const story = (id) => ({
  id,
  title: "Preview " + id,
  status: "IN_REVIEW",
  updatedAt: "2026-12-01T04:00:00Z",
  author: { name: "Editor" },
  category: { name: "समाज" },
});

(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        /unhandledRejection.*AbortError|signal is aborted without reason/.test(
          message.text(),
        )
      )
        errors.push(message.text());
    });
    await page.addInitScript(() =>
      localStorage.setItem("sutradhaar_admin_token", "fixture"),
    );
    let releaseSlow;
    const slow = new Promise((resolve) => {
      releaseSlow = resolve;
    });
    let previewStarted;
    const started = new Promise((resolve) => {
      previewStarted = resolve;
    });
    let role = "ADMIN";
    let reviewLoads = 0;
    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.split("/api/v1")[1];
      if (path === "/auth/me") return route.fulfill({ json: { ...account, role } });
      if (path === "/articles/workspace/page")
        return route.fulfill({ json: { data: [], meta: { page: 1, total: 0, limit: 10 }, totals: { all: 0, draft: 0, review: 0, published: 0 } } });
      if (path === "/articles") {
        if (url.searchParams.get("status") === "IN_REVIEW") reviewLoads++;
        return route.fulfill({ json: [story("old"), story("new")] });
      }
      if (path === "/articles/old") {
        previewStarted();
        await slow;
        return route
          .fulfill({ status: 503, json: { message: "obsolete preview error" } })
          .catch(() => {});
      }
      if (path === "/articles/new")
        return route.fulfill({
          json: {
            ...story("new"),
            content: { text: "Current preview content" },
          },
        });
      return route.fulfill({ json: [] });
    });
    await page.goto(base + "/review");
    await page.getByRole("button", { name: /Preview old/ }).click();
    await started;
    await page.getByRole("button", { name: /Preview new/ }).click();
    await page.getByText("Current preview content", { exact: true }).waitFor();
    releaseSlow();
    const side = page.locator(".sidebar");
    await side.locator('a[href="/articles"]').click();
    await page.waitForURL("**/articles");
    await side.locator('a[href="/review"]').click();
    await page.waitForURL("**/review");
    await page.getByRole("button", { name: /Preview new/ }).waitFor();
    assert.equal(
      await page.getByText("obsolete preview error", { exact: true }).count(),
      0,
    );
    assert.deepEqual(errors, []);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("sutradhaar_admin_token")),
      "fixture",
    );
    const previousLoads = reviewLoads;
    role = "REPORTER";
    await page.goto(base + "/review");
    await page.waitForURL(base + "/");
    assert.equal(reviewLoads, previousLoads, "A reporter must not request the review queue before access is checked");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: review preview race, review/articles navigation, no unhandled aborts or stale error toast, and no premature review request.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
