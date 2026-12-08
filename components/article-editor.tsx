"use client";
import { toast } from "@/lib/toast";

import { ClipboardEvent, FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBold,
  faCalendarDays,
  faImage,
  faItalic,
  faLink,
  faListOl,
  faListUl,
  faQuoteLeft,
  faRotateLeft,
  faUnderline,
} from "@fortawesome/free-solid-svg-icons";
import { api } from "@/lib/api";
import { MediaUpload } from "@/components/media-upload";
import { MediaPicker, type LibraryMedia } from "@/components/media-picker";
import type { UploadedMedia } from "@/lib/upload";
import { ArticleImages } from "./article-images";
import {
  appendArticleImages,
  imageDocument,
  readArticleImages,
} from "@/lib/article-images";
import { Status } from "./status";
import { AdminDialog } from "./admin-dialog";
import { isSafeUrl, safeRichHtml } from "@/lib/rich-html";

type Category = { id: string; name: string };
type Tag = { id: string; name: string };
type Content = { text?: string; html?: string };
type Article = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content: Content;
  type: string;
  categoryId: string;
  featuredImageId?: string;
  status: string;
  updatedAt?: string;
  rejectionNote?: string | null;
  scheduledAt?: string | null;
  featuredImage?: { id: string; deliveryUrl?: string; url?: string } | null;
  videoUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  canonicalUrl?: string;
  breaking: boolean;
  featured: boolean;
  allowComments: boolean;
  tags: Tag[];
};
type Revision = {
  id: string;
  title: string;
  note?: string | null;
  createdAt: string;
};

const makeSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
const wordCount = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

