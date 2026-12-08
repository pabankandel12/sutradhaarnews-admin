# Sutradhaar Newsroom Admin

Standalone Next.js admin panel for the Sutradhaar NestJS API.

## Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3001`. The API must run at `http://localhost:4000/api/v1`.

## Homepage layout builder

Open **गृहपृष्ठ व्यवस्थापन**. Select **पूर्वनिर्धारित खण्डहरू थप्नुहोस्** once to bring the automatic sections into the editable list. Move, hide, or edit them without deleting stories. Create additional sections with **नयाँ खण्ड**, pick a layout, then choose and order published stories. The first pick is the large story in **१ ठूलो + ३ साना**. Automatic section types fill themselves if you leave the selection blank. The old hero is not shown unless explicitly saved with a new layout.

Deploy the API before the admin and public web. Layouts use the existing homepage section settings field; no schema migration is required. Set `NEXT_PUBLIC_SITE_URL` if the website preview link should open a local or staging URL.

## Entry popup ads

Open **विज्ञापन → नयाँ विज्ञापन**. Select **प्रवेश पपअप**, upload a JPG, PNG, WebP, or GIF from your computer (up to 15 MB), and confirm the preview. Add an optional destination link and schedule in Nepal time. Save as a draft to keep it private, or select **सक्रिय** to display it during the selected window. To stop it, use **रोक्नुहोस्** in the campaign list.

Only one popup is selected at a time, with the most recently updated eligible campaign taking precedence. Readers can dismiss it immediately, and it appears once per browser tab session. The API uses the existing Cloudinary configuration and advertisement table. Deploy the API before the web and admin updates; no schema migration is needed.

## Multiple images in a news article

On New/Edit Article, use **समाचारका तस्बिरहरू** below the rich-text editor:

- Select several images from the media library, then click **लेखमा थप्नुहोस्**. Selection order becomes article order. Already-inserted image URLs are not duplicated.
- Alternatively choose multiple JPG/PNG/WebP/GIF files in one upload (15 MB per image). Uploads are sequential; failures show a toast and do not discard other successful files. Saving is disabled until active uploads finish.
- Edit each image's alt text and caption/credit, reorder images, or remove one from the article. Removal does not delete the underlying Cloudinary file.
- New images append to the article. Reordering swaps image blocks without moving intervening text. The featured/cover image remains independently selectable in the sidebar.
- Preview, then save or submit the article. Images, alt text, order and captions are stored in the existing rich-text HTML and survive reopening/public API sanitization. No schema migration is needed.

Regression coverage: `tests/article-images.cjs` uses Playwright and mocked API/storage responses; it does not upload real assets or write newsroom data.

Seeded development account: `admin@sutradhaarnews.com`. The local seed password is `ChangeMe123!`; change it before any shared or production deployment.
