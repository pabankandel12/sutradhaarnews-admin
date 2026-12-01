/* Fixture-only browser regression: no real uploads, account writes or newsroom content changes. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.ADMIN_TEST_URL || "http://localhost:3101";
(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem("sutradhaar_admin_token", "fixture"),
    );
    let stored,
      uploadIndex = 0,
      pendingUpload;
    const media = ["one", "two", "three"].map((id) => ({
      id,
      type: "IMAGE",
      key: id,
      title: `Image ${id}`,
      url: `https://media.example/${id}.png`,
      deliveryUrl: `https://media.example/${id}.png`,
    }));
    await page.route("https://media.example/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="#11233b"/></svg>',
      }),
    );
    await page.route("https://upload.example/**", async (route) => {
      if (route.request().url().endsWith("0"))
        await new Promise((resolve) => {
          pendingUpload = resolve;
        });
      return route.fulfill({
        status: route.request().url().endsWith("1") ? 401 : 200,
        json: {},
      });
    });
    await page.route("**/api/v1/**", async (route) => {
      const path = new URL(route.request().url()).pathname.replace(
          "/api/v1",
          "",
        ),
        method = route.request().method();
      let body = [];
      if (path === "/auth/me")
        body = { role: "ADMIN", email: "fixture@example.com", name: "Editor" };
      else if (path === "/categories") body = [{ id: "c", name: "समाचार" }];
      else if (path === "/media") body = media;
      else if (path === "/media/upload-url") {
        const index = uploadIndex++;
        body = {
          key: `upload-${index}`,
          type: "IMAGE",
          uploadUrl: `https://upload.example/${index}`,
          uploadParams: {},
        };
      } else if (path === "/media/complete") {
        const key = route.request().postDataJSON().key;
        body = {
          id: key,
          key,
          type: "IMAGE",
          url: `https://media.example/${key}.png`,
        };
      } else if (path === "/articles" && method === "POST") {
        stored = {
          ...route.request().postDataJSON(),
          id: "saved",
          status: "DRAFT",
          tags: [],
        };
        body = stored;
      } else if (path === "/articles/saved") body = stored;
      await route.fulfill({ json: body });
    });
    await page.goto(base + "/articles/new");
    await page.locator(".editor-heading-card input").fill("धेरै तस्बिरको समाचार");
    await page.locator(".rich-editor").fill("मूल समाचार पाठ");
    const panel = page.getByRole("region", { name: "समाचारका तस्बिरहरू" });
    await panel
      .getByRole("button", { name: "लेखका लागि तस्बिर छान्नुहोस्" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("button", { name: "Image one", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "Image two", exact: true })
      .click();
    await dialog
      .getByRole("button", { name: "लेखमा थप्नुहोस्", exact: true })
      .click();
    assert.equal(await panel.locator("li").count(), 2);
    await panel.getByLabel("वैकल्पिक पाठ (Alt text)").first().fill('दृश्य "एक"');
    await panel
      .getByLabel("क्याप्सन / तस्बिर श्रेय")
      .first()
      .fill("श्रेय <script>alert(1)</script>");
    await panel.getByRole("button", { name: "तस्बिर 2 माथि सार्नुहोस्" }).click();
    assert.match(
      await panel.locator("li img").first().getAttribute("src"),
      /two/,
    );
    await panel.getByRole("button", { name: "तस्बिर 1 लेखबाट हटाउनुहोस्" }).click();
    assert.equal(await panel.locator("li").count(), 1);
    await panel
      .getByRole("button", { name: "लेखका लागि तस्बिर छान्नुहोस्" })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Image one", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "लेखमा थप्नुहोस्", exact: true })
      .click();
    assert.equal(
      await panel.locator("li").count(),
      1,
      "Selecting the same URL again must not duplicate an image",
    );
    const files = [0, 1, 2].map((index) => ({
      name: `test-${index}.png`,
      mimeType: "image/png",
      buffer: Buffer.from("fixture"),
    }));
    await panel.locator("input[type=file]").setInputFiles(files);
    await page.waitForFunction(
      () =>
        document.querySelector(".publish-box button[type=submit]")?.disabled,
    );
    await page.waitForTimeout(100);
    assert.ok(pendingUpload);
    pendingUpload();
    await page.locator(".toast-error").waitFor();
    await page.waitForFunction(
      () =>
        !document.querySelector(".publish-box button[type=submit]")?.disabled,
    );
    assert.equal(
      await panel.locator("li").count(),
      3,
      "Failed middle upload must not discard other images",
    );
    await page.getByRole("button", { name: "पूर्वावलोकन", exact: true }).click();
    assert.equal(await page.locator(".editor-preview img").count(), 3);
    await page.locator(".publish-box button[type=submit]").click();
    await page.waitForURL("**/articles");
    assert.equal((stored.content.html.match(/<img /g) || []).length, 3);
    assert.match(stored.content.html, /&lt;script&gt;/);
    assert.match(stored.content.text, /मूल समाचार पाठ/);
    assert.equal(
      stored.featuredImageId,
      undefined,
      "Inline images must not replace featured image",
    );
    await page.goto(base + "/articles/saved");
    await panel.locator("li").nth(2).waitFor();
    await panel.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: "/private/tmp/article-multiple-images-desktop.png",
    });
    assert.match(
      await panel.getByLabel("क्याप्सन / तस्बिर श्रेय").first().inputValue(),
      /श्रेय/,
    );
    await page.setViewportSize({ width: 390, height: 900 });
    await page.waitForTimeout(300);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
    await panel.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: "/private/tmp/article-multiple-images-mobile.png",
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: multiple library selection, caption/alt escaping, reorder/remove, 3-file upload with partial failure, saving blocked during upload, preview/save/reopen persistence and mobile layout.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