export function ArticleEditor({ articleId }: { articleId?: string }) {
  const router = useRouter();
  const editor = useRef<HTMLDivElement>(null);
  const [categories, setCategories] = useState<Category[]>([]),
    [tags, setTags] = useState<Tag[]>([]);
  const [newTag, setNewTag] = useState("");
  const [tagSearch, setTagSearch] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const linkSelection = useRef<Range | null>(null);
  const [creatingTag, setCreatingTag] = useState(false);
  const tagLock = useRef(false);
  const [title, setTitle] = useState(""),
    [slug, setSlug] = useState(""),
    [excerpt, setExcerpt] = useState(""),
    [html, setHtml] = useState("<p></p>");
  const [categoryId, setCategoryId] = useState(""),
    [featuredImageId, setFeaturedImageId] = useState(""),
    [tagIds, setTagIds] = useState<string[]>([]);
  const [contentType, setContentType] = useState("ARTICLE"),
    [videoUrl, setVideoUrl] = useState(""),
    [seoTitle, setSeoTitle] = useState(""),
    [seoDescription, setSeoDescription] = useState(""),
    [canonicalUrl, setCanonicalUrl] = useState("");
  const [featured, setFeatured] = useState(false),
    [breaking, setBreaking] = useState(false),
    [allowComments, setAllowComments] = useState(true),
    [status, setStatus] = useState("DRAFT"),
    [preview, setPreview] = useState(false),
    [saving, setSaving] = useState(false),
    [featuredImageUrl, setFeaturedImageUrl] = useState(""),
    [scheduledAt, setScheduledAt] = useState("");
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [uploading, setUploading] = useState(false);
  const [editorReady, setEditorReady] = useState(!articleId);
  const [rejectionNote, setRejectionNote] = useState("");
  const [retryLoad, setRetryLoad] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const saveLock = useRef(false);
  const persisted = useRef<{ id?: string; updatedAt?: string }>({
    id: articleId,
  });
  const activeUploads = useRef(0);
  const createTag = async () => {
    if (tagLock.current) return;
    const name = newTag.trim().normalize("NFC");
    const slug = name.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "");
    if (!slug) { toast.error("ट्यागको मान्य नाम लेख्नुहोस्।"); return; }
    const existing = tags.find((tag) => tag.name.normalize("NFC").toLowerCase() === name.toLowerCase());
    if (existing) {
      setTagIds((ids) => ids.includes(existing.id) ? ids : [...ids, existing.id]);
      setNewTag("");
      toast.success("पहिलेको ट्याग चयन भयो।");
      return;
    }
    tagLock.current = true;
    setCreatingTag(true);
    try {
      const tag = await api<Tag>("/tags", { method: "POST", silent: true, body: JSON.stringify({ name, slug }) });
      setTags((items) => items.some((item) => item.id === tag.id) ? items : [...items, tag]);
      setTagIds((ids) => ids.includes(tag.id) ? ids : [...ids, tag.id]);
      setNewTag("");
      toast.success("नयाँ ट्याग थपियो र चयन भयो।");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ट्याग थप्न सकिएन।");
    } finally {
      tagLock.current = false;
      setCreatingTag(false);
    }
  };
  const trackUploads = (busy: boolean) => {
    activeUploads.current = Math.max(
      0,
      activeUploads.current + (busy ? 1 : -1),
    );
    setUploading(activeUploads.current > 0);
  };

  const addImages = (images: UploadedMedia[]) => {
    setHtml((current) =>
      safeRichHtml(
        appendArticleImages(
          current,
          images
            .filter((image) => image.type === "IMAGE")
            .map((image) => ({
              src: image.deliveryUrl || image.url,
              alt: "",
              caption: "",
            })),
        ),
      ),
    );
  };

  useEffect(() => {
    Promise.all([api<Category[]>("/categories"), api<Tag[]>("/tags")])
      .then(([categoryData, tagData]) => {
        setCategories(categoryData);
        setTags(tagData);
        if (!articleId && categoryData[0]) setCategoryId(categoryData[0].id);
      })
      .catch((error) => toast.error(error.message));
    if (!articleId) return;
    let active = true;
    setEditorReady(false);
    setLoadFailed(false);
    api<Article>(`/articles/${articleId}`)
      .then((article) => {
        if (!active) return;
        persisted.current = { id: article.id, updatedAt: article.updatedAt };
        setRejectionNote(article.rejectionNote || "");
        setTitle(article.title);
        setSlug(article.slug);
        setExcerpt(article.excerpt || "");
        const legacyText = article.content?.text
          ?.split("\n")
          .filter(Boolean)
          .map(
            (item) =>
              `<p>${item.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`,
          )
          .join("");
        setHtml(safeRichHtml(article.content?.html || legacyText || "<p></p>"));
        setCategoryId(article.categoryId);
        setFeaturedImageId(article.featuredImageId || "");
        setFeaturedImageUrl(
          article.featuredImage?.deliveryUrl ||
            article.featuredImage?.url ||
            "",
        );
        setScheduledAt(
          article.scheduledAt
            ? new Date(
                new Date(article.scheduledAt).getTime() -
                  new Date(article.scheduledAt).getTimezoneOffset() * 60000,
              )
                .toISOString()
                .slice(0, 16)
            : "",
        );
        setStatus(article.status);
        setTagIds(article.tags.map((tag) => tag.id));
        setTags((current) => [...new Map([...current, ...article.tags].map((tag) => [tag.id, tag])).values()]);
        setContentType(article.type);
        setVideoUrl(article.videoUrl || "");
        setSeoTitle(article.seoTitle || "");
        setSeoDescription(article.seoDescription || "");
        setCanonicalUrl(article.canonicalUrl || "");
        setFeatured(article.featured);
        setBreaking(article.breaking);
        setAllowComments(article.allowComments);
        setEditorReady(true);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    api<Revision[]>(`/articles/${articleId}/revisions`)
      .then(setRevisions)
      .catch(() => setRevisions([]));
    return () => {
      active = false;
    };
  }, [articleId, retryLoad]);

  useEffect(() => {
    if (editor.current && editor.current.innerHTML !== html)
      editor.current.innerHTML = safeRichHtml(html);
  }, [html, preview]);
  const sync = () => setHtml(safeRichHtml(editor.current?.innerHTML || ""));
  const command = (name: string, value?: string) => {
    editor.current?.focus();
    document.execCommand(name, false, value);
    sync();
  };
  const addLink = () => {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed || !editor.current?.contains(selection.anchorNode)) {
      toast.error("लिङ्क जोड्न पहिले समाचारको पाठ छान्नुहोस्।");
      return;
    }
    linkSelection.current = selection.getRangeAt(0).cloneRange();
    setLinkUrl("");
    setLinkOpen(true);
  };
  const applyLink = () => {
    const url = linkUrl.trim();
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
    } catch { toast.error("मान्य http:// वा https:// लिङ्क राख्नुहोस्।"); return; }
    const range = linkSelection.current;
    if (!range || !editor.current?.contains(range.commonAncestorContainer)) {
      toast.error("छानिएको पाठ उपलब्ध छैन। फेरि चयन गर्नुहोस्।");
      setLinkOpen(false);
      return;
    }
    editor.current.focus();
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    command("createLink", url);
    linkSelection.current = null;
    setLinkOpen(false);
  };
  const insertMedia = (media: UploadedMedia) => {
    const url = media.deliveryUrl || media.url;
    if (!isSafeUrl(url))
      return toast.error("असुरक्षित मिडिया URL प्रयोग गर्न मिल्दैन।");
    editor.current?.focus();
    if (media.type === "IMAGE") addImages([media]);
    else
      command(
        "insertHTML",
        `<p><a href="${url}" target="_blank" rel="noopener noreferrer">भिडियो हेर्नुहोस्</a></p><p></p>`,
      );
  };
  const payload = () => ({
    title,
    slug: slug || makeSlug(title),
    excerpt,
    content: {
      type: "rich-text",
      version: 1,
      html,
      text: imageDocument(html).body.textContent || "",
    },
    type: contentType,
    categoryId,
    tagIds,
    featuredImageId: featuredImageId || undefined,
    videoUrl: videoUrl.trim() || null,
    seoTitle: seoTitle || undefined,
    seoDescription: seoDescription || undefined,
    canonicalUrl: canonicalUrl || undefined,
    featured,
    breaking,
    allowComments,
  });
  const validArticle = () => {
    const hasBody = Boolean(imageDocument(html).body.textContent?.trim());
    const hasPhotos =
      readArticleImages(html).length > 0 || Boolean(featuredImageId);
    if (
      !title.trim() ||
      !categoryId ||
      !slug.trim() ||
      (!hasBody && !(contentType === "PHOTO_STORY" && hasPhotos))
    ) {
      toast.error("शीर्षक, श्रेणी, URL र समाचार सामग्री आवश्यक छन्।");
      return false;
    }
    if (videoUrl.trim()) {
      try {
        const parsed = new URL(videoUrl.trim());
        if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
      } catch { toast.error("मान्य भिडियो URL राख्नुहोस्।"); return false; }
    }
    return true;
  };
  const persist = async () => {
    const { id, updatedAt } = persisted.current;
    const article = await api<Pick<Article, "id" | "updatedAt" | "status">>(
      id ? `/articles/${id}` : "/articles",
      {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify({
          ...payload(),
          ...(id && updatedAt ? { expectedUpdatedAt: updatedAt } : {}),
        }),
      },
    );
    persisted.current = { id: article.id, updatedAt: article.updatedAt };
    setStatus(article.status);
    return article;
  };
  const save = async (event: FormEvent | undefined, sendForReview = false) => {
    event?.preventDefault();
    if (
      saveLock.current ||
      activeUploads.current ||
      !editorReady ||
      !validArticle()
    )
      return;
    saveLock.current = true;
    setSaving(true);
    let saved = false;
    let navigated = false;
    try {
      const article = await persist();
      saved = true;
      if (sendForReview && article.status !== "IN_REVIEW")
        await api(`/articles/${article.id}/transition`, {
          method: "POST",
          body: JSON.stringify({
            status: "IN_REVIEW",
            expectedUpdatedAt: article.updatedAt,
          }),
        });
      toast.success(
        sendForReview ? "समाचार समीक्षाका लागि पठाइयो।" : "समाचार सुरक्षित भयो।",
      );
      router.replace("/articles");
      navigated = true;
    } catch {
      if (saved && sendForReview)
        toast.error(
          "मस्यौदा सुरक्षित छ, तर समीक्षामा पठाउन सकिएन। पुनः प्रयास गर्नुहोस्।",
        );
    } finally {
      if (!navigated) {
        saveLock.current = false;
        setSaving(false);
      }
    }
  };
  const schedule = async () => {
    if (saveLock.current || activeUploads.current || !editorReady) return;
    const date = new Date(scheduledAt);
    if (
      !persisted.current.id ||
      !Number.isFinite(date.getTime()) ||
      date <= new Date()
    )
      return toast.error("प्रकाशनको भविष्य समय छान्नुहोस्। ");
    if (!validArticle()) return;
    saveLock.current = true;
    setSaving(true);
    let saved = false;
    try {
      const article = await persist();
      saved = true;
      const scheduled = await api<Pick<Article, "id" | "status" | "updatedAt">>(
        `/articles/${article.id}/transition`,
        {
          method: "POST",
          body: JSON.stringify({
            status: "SCHEDULED",
            scheduledAt: date.toISOString(),
            expectedUpdatedAt: article.updatedAt,
          }),
        },
      );
      persisted.current = { id: scheduled.id, updatedAt: scheduled.updatedAt };
      setStatus(scheduled.status);
      toast.success("समाचार प्रकाशनका लागि तालिका बनाइयो।");
    } catch {
      if (saved) toast.error("परिवर्तन सुरक्षित छ, तर प्रकाशन तालिका बनाउन सकिएन।");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };
  const selectFeaturedImage = (
    media: Pick<LibraryMedia, "id"> & { deliveryUrl?: string; url?: string },
  ) => {
    setFeaturedImageId(media.id);
    setFeaturedImageUrl(media.deliveryUrl || media.url || "");
  };
  const words = wordCount(html);
  if (!editorReady)
    return (
      <section className="editor-card">
        {loadFailed ? (
          <>
            <p role="alert">समाचार खोल्न सकिएन।</p>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setRetryLoad((value) => value + 1)}
            >
              पुनः प्रयास गर्नुहोस्
            </button>
          </>
        ) : (
          <p role="status">समाचार लोड हुँदैछ…</p>
        )}
      </section>
    );

  const pastePlainText = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    command("insertText", event.clipboardData.getData("text/plain"));
  };
  return (
    <><form
      className="editor-layout newsroom-editor"
      onSubmit={(event) => {
        void save(event);
      }}
    >
      <section>
        <div className="editor-card editor-heading-card">
          <label>
            समाचार शीर्षक
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (!persisted.current.id)
                  setSlug(makeSlug(event.target.value));
              }}
              placeholder="स्पष्ट र पाठकमैत्री शीर्षक लेख्नुहोस्"
              required
            />
          </label>
          <label>
            संक्षिप्त विवरण
            <textarea
              value={excerpt}
              onChange={(event) => setExcerpt(event.target.value)}
              placeholder="समाचारको छोटो सारांश..."
            />
          </label>
        </div>
        <div className="editor-card rich-editor-card">
          <div className="editor-topline">
            <div>
              <h3>समाचार सामग्री</h3>
              <small>{words} शब्द · परिवर्तन सुरक्षित गर्न ‘सुरक्षित’ थिच्नुहोस्</small>
            </div>
            <button
              type="button"
              className="preview-toggle"
              onClick={() => setPreview(!preview)}
            >
              {preview ? "सम्पादनमा फर्कनुहोस्" : "पूर्वावलोकन"}
            </button>
          </div>
          {preview ? (
            <article className="editor-preview">
              <span>
                {categories.find((item) => item.id === categoryId)?.name}
              </span>
              <h1>{title || "शीर्षक"}</h1>
              {excerpt && <p>{excerpt}</p>}
              <div dangerouslySetInnerHTML={{ __html: safeRichHtml(html) }} />
            </article>
          ) : (
            <>
              <div
                className="editor-toolbar"
                role="toolbar"
                aria-label="समाचार सम्पादन उपकरण"
                onMouseDown={(event) => {
                  if ((event.target as HTMLElement).closest("button")) event.preventDefault();
                }}
              >
                <select
                  aria-label="पाठ प्रकार"
                  defaultValue="p"
                  onChange={(event) =>
                    command("formatBlock", event.target.value)
                  }
                >
                  <option value="p">सामान्य पाठ</option>
                  <option value="h2">मुख्य उपशीर्षक</option>
                  <option value="h3">उपशीर्षक</option>
                </select>
                <button
                  type="button"
                  title="बाक्लो"
                  onClick={() => command("bold")}
                >
                  <FontAwesomeIcon icon={faBold} />
                </button>
                <button
                  type="button"
                  title="ढल्केको"
                  onClick={() => command("italic")}
                >
                  <FontAwesomeIcon icon={faItalic} />
                </button>
                <button
                  type="button"
                  title="रेखांकित"
                  onClick={() => command("underline")}
                >
                  <FontAwesomeIcon icon={faUnderline} />
                </button>
                <button type="button" title="लिङ्क" onClick={addLink}>
                  <FontAwesomeIcon icon={faLink} />
                </button>
                <button
                  type="button"
                  title="उद्धरण"
                  onClick={() => command("formatBlock", "blockquote")}
                >
                  <FontAwesomeIcon icon={faQuoteLeft} />
                </button>
                <button
                  type="button"
                  title="सूची"
                  onClick={() => command("insertUnorderedList")}
                >
                  <FontAwesomeIcon icon={faListUl} />
                </button>
                <button
                  type="button"
                  title="क्रमबद्ध सूची"
                  onClick={() => command("insertOrderedList")}
                >
                  <FontAwesomeIcon icon={faListOl} />
                </button>
                <button
                  type="button"
                  title="फेरि गर्नुहोस्"
                  onClick={() => command("undo")}
                >
                  <FontAwesomeIcon icon={faRotateLeft} />
                </button>
              </div>
              <div
                ref={editor}
                className="rich-editor"
                role="textbox"
                aria-label="समाचारको विस्तृत सामग्री"
                aria-multiline="true"
                contentEditable
                suppressContentEditableWarning
                onInput={sync}
                onPaste={pastePlainText}
                onDrop={(event) => event.preventDefault()}
                data-placeholder="समाचारको विस्तृत सामग्री यहाँ लेख्नुहोस्…"
              />
            </>
          )}
        </div>
        <ArticleImages
          html={html}
          onChange={(value) => setHtml(safeRichHtml(value))}
          onAdd={addImages}
          onBusyChange={trackUploads}
        />
        <div className="editor-card seo-card">
          <h3>SEO र प्रकाशन तयारी</h3>
          <label>
            SEO शीर्षक <small>{seoTitle.length}/60</small>
            <input
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
            />
          </label>
          <label>
            SEO विवरण <small>{seoDescription.length}/160</small>
            <textarea
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
            />
          </label>
          <label>
            Canonical URL
            <input
              type="url"
              value={canonicalUrl}
              onChange={(event) => setCanonicalUrl(event.target.value)}
            />
          </label>
        </div>
      </section>
      <aside>
        <div className="editor-card publish-box">
          <h3>सम्पादकीय स्थिति</h3>
          <div>
            <span>हालको स्थिति</span>
            <Status value={status} />
          </div>
          {status === "CHANGES_REQUESTED" && rejectionNote && (
            <p className="dialog-copy">
              <strong>सम्पादकको प्रतिक्रिया:</strong> {rejectionNote}
            </p>
          )}
          <div>
            <span>तयारी</span>
            <b>{title && categoryId && words ? "पूरा" : "अपूर्ण"}</b>
          </div>
          {status === "APPROVED" && (
            <>
              <label className="schedule-field">
                <span>
                  <FontAwesomeIcon icon={faCalendarDays} /> प्रकाशन समय (तपाईंको
                  स्थानीय समय)
                </span>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                />
              </label>
              <button
                className="secondary-btn full"
                disabled={saving || uploading}
                type="button"
                onClick={() => void schedule()}
              >
                समाचार सुरक्षित गरी तालिका बनाउनुहोस्
              </button>
            </>
          )}
          {["DRAFT", "CHANGES_REQUESTED"].includes(status) && (
            <button
              className="primary-btn full"
              disabled={saving || uploading}
              type="button"
              onClick={() => {
                void save(undefined, true);
              }}
            >
              {saving
                ? "सुरक्षित हुँदैछ…"
                : status === "IN_REVIEW"
                  ? "समीक्षामा पठाइएको"
                  : "समीक्षाका लागि पठाउनुहोस्"}
            </button>
          )}
          <button
            className="secondary-btn full"
            disabled={saving || uploading}
            type="submit"
          >
            {uploading
              ? "तस्बिर अपलोड हुँदैछ…"
              : status === "DRAFT"
                ? "मस्यौदा सुरक्षित गर्नुहोस्"
                : "परिवर्तन सुरक्षित गर्नुहोस्"}
          </button>
        </div>
        <div className="editor-card">
          <h3>प्रकार, श्रेणी र ट्याग</h3>
          <label>
            सामग्री प्रकार
            <select
              value={contentType}
              onChange={(event) => setContentType(event.target.value)}
            >
              <option value="ARTICLE">समाचार</option>
              <option value="VIDEO">भिडियो</option>
              <option value="PHOTO_STORY">फोटो कथा</option>
              {contentType === "LIVE_BLOG" && <option value="LIVE_BLOG">लाइभ ब्लग (पुरानो ढाँचा)</option>}
              {contentType === "LIVE_STORY" && <option value="LIVE_STORY">लाइभ स्टोरी (पुरानो ढाँचा)</option>}
              <option value="OPINION">विचार</option>
            </select>
          </label>
          <label>
            श्रेणी
            <select
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              {categories.map((category) => (
                <option value={category.id} key={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="article-tag-picker">
            <legend>यस समाचारका ट्याग</legend>
            <p>यो समाचारसँग सम्बन्धित ट्याग मात्र छान्नुहोस्। अरू समाचारको चयन परिवर्तन हुँदैन।</p>
            <div className="article-tag-selected" aria-live="polite">
              {tagIds.length ? tags.filter((tag) => tagIds.includes(tag.id)).map((tag) => (
                <button key={tag.id} type="button" aria-label={tag.name + " ट्याग हटाउनुहोस्"}
                  onClick={() => setTagIds((ids) => ids.filter((id) => id !== tag.id))}>
                  {tag.name} <span aria-hidden="true">×</span>
                </button>
              )) : <span>अहिलेसम्म कुनै ट्याग छानिएको छैन।</span>}
            </div>
            <label>ट्याग खोज्नुहोस्
              <input type="search" value={tagSearch} onChange={(event) => setTagSearch(event.target.value)} placeholder="ट्यागको नाम लेख्नुहोस्" />
            </label>
            <div className="article-tag-options">
              {tags.filter((tag) => tag.name.normalize("NFC").toLowerCase().includes(tagSearch.trim().normalize("NFC").toLowerCase())).map((tag) => (
                <label key={tag.id}>
                  <input type="checkbox" checked={tagIds.includes(tag.id)} onChange={(event) =>
                    setTagIds((ids) => event.target.checked ? [...new Set([...ids, tag.id])] : ids.filter((id) => id !== tag.id))} />
                  <span>{tag.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            नयाँ ट्याग
            <input maxLength={100} value={newTag} onChange={(event) => setNewTag(event.target.value)}
              placeholder="जस्तै: स्थानीय विकास" onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void createTag(); } }} />
          </label>
          <button type="button" className="secondary-btn" disabled={creatingTag || !newTag.trim()} onClick={() => void createTag()}>
            {creatingTag ? "थपिँदैछ…" : "नयाँ ट्याग थप्नुहोस्"}
          </button>
        </div>
        <div className="editor-card">
          <h3>तस्बिर र भिडियो</h3>
          {featuredImageUrl && (
            <img
              className="featured-image-preview"
              src={featuredImageUrl}
              alt="चयन गरिएको मुख्य तस्बिर"
            />
          )}
          <MediaPicker
            selectedId={featuredImageId}
            onSelect={selectFeaturedImage}
          />
          <MediaUpload
            accept="image/jpeg,image/png,image/webp,image/gif"
            compact
            onBusyChange={trackUploads}
            onUploaded={(media) => {
              insertMedia(media);
              if (media.type === "IMAGE" && !featuredImageId)
                selectFeaturedImage(media);
            }}
          />
          <p className="media-help">
            <FontAwesomeIcon icon={faImage} /> पुस्तकालयबाट चयन गर्नुहोस् वा नयाँ
            तस्बिर अपलोड गर्नुहोस्। चयन गरिएको तस्बिर मुख्य तस्बिर हुन्छ।
          </p>
          <label>
            भिडियो URL
            <input
              type="url"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
            />
          </label>
          <p className="media-help">भिडियोको सिधा URL राख्नुहोस् वा कम्प्युटरबाट अपलोड गर्नुहोस्। अपलोड गरिएको भिडियो समाचारको भिडियो स्रोत हुनेछ।</p>
          <MediaUpload accept="video/mp4,video/webm,video/quicktime" compact onBusyChange={trackUploads}
            onUploaded={(media) => {
              if (media.type !== "VIDEO") return;
              setVideoUrl(media.deliveryUrl || media.url);
              setContentType("VIDEO");
              toast.success("भिडियो अपलोड भयो र समाचारमा जोडियो।");
            }} />
          {videoUrl && <video controls preload="metadata" src={videoUrl} style={{ width: "100%", maxHeight: 220, marginTop: 12 }} />}
        </div>
        <div className="editor-card options-card">
          <h3>विकल्प</h3>
          <label>
            <input
              type="checkbox"
              checked={featured}
              onChange={(event) => setFeatured(event.target.checked)}
            />{" "}
            मुख्य समाचार
          </label>
          <label>
            <input
              type="checkbox"
              checked={breaking}
              onChange={(event) => setBreaking(event.target.checked)}
            />{" "}
            ब्रेकिङ समाचार
          </label>
          <label>
            <input
              type="checkbox"
              checked={allowComments}
              onChange={(event) => setAllowComments(event.target.checked)}
            />{" "}
            प्रतिक्रिया अनुमति
          </label>
          <label>
            URL slug
            <input
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              required
            />
          </label>
        </div>
        {articleId && (
          <div className="editor-card revision-card">
            <h3>सम्पादन इतिहास</h3>
            {revisions.length ? (
              <ol>
                {revisions.slice(0, 5).map((revision) => (
                  <li key={revision.id}>
                    <b>
                      {new Intl.DateTimeFormat("ne-NP", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(revision.createdAt))}
                    </b>
                    <span>{revision.title}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p>अहिलेसम्म सुरक्षित संस्करण छैन।</p>
            )}
          </div>
        )}
      </aside>
    </form>
    <AdminDialog open={linkOpen} title="समाचारमा लिङ्क जोड्नुहोस्" submitLabel="लिङ्क जोड्नुहोस्"
      onClose={() => { setLinkOpen(false); linkSelection.current = null; }} onSubmit={applyLink}
      fields={[{ type: "text", label: "लिङ्क URL", value: linkUrl, onChange: setLinkUrl, placeholder: "https://example.com", required: true }]} />
    </>
  );
}
