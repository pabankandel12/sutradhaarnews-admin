"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MediaPicker, type LibraryMedia } from "@/components/media-picker";
import { Pagination, usePagination } from "@/components/pagination";
import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import { toast } from "@/lib/toast";
import styles from "./galleries.module.css";

type Photo = Pick<LibraryMedia, "id" | "title"> & {
  url?: string;
  deliveryUrl?: string;
};
type Gallery = {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  photographer?: string | null;
  published: boolean;
  publishedAt?: string | null;
  items: { id: string; media: Photo }[];
};
type Form = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  photographer: string;
  published: boolean;
  photos: Photo[];
};

const emptyForm: Form = {
  title: "",
  slug: "",
  description: "",
  photographer: "",
  published: false,
  photos: [],
};
const slugify = (value: string) =>
  value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-|-$/g, "");

function galleryStatus(gallery: Gallery) {
  if (!gallery.published) return "मस्यौदा";
  if (!gallery.items.length) return "तस्बिर नभएकाले सार्वजनिक छैन";
  if (!gallery.publishedAt) return "प्रकाशन मिति नभएकाले सार्वजनिक छैन";
  return new Date(gallery.publishedAt).getTime() <= Date.now()
    ? "प्रकाशित"
    : "प्रकाशन बाँकी";
}

function Thumbnail({ photo }: { photo?: Photo }) {
  const source = photo?.deliveryUrl || photo?.url;
  const [failed, setFailed] = useState<string>();
  return source && failed !== source ? (
    <img
      className={styles.thumb}
      src={source}
      alt=""
      loading="lazy"
      onError={() => setFailed(source)}
    />
  ) : (
    <span className={styles.thumb} aria-hidden="true">
      ▧
    </span>
  );
}

export default function Galleries() {
  return (
    <Shell title="फोटो ग्यालरी">
      <GalleryWorkspace />
    </Shell>
  );
}

