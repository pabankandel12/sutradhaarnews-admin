// Fixture only: does not create or publish any real galleries.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.ADMIN_TEST_URL || "http://localhost:3001";

(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.PLAYWRIGHT_CHANNEL,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 850 },
    });
    await page.addInitScript(() =>
      localStorage.setItem("sutradhaar_admin_token", "fixture"),
    );
    const media = ["first", "second"].map((id) => ({
      id,
      type: "IMAGE",
      key: id,
      title: id,
      url: base + "/logo.png",
    }));
    let gallery = {
      id: "draft",
      slug: "फोटो-कथा",
      title: "समुदायको फोटो कथा",
      description: "पुरानो विवरण",
      published: false,
      items: [{ id: "one", media: media[0] }],
    };
    let unavailable = true,
      saved;
    await page.route("**/api/v1/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/auth/me"))
        return route.fulfill({
          json: { role: "EDITOR", email: "editor@example.com" },
        });
      if (path.endsWith("/media")) return route.fulfill({ json: media });
      if (path.endsWith("/galleries/admin/all")) {
        if (unavailable) return route.fulfill({ status: 503, json: {} });
        return route.fulfill({ json: [gallery] });
      }
      if (
        path.endsWith("/galleries/draft") &&
        route.request().method() === "PATCH"
      ) {
        saved = route.request().postDataJSON();
        gallery = {
          ...gallery,
          ...saved,
          publishedAt: new Date().toISOString(),
          items: saved.mediaIds.map((id) => ({
            id,
            media: media.find((item) => item.id === id),
          })),
        };
        return route.fulfill({ json: gallery });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto(base + "/galleries");
    await page.getByText("ग्यालरी लोड हुन सकेन।").waitFor();
    unavailable = false;
    await page.getByRole("button", { name: "पुनः प्रयास गर्नुहोस्" }).click();
    await page.getByRole("heading", { name: gallery.title }).waitFor();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("main li img")].some(
        (image) => image.complete && image.naturalWidth > 0,
      ),
    );
    await page.getByRole("button", { name: "सम्पादन" }).click();
    assert.equal(await page.getByLabel("विवरण").inputValue(), "पुरानो विवरण");
    await page
      .getByRole("button", { name: "ग्यालरीका तस्बिर छान्नुहोस्" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "second", exact: true }).click();
    await dialog.getByRole("button", { name: "ग्यालरीमा थप्नुहोस्" }).click();
    await page
      .getByRole("button", { name: "तस्बिर 2 माथि सार्नुहोस्" })
      .click();
    await page.getByLabel("तस्बिर श्रेय").fill("फोटो डेस्क");
    await page.getByLabel("अवस्था").selectOption("published");
    await page
      .getByRole("button", { name: "ग्यालरी सुरक्षित गर्नुहोस्" })
      .click();
    await page.getByText("2 तस्बिर · प्रकाशित", { exact: true }).waitFor();
    assert.deepEqual(saved.mediaIds, ["second", "first"]);
    assert.equal(saved.photographer, "फोटो डेस्क");
    assert.equal(saved.published, true);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    console.log(
      "Gallery workspace passed: retry, edit, thumbnails, order, publication, and mobile layout.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
