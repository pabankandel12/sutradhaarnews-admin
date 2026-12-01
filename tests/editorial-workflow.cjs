/* Browser regression with mocked API responses. No production writes. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.ADMIN_TEST_URL || "http://localhost:3101";
const version = "2026-12-01T04:00:00.000Z";
const nextVersion = "2026-12-01T04:01:00.000Z";
const article = {
  id: "story",
  title: "तस्बिरसहितको समाचार",
  slug: "story",
  categoryId: "c",
  status: "IN_REVIEW",
  updatedAt: version,
  tags: [],
  allowComments: true,
  category: { name: "समाचार" },
  author: { name: "सम्पादक" },
  type: "ARTICLE",
  content: {
    html: '<p>समाचारको पाठ</p><figure><img src="/logo.png" alt="पहिलो तस्बिर"><figcaption>पहिलो तस्बिरको श्रेय</figcaption></figure><script>window.unsafe = true</script>',
  },
};

(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      if (!localStorage.getItem("sutradhaar_admin_token"))
        localStorage.setItem("sutradhaar_admin_token", "fixture");
    });
    let outage = true,
      previewFail = true,
      createCount = 0,
      transitionCount = 0;
    let releasePreview,
      scheduled = false;
    const mutations = [];
    await page.route("**/api/v1/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace("/api/v1", "");
      const method = request.method();
      const body = request.postDataJSON();
      if (method === "POST" || method === "PATCH")
        mutations.push({ path, body });
      const reply = (json, status = 200) => route.fulfill({ json, status });
      if (path === "/auth/me")
        return outage
          ? reply({ message: "Unavailable" }, 503)
          : reply({
              role: "ADMIN",
              name: "Editor",
              email: "editor@example.com",
            });
      if (path === "/categories") return reply([{ id: "c", name: "समाचार" }]);
      if (path === "/articles/story") {
        if (previewFail) {
          await new Promise((resolve) => {
            releasePreview = resolve;
          });
          return reply({ message: "Detail unavailable" }, 503);
        }
        return reply(article);
      }
      if (path === "/articles/story/publish")
        return reply({ message: "Article version changed" }, 409);
      if (path === "/articles" && method === "POST") {
        createCount++;
        return reply({ id: "new", status: "DRAFT", updatedAt: version });
      }
      if (path === "/articles/new" && method === "PATCH")
        return reply({ id: "new", status: "DRAFT", updatedAt: nextVersion });
      if (path === "/articles/new/transition") {
        transitionCount++;
        return transitionCount === 1
          ? reply({ message: "Temporary error" }, 503)
          : reply({ id: "new", status: "IN_REVIEW", updatedAt: nextVersion });
      }
      if (path === "/articles/approved" && method === "PATCH")
        return reply({
          id: "approved",
          status: "APPROVED",
          updatedAt: nextVersion,
        });
      if (path === "/articles/approved")
        return reply({ ...article, id: "approved", status: "APPROVED" });
      if (path === "/articles/approved/transition") {
        scheduled = true;
        return reply({
          id: "approved",
          status: "SCHEDULED",
          updatedAt: nextVersion,
        });
      }
      if (path === "/articles/returned")
        return reply({
          ...article,
          id: "returned",
          status: "CHANGES_REQUESTED",
          rejectionNote: "फोटोको श्रेय स्पष्ट लेख्नुहोस्।",
        });
      if (path === "/articles") return reply([article]);
      return reply([]);
    });
    await page.goto(base + "/review");
    await page.getByRole("heading", { name: "न्युजरुम जडान हुन सकेन" }).waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("sutradhaar_admin_token")),
      "fixture",
    );
    outage = false;
    await page
      .getByRole("button", { name: "पुनः प्रयास गर्नुहोस्", exact: true })
      .click();
    await page.locator(".review-queue-item").first().click();
    const publish = page.getByRole("button", {
      name: "स्वीकृत र प्रकाशित",
      exact: true,
    });
    assert.equal(await publish.isDisabled(), true);
    await page.getByText("समाचारको विवरण लोड हुँदैछ…", { exact: true }).waitFor();
    while (!releasePreview)
      await new Promise((resolve) => setTimeout(resolve, 20));
    releasePreview();
    await page
      .getByRole("button", { name: "पूर्वावलोकन पुनः लोड गर्नुहोस्" })
      .waitFor();
    assert.equal(await publish.isDisabled(), true);
    previewFail = false;
    await page
      .getByRole("button", { name: "पूर्वावलोकन पुनः लोड गर्नुहोस्" })
      .click();
    await page.getByText("पहिलो तस्बिरको श्रेय", { exact: true }).waitFor();
    assert.equal(await page.locator(".review-rich-copy img").count(), 1);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
    const screenshot = process.env.REVIEW_SCREENSHOT_PATH;
    if (screenshot) {
      await page.locator(".review-preview").screenshot({ path: screenshot });
    }
    assert.equal(await page.evaluate(() => window.unsafe), undefined);
    await publish.click();
    assert.equal(mutations.length, 0);
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "प्रकाशित गर्नुहोस्", exact: true })
      .click();
    await page
      .getByRole("button", { name: "पूर्वावलोकन पुनः लोड गर्नुहोस्" })
      .waitFor();
    assert.equal(mutations[0].body.expectedUpdatedAt, version);
    assert.equal(await publish.isDisabled(), true);
    await page.goto(base + "/articles/new");
    await page.locator(".editor-heading-card input").fill("नयाँ समाचार");
    await page.locator(".rich-editor").fill("नयाँ समाचारको पाठ");
    const submit = page.getByRole("button", { name: "समीक्षाका लागि पठाउनुहोस्" });
    await submit.click();
    await page
      .getByText(
        "मस्यौदा सुरक्षित छ, तर समीक्षामा पठाउन सकिएन। पुनः प्रयास गर्नुहोस्।",
        { exact: true },
      )
      .waitFor();
    await submit.click();
    await page.waitForURL("**/articles");
    assert.equal(
      createCount,
      1,
      "Retry must update the draft instead of creating a second one",
    );
    assert.equal(
      mutations.find((item) => item.path === "/articles/new").body
        .expectedUpdatedAt,
      version,
    );
    await page.goto(base + "/articles/returned");
    await page.getByText("फोटोको श्रेय स्पष्ट लेख्नुहोस्।", { exact: false }).waitFor();
    await page.goto(base + "/articles/approved");
    const future = new Date(Date.now() + 48 * 60 * 60 * 1000);
    await page.locator(".editor-heading-card input").fill("अद्यावधिक शीर्षक");
    await page
      .locator('input[type="datetime-local"]')
      .fill(future.toISOString().slice(0, 16));
    await page
      .getByRole("button", { name: "समाचार सुरक्षित गरी तालिका बनाउनुहोस्" })
      .click();
    await page
      .getByText("समाचार प्रकाशनका लागि तालिका बनाइयो।", { exact: true })
      .waitFor();
    assert.ok(scheduled);
    const [edit, schedule] = mutations.slice(-2);
    assert.equal(edit.body.title, "अद्यावधिक शीर्षक");
    assert.equal(edit.body.expectedUpdatedAt, version);
    assert.equal(schedule.body.expectedUpdatedAt, nextVersion);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: interrupted-session recovery, review image/caption preview, disabled stale decisions, confirmation, retry without duplicate draft, reporter feedback, save-before-schedule.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
