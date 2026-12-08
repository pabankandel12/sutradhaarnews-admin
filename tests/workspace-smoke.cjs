/* Run with Playwright available in NODE_PATH. All API responses are fixtures;
   this suite never changes the newsroom database. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.ADMIN_TEST_URL || "http://127.0.0.1:3101";
const articles = Array.from({ length: 25 }, (_, index) => ({
  id: `story-${index}`,
  title: `समाचार ${index + 1}: नागरिक र समाजको विशेष रिपोर्ट`,
  status: index % 2 ? "PUBLISHED" : "DRAFT",
  updatedAt: "2026-11-22T00:00:00Z",
  category: { name: "समाज" },
  author: { name: "सम्पादक" },
}));
const categories = Array.from({ length: 25 }, (_, i) => ({
  id: `category-${i}`,
  name: `श्रेणी ${i}`,
  slug: `category-${i}`,
  _count: { articles: 12 },
}));
(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem("sutradhaar_admin_token", "fixture-only"),
    );
    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace(
        "/api/v1",
        "",
      );
      let body = [];
      if (path === "/auth/me")
        body = {
          id: "admin",
          name: "Paban Kandel",
          email: "test@example.com",
          role: "ADMIN",
        };
      else if (path === "/articles") body = articles;
      else if (path === "/articles/workspace/page") {
        const page = Number(url.searchParams.get("page"));
        const limit = Number(url.searchParams.get("limit"));
        const status = url.searchParams.get("status");
        const query = url.searchParams.get("q");
        const filtered = articles.filter((item) => (!status || item.status === status) && (!query || item.title.includes(query)));
        body = {
          data: filtered.slice((page - 1) * limit, page * limit),
          meta: { page, limit, total: filtered.length },
          totals: { all: articles.length, draft: 13, review: 0, published: 12 },
        };
      }
      else if (path === "/categories") body = categories;
      else if (path === "/tags") {
        if (route.request().method() === "POST")
          return route.fulfill({
            status: 400,
            json: { message: "Test validation error" },
          });
        body = categories.map((x) => ({
          id: x.id,
          name: x.name,
          slug: x.slug,
        }));
      } else if (path === "/media")
        body = categories.map((x) => ({
          id: x.id,
          title: x.name,
          key: x.slug,
          type: "IMAGE",
          deliveryUrl: base + "/logo.png",
          size: 1024,
          createdAt: "2026-11-22T00:00:00Z",
        }));
      else if (path === "/headline/admin")
        body = categories.map((x, i) => ({
          id: x.id,
          title: "मुख्य शीर्षक: नागरिक समाज र स्थानीय समाचार " + i,
          summary: "समाचारको संक्षिप्त विवरण",
          active: true,
          isBreaking: false,
          order: i,
        }));
      else if (path === "/galleries/admin/all")
        body = categories.map((x) => ({
          id: x.id,
          title: x.name,
          slug: x.slug,
          published: true,
          items: [],
        }));
      else if (path === "/ads")
        body = categories.map((x) => ({
          id: x.id,
          name: x.name,
          placement: "HEADER",
          status: "ACTIVE",
        }));
      else if (path === "/users")
        body = categories.map((x) => ({
          id: x.id,
          name: "सम्पादकीय प्रयोगकर्ता " + x.name,
          email: "newsroom@example.com",
          role: "EDITOR",
          status: "ACTIVE",
        }));
      else if (path === "/comments")
        body = categories.map((x) => ({
          id: x.id,
          body: "समाचारबारे पाठकको विस्तृत प्रतिक्रिया र सुझाव।",
          status: "PENDING",
          createdAt: "2026-11-22T00:00:00Z",
          user: { name: "पाठक" },
          article: { id: x.id, title: "स्थानीय समाचार र विकासबारे समाचार" },
        }));
      else if (path === "/homepage/admin")
        body = categories
          .slice(0, 4)
          .map((x, i) => ({
            id: x.id,
            name: x.name,
            slug: x.slug,
            type: "CUSTOM",
            order: i,
            active: true,
            items: [],
          }));
      await route.fulfill({ json: body });
    });
    await page.goto(base + "/articles");
    await page.locator(".article-list article").first().waitFor();
    assert.equal(await page.locator(".article-list article").count(), 10);
    await page.locator(".list-pagination button").last().click();
    await page.locator(".article-title-cell a").first().filter({ hasText: /11/ }).waitFor();
    assert.match(
      await page.locator(".article-title-cell a").first().innerText(),
      /11/,
    );
    await page.locator(".article-manager-tools input").fill("समाचार 25:");
    await page.locator(".article-title-cell a").filter({ hasText: /समाचार 25:/ }).waitFor();
    assert.equal(await page.locator(".article-list article").count(), 1);
    await page.locator(".article-manager-tools input").fill("");
    await page.locator(".article-overview button").nth(1).click();
    assert.equal(
      await page.locator(".article-overview b").first().innerText(),
      "25",
    );
    await page
      .locator('.article-actions button[title="समीक्षामा पठाउनुहोस्"]')
      .first()
      .click();
    await page.locator(".toast-success").waitFor();
    assert.equal(await page.locator(".save-message").count(), 0);
    await page.goto(base + "/articles/new");
    await page.locator(".newsroom-editor").waitFor();
    assert.equal(await page.locator(".sidebar nav a.active").count(), 1);
    assert.equal(
      await page.locator(".sidebar nav a.active").getAttribute("href"),
      "/articles/new",
    );
    assert.equal(await page.locator(".account-summary button").count(), 0);
    assert.equal(await page.locator(".logout-button").count(), 1);
    await page.locator(".admin-logo img").evaluate((img) => {
      if (!img.complete || !img.naturalWidth) throw Error("Logo did not load");
    });
    await page.screenshot({
      path: "/private/tmp/newsroom-editor-desktop.png",
      fullPage: true,
    });
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of [
        "/articles",
        "/articles/new",
        "/categories",
        "/tags",
        "/headlines",
        "/galleries",
        "/ads",
        "/users",
        "/comments",
        "/media",
        "/homepage",
      ]) {
        await page.goto(base + route);
        await page.locator(".admin-content").waitFor();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        if (overflow)
          console.log(
            await page.evaluate(() =>
              [...document.querySelectorAll(".admin-main *")]
                .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
                .slice(0, 10)
                .map((e) => ({
                  tag: e.tagName,
                  class: e.className,
                  width: e.getBoundingClientRect().width,
                  right: e.getBoundingClientRect().right,
                })),
            ),
          );
        assert.equal(
          overflow,
          false,
          `Horizontal overflow: ${route} at ${width}`,
        );
      }
    }
    await page.goto(base + "/tags");
    await page.getByRole("button", { name: "नयाँ ट्याग" }).click();
    await page.getByLabel("ट्याग नाम", { exact: true }).fill("Test tag");
    await page
      .getByRole("button", { name: "सुरक्षित गर्नुहोस्", exact: true })
      .click();
    await page.locator(".toast-error").waitFor();
    assert.equal(await page.getByRole("dialog").count(), 1);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 0);
    await page.screenshot({
      path: "/private/tmp/newsroom-tags-mobile.png",
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: pagination, filter reset, stable totals, single active route, separate logout, success/error toasts, dialog Escape, and 44 responsive route checks.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
