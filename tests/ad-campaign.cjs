// Browser regression with mocked API and Cloudinary; no production writes.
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
      localStorage.setItem("sutradhaar_admin_token", "ad-manager-fixture"),
    );
    let saved;
    await page.route("https://upload.example/**", (route) =>
      route.fulfill({ json: {} }),
    );
    await page.route("**/api/v1/**", (route) => {
      const path = new URL(route.request().url()).pathname.split("/api/v1")[1];
      const method = route.request().method();
      let value;
      if (path === "/auth/me")
        value = { role: "AD_MANAGER", email: "ads@example.com" };
      else if (path === "/media/upload-url")
        value = {
          key: "campaign.png",
          ticket: "fixture-upload-ticket",
          type: "IMAGE",
          uploadUrl: "https://upload.example/asset",
          uploadParams: {},
        };
      else if (path === "/media/complete") {
        assert.equal(route.request().postDataJSON().ticket, "fixture-upload-ticket");
        value = {
          id: "creative",
          type: "IMAGE",
          key: "campaign.png",
          url: base + "/logo.png",
        };
      } else if (path === "/ads" && method === "POST") {
        saved = { ...route.request().postDataJSON(), id: "a" };
        value = saved;
      } else if (path === "/ads/a" && method === "PATCH") {
        saved = { ...saved, ...route.request().postDataJSON() };
        value = saved;
      } else if (path === "/ads/a") value = saved;
      else if (path === "/ads") value = saved ? [saved] : [];
      else return route.fulfill({ status: 404, json: {} });
      return route.fulfill({ json: value });
    });
    await page.goto(base + "/ads");
    await page.getByRole("link", { name: "+ नयाँ विज्ञापन" }).click();
    await page.getByLabel("अभियानको नाम").fill("सुरुवातको विज्ञापन");
    await page
      .getByLabel("क्लिक गर्ने लिङ्क")
      .fill("https://example.com/offer");
    await page.getByLabel("सुरु हुने समय").fill("2031-12-12T10:30");
    await page.getByLabel("समाप्त हुने समय").fill("2031-12-13T10:30");
    await page
      .locator('input[type="file"]')
      .setInputFiles({
        name: "banner.png",
        mimeType: "image/png",
        buffer: Buffer.from("mock"),
      });
    await page.waitForFunction(() =>
      [...document.images].some(
        (image) => image.alt === "सुरुवातको विज्ञापन" && image.naturalWidth > 0,
      ),
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page
      .getByRole("button", { name: "मस्यौदा सुरक्षित गर्नुहोस्" })
      .click();
    await page.getByRole("heading", { name: "सुरुवातको विज्ञापन" }).waitFor();
    assert.deepEqual(
      [saved.placement, saved.status, saved.startsAt],
      ["ENTRY_POPUP", "DRAFT", "2031-12-12T04:45:00.000Z"],
    );
    await page.getByRole("link", { name: "सम्पादन" }).click();
    assert.equal(
      await page.getByLabel("सुरु हुने समय").inputValue(),
      "2031-12-12T10:30",
    );
    await page.getByLabel("प्रकाशन अवस्था").selectOption("ACTIVE");
    await page
      .getByRole("button", { name: "अभियान सुरक्षित गर्नुहोस्" })
      .click();
    await page.getByRole("button", { name: "रोक्नुहोस्" }).click();
    await page.getByText(/प्रवेश पपअप.*रोकिएको/).waitFor();
    assert.equal(saved.status, "PAUSED");
    assert.equal(saved.imageUrl, base + "/logo.png");
    console.log(
      "Ad campaign passed: file upload fixture, preview, mobile layout, Nepal scheduling, edit and pause.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