function GalleryWorkspace() {
  const [galleries, setGalleries] = useState<Gallery[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const pagination = usePagination(galleries);

  useEffect(() => {
    const controller = new AbortController();
    void api<Gallery[]>("/galleries/admin/all", {
      silent: true,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setGalleries(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [attempt]);

  function edit(gallery: Gallery) {
    setForm({
      id: gallery.id,
      title: gallery.title,
      slug: gallery.slug,
      description: gallery.description || "",
      photographer: gallery.photographer || "",
      published: gallery.published,
      photos: gallery.items.map((item) => item.media),
    });
  }

  function movePhoto(index: number, offset: number) {
    setForm((current) => {
      if (
        !current ||
        index + offset < 0 ||
        index + offset >= current.photos.length
      )
        return current;
      const photos = [...current.photos];
      [photos[index], photos[index + offset]] = [
        photos[index + offset],
        photos[index],
      ];
      return { ...current, photos };
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || saving) return;
    const slug = form.id ? form.slug : form.slug.trim() || slugify(form.title);
    if (
      !form.title.trim() ||
      !slug ||
      !form.photos.length ||
      form.photos.length > 100
    ) {
      toast.error("शीर्षक, वेब ठेगाना र १ देखि १०० सम्म तस्बिर राख्नुहोस्।");
      return;
    }
    setSaving(true);
    try {
      const gallery = await api<Gallery>(
        form.id ? "/galleries/" + form.id : "/galleries",
        {
          method: form.id ? "PATCH" : "POST",
          silent: true,
          body: JSON.stringify({
            title: form.title,
            slug,
            description: form.description,
            photographer: form.photographer,
            published: form.published,
            mediaIds: form.photos.map(({ id }) => id),
          }),
        },
      );
      setGalleries((previous) =>
        form.id
          ? previous.map((item) => (item.id === gallery.id ? gallery : item))
          : [gallery, ...previous],
      );
      if (!form.id) pagination.onPageChange(1);
      setForm(null);
      toast.success(
        gallery.published
          ? "प्रकाशित ग्यालरी सुरक्षित भयो।"
          : "ग्यालरी मस्यौदा सुरक्षित भयो।",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "ग्यालरी सुरक्षित भएन।",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.workspace}>
      {form && (
        <section className="panel" aria-labelledby="gallery-editor-heading">
          <div className="panel-head">
            <h2 id="gallery-editor-heading">
              {form.id ? "ग्यालरी सम्पादन" : "नयाँ फोटो ग्यालरी"}
            </h2>
          </div>
          <form className={styles.form} onSubmit={save}>
            <fieldset disabled={saving}>
              <div className={styles.fields}>
                <label>
                  शीर्षक
                  <input
                    required
                    maxLength={200}
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                  />
                </label>
                <label>
                  वेब ठेगाना (Slug)
                  <input
                    readOnly={Boolean(form.id)}
                    maxLength={200}
                    value={form.slug}
                    placeholder={slugify(form.title)}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  />
                </label>
              </div>
              <label>
                विवरण
                <textarea
                  maxLength={2000}
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
              <label>
                तस्बिर श्रेय
                <input
                  maxLength={200}
                  value={form.photographer}
                  onChange={(e) =>
                    setForm({ ...form, photographer: e.target.value })
                  }
                />
              </label>
              <p>सूचीको पहिलो तस्बिर ग्यालरीको आवरण बन्छ।</p>
              <MediaPicker
                labels={{
                  trigger: "ग्यालरीका तस्बिर छान्नुहोस्",
                  heading: "ग्यालरीका लागि तस्बिरहरू",
                  confirm: "ग्यालरीमा थप्नुहोस्",
                }}
                onSelectMany={(selected) =>
                  setForm(
                    (current) =>
                      current && {
                        ...current,
                        photos: [
                          ...current.photos,
                          ...selected.filter(
                            ({ id }) =>
                              !current.photos.some((photo) => photo.id === id),
                          ),
                        ],
                      },
                  )
                }
              />
              {!!form.photos.length && (
                <ol className={styles.photos}>
                  {form.photos.map((photo, index) => (
                    <li key={photo.id}>
                      <Thumbnail photo={photo} />
                      <span>
                        {photo.title || "तस्बिर " + (index + 1)}
                        {index === 0 && <small>आवरण</small>}
                      </span>
                      <div className={styles.actions}>
                        <button
                          className="secondary-btn"
                          type="button"
                          disabled={index === 0}
                          aria-label={
                            "तस्बिर " + (index + 1) + " माथि सार्नुहोस्"
                          }
                          onClick={() => movePhoto(index, -1)}
                        >
                          ↑
                        </button>
                        <button
                          className="secondary-btn"
                          type="button"
                          disabled={index === form.photos.length - 1}
                          aria-label={
                            "तस्बिर " + (index + 1) + " तल सार्नुहोस्"
                          }
                          onClick={() => movePhoto(index, 1)}
                        >
                          ↓
                        </button>
                        <button
                          className="secondary-btn"
                          type="button"
                          aria-label={"तस्बिर " + (index + 1) + " हटाउनुहोस्"}
                          onClick={() =>
                            setForm({
                              ...form,
                              photos: form.photos.filter(
                                ({ id }) => id !== photo.id,
                              ),
                            })
                          }
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <label>
                अवस्था
                <select
                  value={form.published ? "published" : "draft"}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      published: e.target.value === "published",
                    })
                  }
                >
                  <option value="draft">मस्यौदा</option>
                  <option value="published">प्रकाशित</option>
                </select>
              </label>
              <div className={styles.actions}>
                <button type="submit" className="primary-btn">
                  {saving ? "सुरक्षित हुँदैछ…" : "ग्यालरी सुरक्षित गर्नुहोस्"}
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setForm(null)}
                >
                  रद्द गर्नुहोस्
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}
      <section className="panel" aria-labelledby="gallery-list-heading">
        <div className="panel-head">
          <h2 id="gallery-list-heading">ग्यालरी सूची</h2>
          <button
            type="button"
            className="primary-btn"
            disabled={!!form || loading || unavailable}
            onClick={() => setForm(emptyForm)}
          >
            नयाँ ग्यालरी
          </button>
        </div>
        {loading ? (
          <p className={styles.notice} role="status">
            ग्यालरी लोड हुँदैछ…
          </p>
        ) : unavailable ? (
          <div className={styles.notice} role="alert">
            <p>ग्यालरी लोड हुन सकेन।</p>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setLoading(true);
                setUnavailable(false);
                setAttempt((n) => n + 1);
              }}
            >
              पुनः प्रयास गर्नुहोस्
            </button>
          </div>
        ) : !galleries.length ? (
          <p className={styles.notice}>अहिलेसम्म कुनै ग्यालरी छैन।</p>
        ) : (
          <>
            <ul className={styles.list}>
              {pagination.items.map((gallery) => (
                <li key={gallery.id}>
                  <Thumbnail photo={gallery.items[0]?.media} />
                  <div>
                    <h3>{gallery.title}</h3>
                    <p>
                      {gallery.items.length} तस्बिर · {galleryStatus(gallery)}
                    </p>
                    {gallery.photographer && <p>{gallery.photographer}</p>}
                  </div>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={!!form}
                    onClick={() => edit(gallery)}
                  >
                    सम्पादन
                  </button>
                </li>
              ))}
            </ul>
            <Pagination {...pagination} />
          </>
        )}
      </section>
    </div>
  );
}
