// Tests the CMS flow without changing existing homepage records.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.ADMIN_TEST_URL || "http://localhost:3001";

(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 900 },
    });
    await page.addInitScript(() =>
      localStorage.setItem("sutradhaar_admin_token", "fixture"),
    );
    const published = ["पहिलो समाचार", "दोस्रो समाचार"].map((title, i) => ({
      id: "a" + i,
      title,
      status: "PUBLISHED",
    }));
    let sections = [],
      created,
      order;
    await page.route("**/api/v1/**", async (route) => {
      const path = new URL(route.request().url()).pathname.split("/api/v1")[1];
      const method = route.request().method();
      const reply = (json) => route.fulfill({ json });
      if (path === "/auth/me")
        return reply({
          role: "EDITOR",
          name: "सम्पादक",
          email: "editor@example.com",
        });
      if (path === "/articles/workspace/page")
        return reply({ data: published });
      if (path === "/homepage/admin") return reply(sections);
      if (path === "/homepage/sections/defaults") {
        sections = ["LATEST", "OPINION", "TRENDING", "CATEGORY", "VIDEO"].map(
          (type, i) => ({
            id: type,
            slug: "default-" + type.toLowerCase(),
            type,
            active: true,
            name: [
              "मुख्य समाचार",
              "विचार र विश्लेषण",
              "चर्चामा",
              "विषयगत समाचार",
              "भिडियो",
            ][i],
            items: [],
          }),
        );
        return reply({ updated: true });
      }
      if (path === "/homepage/sections" && method === "POST") {
        created = route.request().postDataJSON();
        sections.push({
          ...created,
          id: "new",
          active: true,
          settings: { layout: created.layout },
          items: created.articleIds.map((id) => ({
            article: published.find((a) => a.id === id),
          })),
        });
        return reply({ id: "new" });
      }
      if (path === "/homepage/sections/order") {
        order = route.request().postDataJSON().sectionIds;
        sections = order.map((id) =>
          sections.find((section) => section.id === id),
        );
        return reply({ updated: true });
      }
      if (path === "/homepage/sections/new" && method === "PATCH") {
        sections = sections.map((section) =>
          section.id === "new"
            ? { ...section, ...route.request().postDataJSON() }
            : section,
        );
        return reply({ updated: true });
      }
      return reply([]);
    });
    await page.goto(base + "/homepage");
    await page
      .getByRole("button", { name: "पूर्वनिर्धारित खण्डहरू थप्नुहोस्" })
      .click();
    await page
      .getByRole("heading", { name: "मुख्य समाचार", exact: true })
      .waitFor();
    await page.getByRole("button", { name: /नयाँ खण्ड/ }).click();
    await page.getByLabel("खण्ड शीर्षक").fill("विशेष समाचार");
    await page.getByRole("radio", { name: /संक्षिप्त सूची/ }).check();
    await page
      .getByRole("checkbox", { name: "पहिलो समाचार", exact: true })
      .check();
    await page
      .getByRole("checkbox", { name: "दोस्रो समाचार", exact: true })
      .check();
    await page.getByRole("button", { name: "दोस्रो समाचार माथि" }).click();
    await page.getByRole("button", { name: "खण्ड सुरक्षित गर्नुहोस्" }).click();
    const section = page
      .getByRole("listitem")
      .filter({
        has: page.getByRole("heading", { name: "विशेष समाचार", exact: true }),
      });
    await section.waitFor();
    assert.equal(created.layout, "LIST");
    assert.deepEqual(created.articleIds, ["a1", "a0"]);
    await Promise.all([
      page.waitForResponse((response) =>
        response.url().endsWith("/homepage/admin"),
      ),
      section
        .getByRole("button", { name: "विशेष समाचार माथि सार्नुहोस्" })
        .click(),
    ]);
    assert.equal(order.at(-2), "new");
    await section.getByRole("button", { name: "लुकाउनुहोस्" }).click();
    await section.getByRole("button", { name: "देखाउनुहोस्" }).waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
    console.log(
      "PASS: install defaults, add a layout, rank articles, move section, and hide it.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
