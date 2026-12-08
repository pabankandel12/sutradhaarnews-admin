"use client";

import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { api } from "@/lib/api";
import { toast } from "@/lib/toast";
import styles from "./builder.module.css";

const layouts = {
  FEATURED: {
    label: "१ ठूलो + ३ साना",
    description: "पहिलो समाचार ठूलो, बाँकी तीन साना।",
    slots: 4,
  },
  GRID: {
    label: "समान कार्डहरू",
    description: "तस्बिरसहित चार समान कार्ड।",
    slots: 4,
  },
  LIST: {
    label: "संक्षिप्त सूची",
    description: "क्रमाङ्कित छवटा समाचार।",
    slots: 6,
  },
  VOICES: {
    label: "विचार कार्डहरू",
    description: "लेखक र सारांशसहित तीन सम्पादकीय कार्ड।",
    slots: 3,
  },
} as const;
type Layout = keyof typeof layouts;
const types = {
  LATEST: "मुख्य समाचार",
  OPINION: "विचार",
  TRENDING: "चर्चित",
  CATEGORY: "विषयगत समाचार",
  VIDEO: "भिडियो",
  CUSTOM: "आफ्नो छनोट",
  HERO: "पुरानो मुख्य खण्ड",
} as const;
type Kind = keyof typeof types;
type Article = { id: string; title: string; status?: string };
type Section = {
  id: string;
  name: string;
  slug: string;
  title?: string | null;
  type: Kind;
  active: boolean;
  settings?: { layout?: Layout } | null;
  items: { article: Article }[];
};
type Draft = {
  section?: Section;
  name: string;
  type: Kind;
  layout: Layout;
  articles: Article[];
};
const standard = [
  "LATEST",
  "OPINION",
  "TRENDING",
  "CATEGORY",
  "VIDEO",
] as const;
const defaultLayout = (type: Kind): Layout =>
  type === "OPINION"
    ? "VOICES"
    : type === "TRENDING"
      ? "LIST"
      : type === "VIDEO" || type === "CUSTOM"
        ? "GRID"
        : "FEATURED";
const sectionLayout = (section: Section) =>
  section.settings?.layout && Object.hasOwn(layouts, section.settings.layout)
    ? section.settings.layout
    : defaultLayout(section.type);

export default function Homepage() {
  return (
    <Shell title="गृहपृष्ठ व्यवस्थापन">
      <Builder />
    </Shell>
  );
}

function Diagram({ layout }: { layout: Layout }) {
  return (
    <span aria-hidden="true" className={`${styles.diagram} ${styles[layout]}`}>
      {Array.from({ length: layouts[layout].slots }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  );
}

function Builder() {
  const [sections, setSections] = useState<Section[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<Section | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [pickerState, setPickerState] = useState<"loading" | "error" | "ready">(
    "loading",
  );
  const open = Boolean(draft);

  const read = () =>
    api<Section[]>("/homepage/admin", {
      silent: true,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  useEffect(() => {
    let ignore = false;
    setLoadError(false);
    void read()
      .then((rows) => {
        if (!ignore) {
          setSections(rows);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!ignore) setLoadError(true);
      });
    return () => {
      ignore = true;
    };
  }, [reload]);
  useEffect(() => {
    if (!open) return;
    let ignore = false;
    setPickerState("loading");
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        status: "PUBLISHED",
        limit: "20",
        ...(query.trim() ? { q: query.trim() } : {}),
      });
      void api<{ data: Article[] }>("/articles/workspace/page?" + params, {
        silent: true,
        signal: AbortSignal.timeout(20_000),
      })
        .then((result) => {
          if (!ignore) {
            setArticles(result.data);
            setPickerState("ready");
          }
        })
        .catch(() => {
          if (!ignore) setPickerState("error");
        });
    }, 200);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  function edit(section?: Section) {
    setQuery("");
    setDraft(
      section
        ? {
            section,
            name: section.title || section.name,
            type: section.type,
            layout: sectionLayout(section),
            articles: section.items.map(({ article }) => article),
          }
        : { name: "", type: "CUSTOM", layout: "FEATURED", articles: [] },
    );
  }
  async function change(
    path: string,
    method: string,
    message: string,
    body?: object,
  ) {
    if (busy) return false;
    setBusy(true);
    try {
      await api(path, {
        method,
        silent: true,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      toast.success(message);
      try {
        setSections(await read());
      } catch {
        setLoadError(true);
      }
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "परिवर्तन सुरक्षित भएन।",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!draft?.name.trim()) return;
    if (!draft.articles.length && ["CUSTOM", "HERO"].includes(draft.type)) {
      toast.error("यो खण्डका लागि कम्तीमा एउटा समाचार छान्नुहोस्।");
      return;
    }
    if (
      draft.articles.some(
        (article) => article.status && article.status !== "PUBLISHED",
      )
    ) {
      toast.error("अप्रकाशित समाचार हटाएर फेरि प्रयास गर्नुहोस्।");
      return;
    }
    const name = draft.name.trim();
    if (
      await change(
        draft.section
          ? "/homepage/sections/" + draft.section.id
          : "/homepage/sections",
        draft.section ? "PATCH" : "POST",
        "खण्ड सुरक्षित भयो।",
        {
          name,
          title: name,
          type: draft.type,
          layout: draft.layout,
          articleIds: draft.articles.map(({ id }) => id),
          ...(draft.section ? {} : { slug: "section-" + crypto.randomUUID() }),
        },
      )
    )
      setDraft(null);
  }
  function swapped<T>(list: T[], index: number, offset: number) {
    const next = [...list];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    return next;
  }
  const missing = standard.filter(
    (type) => !sections.some((section) => section.type === type),
  );
  return (
    <div className={styles.workspace}>
      <div className={styles.intro}>
        <div>
          <span>सम्पादकीय नियन्त्रण</span>
          <h2>गृहपृष्ठको क्रम र बनावट</h2>
          <p>
            खण्ड थप्नुहोस्, समाचारको प्राथमिकता मिलाउनुहोस् र पाठकले देख्ने
            ढाँचा रोज्नुहोस्।
          </p>
        </div>
        <button
          className="primary-btn"
          type="button"
          disabled={!loaded || loadError || busy}
          onClick={() => edit()}
        >
          ＋ नयाँ खण्ड
        </button>
      </div>
      {loadError ? (
        <div className={styles.notice} role="alert">
          खण्डहरू लोड हुन सकेनन्।{" "}
          <button
            className="secondary-btn"
            type="button"
            onClick={() => setReload((n) => n + 1)}
          >
            पुनः प्रयास
          </button>
        </div>
      ) : !loaded ? (
        <p className={styles.notice} role="status">
          खण्डहरू लोड हुँदैछन्…
        </p>
      ) : (
        <section className={styles.board} aria-label="गृहपृष्ठ खण्डहरूको क्रम">
          <div className={styles.boardHeader}>
            <div>
              <h3>प्रदर्शन क्रम</h3>
              <p>
                माथि रहेको खण्ड पहिले देखिन्छ। लुकाइएको खण्ड वेबसाइटमा देखिँदैन।
              </p>
            </div>
            <a
              className="secondary-btn"
              href={
                process.env.NEXT_PUBLIC_SITE_URL ||
                "https://sutradhaarnews.vercel.app"
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              वेबसाइट हेर्नुहोस् ↗
            </a>
          </div>
          {!!missing.length && (
            <div className={styles.notice}>
              <p>
                केही स्वचालित खण्ड अझै सूचीमा छैनन्। तिनलाई पनि यहाँबाट क्रम
                मिलाउन र लुकाउन थप्नुहोस्।
              </p>
              <button
                className="secondary-btn"
                type="button"
                disabled={busy}
                onClick={() =>
                  void change(
                    "/homepage/sections/defaults",
                    "PUT",
                    "पूर्वनिर्धारित खण्डहरू थपिए।",
                  )
                }
              >
                पूर्वनिर्धारित खण्डहरू थप्नुहोस्
              </button>
            </div>
          )}
          <ol className={styles.rows}>
            {sections.map((section, index) => {
              const title = section.title || section.name;
              const legacy =
                section.type === "HERO" && !section.settings?.layout;
              const automatic =
                !section.items.length &&
                !["HERO", "CUSTOM"].includes(section.type);
              return (
                <li key={section.id} className={styles.row}>
                  <span className={styles.index}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Diagram layout={sectionLayout(section)} />
                  <div className={styles.rowCopy}>
                    <h3>{title}</h3>
                    <p>
                      {layouts[sectionLayout(section)].label} ·{" "}
                      {automatic
                        ? "स्वचालित सामग्री"
                        : section.items.length + " समाचार"}
                    </p>
                    <span className={styles.status}>
                      {legacy
                        ? "पुरानो खण्ड · लुकाइएको"
                        : section.active
                          ? "देखिने"
                          : "लुकाइएको"}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      disabled={busy || index === 0}
                      aria-label={title + " माथि सार्नुहोस्"}
                      onClick={() =>
                        void change(
                          "/homepage/sections/order",
                          "PUT",
                          "क्रम सुरक्षित भयो।",
                          {
                            sectionIds: swapped(sections, index, -1).map(
                              ({ id }) => id,
                            ),
                          },
                        )
                      }
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={busy || index === sections.length - 1}
                      aria-label={title + " तल सार्नुहोस्"}
                      onClick={() =>
                        void change(
                          "/homepage/sections/order",
                          "PUT",
                          "क्रम सुरक्षित भयो।",
                          {
                            sectionIds: swapped(sections, index, 1).map(
                              ({ id }) => id,
                            ),
                          },
                        )
                      }
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={title + " सम्पादन"}
                      onClick={() => edit(section)}
                    >
                      सम्पादन
                    </button>
                    <button
                      type="button"
                      disabled={busy || legacy}
                      onClick={() =>
                        void change(
                          "/homepage/sections/" + section.id,
                          "PATCH",
                          "दृश्यता सुरक्षित भयो।",
                          { active: !section.active },
                        )
                      }
                    >
                      {section.active ? "लुकाउनुहोस्" : "देखाउनुहोस्"}
                    </button>
                    {!section.slug.startsWith("default-") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleting(section)}
                      >
                        हटाउनुहोस्
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <AdminDialog
        open={open}
        title={draft?.section ? "खण्ड सम्पादन" : "नयाँ खण्ड"}
        submitLabel="खण्ड सुरक्षित गर्नुहोस्"
        onClose={() => {
          if (!busy) setDraft(null);
        }}
        onSubmit={save}
        fields={
          draft
            ? [
                {
                  type: "text",
                  label: "खण्ड शीर्षक",
                  required: true,
                  value: draft.name,
                  onChange: (name) => setDraft({ ...draft, name }),
                },
                {
                  type: "select",
                  label: "सामग्री प्रकार",
                  value: draft.type,
                  onChange: (type) =>
                    setDraft({ ...draft, type: type as Kind }),
                  options: Object.entries(types)
                    .filter(([key]) =>
                      draft.section?.slug.startsWith("default-")
                        ? key === draft.type
                        : key !== "HERO" || draft.type === "HERO",
                    )
                    .map(([value, label]) => ({ value, label })),
                },
              ]
            : []
        }
      >
        {draft && (
          <div className={styles.editor}>
            <fieldset className={styles.layoutPicker}>
              <legend>प्रदर्शन ढाँचा</legend>
              {(Object.keys(layouts) as Layout[]).map((layout) => (
                <label key={layout} className={styles.layoutOption}>
                  <input
                    type="radio"
                    name="section-layout"
                    checked={draft.layout === layout}
                    onChange={() => setDraft({ ...draft, layout })}
                  />
                  <Diagram layout={layout} />
                  <strong>{layouts[layout].label}</strong>
                  <span>{layouts[layout].description}</span>
                </label>
              ))}
            </fieldset>
            <div>
              <h4>समाचारको प्राथमिकता</h4>
              <p>
                {["CUSTOM", "HERO"].includes(draft.type)
                  ? "आफैंले समाचार छान्नुहोस्।"
                  : "समाचार नछानेमा खण्ड स्वचालित रूपमा भरिन्छ।"}{" "}
                यस ढाँचामा पहिलो {layouts[draft.layout].slots} समाचार देखिन्छन्।
              </p>
              {draft.type === "HERO" && !draft.section?.settings?.layout && (
                <p>सक्रिय पुरानो मुख्य खण्ड बचत गरेपछि नयाँ ढाँचामा देखिनेछ।</p>
              )}
              {!!draft.articles.length && (
                <ol className={styles.picks}>
                  {draft.articles.map((article, index) => (
                    <li key={article.id}>
                      <span>
                        {article.title}
                        {article.status && article.status !== "PUBLISHED"
                          ? " · अप्रकाशित"
                          : ""}
                      </span>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          disabled={index === 0}
                          aria-label={article.title + " माथि"}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              articles: swapped(draft.articles, index, -1),
                            })
                          }
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === draft.articles.length - 1}
                          aria-label={article.title + " तल"}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              articles: swapped(draft.articles, index, 1),
                            })
                          }
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          aria-label={article.title + " हटाउनुहोस्"}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              articles: draft.articles.filter(
                                ({ id }) => id !== article.id,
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
              <label className={styles.search}>
                प्रकाशित समाचार खोज्नुहोस्
                <input
                  maxLength={200}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className={styles.results}>
                {pickerState !== "ready" ? (
                  <p role={pickerState === "error" ? "alert" : "status"}>
                    {pickerState === "loading"
                      ? "खोजिँदैछ…"
                      : "समाचार लोड भएन। फेरि खोज्नुहोस्।"}
                  </p>
                ) : articles.length ? (
                  articles.map((article) => (
                    <label key={article.id}>
                      <input
                        type="checkbox"
                        checked={draft.articles.some(
                          ({ id }) => id === article.id,
                        )}
                        disabled={
                          draft.articles.length >= 12 &&
                          !draft.articles.some(({ id }) => id === article.id)
                        }
                        onChange={(event) =>
                          setDraft({
                            ...draft,
                            articles: event.target.checked
                              ? [...draft.articles, article]
                              : draft.articles.filter(
                                  ({ id }) => id !== article.id,
                                ),
                          })
                        }
                      />
                      <span>{article.title}</span>
                    </label>
                  ))
                ) : (
                  <p>समाचार भेटिएन।</p>
                )}
              </div>
            </div>
          </div>
        )}
      </AdminDialog>
      <AdminDialog
        open={Boolean(deleting)}
        title="खण्ड हटाउने?"
        submitLabel="खण्ड हटाउनुहोस्"
        fields={[]}
        onClose={() => {
          if (!busy) setDeleting(null);
        }}
        onSubmit={async () => {
          if (
            deleting &&
            (await change(
              "/homepage/sections/" + deleting.id,
              "DELETE",
              "खण्ड हटाइयो।",
            ))
          )
            setDeleting(null);
        }}
      >
        <p>
          “{deleting?.title || deleting?.name}” को प्राथमिकता सूची मात्र हट्छ,
          समाचार हट्दैन। स्वचालित खण्ड रोक्न “लुकाउनुहोस्” प्रयोग गर्नुहोस्।
        </p>
      </AdminDialog>
    </div>
  );
}
