"use client";
import { toast } from "@/lib/toast";
import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowDown,
  faArrowUp,
  faBars,
  faPenToSquare,
  faPlus,
  faSave,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { api } from "@/lib/api";

type Section = {
  id: string;
  name: string;
  slug: string;
  type: string;
  title?: string;
  order: number;
  active: boolean;
  items: Array<{ article: { id: string; title: string } }>;
};

type Article = { id: string; title: string; status: string };

export default function Homepage() {
  const [sections, setSections] = useState<Section[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("CUSTOM");
  const [selectedIds, setSelectedIds] = useState("");
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [deletingSection, setDeletingSection] = useState<Section | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([
      api<Section[]>("/homepage/admin"),
      api<Article[]>("/articles?status=PUBLISHED"),
    ]).then(([s, a]) => {
      setSections(s);
      setArticles(a);
    });

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  const add = async () => {
    if (!name.trim()) return;
    await api("/homepage/sections", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        slug: `${Date.now()}`,
        type,
        order: sections.length,
      }),
    });
    setDialogOpen(false);
    setName("");
    setType("CUSTOM");
    await load();
  };

  const toggle = async (s: Section) => {
    await api(`/homepage/sections/${s.id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !s.active }),
    });
    await load();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length || busy) return;
    const next = [...sections];
    [next[index], next[target]] = [next[target], next[index]];
    setSections(next);
    setBusy(true);
    try {
      await api("/homepage/sections/order", {
        method: "PUT",
        body: JSON.stringify({ sectionIds: next.map((item) => item.id) }),
      });
      toast.success("खण्डको क्रम सुरक्षित भयो। ");
    } catch (moveError) {
      toast.error(
        moveError instanceof Error ? moveError.message : "क्रम सुरक्षित हुन सकेन",
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deletingSection) return;
    setBusy(true);
    try {
      await api(`/homepage/sections/${deletingSection.id}`, {
        method: "DELETE",
      });
      toast.success("खण्ड हटाइयो। ");
      setDeletingSection(null);
      await load();
    } catch (removeError) {
      toast.error(
        removeError instanceof Error ? removeError.message : "खण्ड हटाउन सकिएन",
      );
    } finally {
      setBusy(false);
    }
  };

  const choose = (s: Section) => {
    setEditingSection(s);
    setSelectedIds(s.items.map((item) => item.article.id).join(","));

    setDialogOpen(true);
  };

  const saveSelection = async () => {
    if (!editingSection) return;
    const articleIds = selectedIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    try {
      await api(`/homepage/sections/${editingSection.id}/items`, {
        method: "PUT",
        body: JSON.stringify({ articleIds }),
      });
      toast.success("गृहपृष्ठ सुरक्षित भयो");
      setDialogOpen(false);
      setSelectedIds("");
      setEditingSection(null);
      await load();
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "गृहपृष्ठ सुरक्षित गर्न सकिएन",
      );
    }
  };

  return (
    <>
      <Shell
        title="गृहपृष्ठ व्यवस्थापन"
        action={
          <button className="primary-btn" onClick={() => setDialogOpen(true)}>
            <FontAwesomeIcon icon={faPlus} /> नयाँ खण्ड
          </button>
        }
      >
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>गृहपृष्ठका खण्डहरू</h2>
              <p>क्रम र सामग्री API मा सुरक्षित हुन्छ</p>
            </div>
          </div>

          <div className="section-sort">
            {sections.map((s, i) => (
              <article key={s.id}>
                <FontAwesomeIcon icon={faBars} />
                <b>{i + 1}</b>
                <div>
                  <h3>{s.title || s.name}</h3>
                  <p>
                    {s.items.length} समाचार · {s.type}
                  </p>
                </div>
                <label className="section-toggle">
                  <input
                    type="checkbox"
                    checked={s.active}
                    onChange={() => void toggle(s)}
                  />
                  <span />
                </label>
                <div className="section-actions">
                  <button
                    type="button"
                    disabled={busy || i === 0}
                    title="माथि सार्नुहोस्"
                    onClick={() => void move(i, -1)}
                  >
                    <FontAwesomeIcon icon={faArrowUp} />
                  </button>
                  <button
                    type="button"
                    disabled={busy || i === sections.length - 1}
                    title="तल सार्नुहोस्"
                    onClick={() => void move(i, 1)}
                  >
                    <FontAwesomeIcon icon={faArrowDown} />
                  </button>
                  <button type="button" onClick={() => choose(s)}>
                    <FontAwesomeIcon icon={faPenToSquare} /> सामग्री
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => setDeletingSection(s)}
                    title="खण्ड हटाउनुहोस्"
                  >
                    <FontAwesomeIcon icon={faTrash} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </Shell>

      <AdminDialog
        open={dialogOpen}
        title={editingSection ? "समाचार छान्नुहोस्" : "नयाँ खण्ड थप्नुहोस्"}
        submitLabel={editingSection ? "सुरक्षित गर्नुहोस्" : "थप्नुहोस्"}
        onClose={() => {
          setDialogOpen(false);
          setSelectedIds("");
          setEditingSection(null);
        }}
        onSubmit={() => {
          if (editingSection) void saveSelection();
          else void add();
        }}
        fields={
          editingSection
            ? []
            : [
                {
                  type: "text",
                  label: "खण्ड नाम",
                  value: name,
                  onChange: setName,
                  placeholder: "मुख्य समाचार",
                  required: true,
                },
                {
                  type: "select",
                  label: "प्रकार",
                  value: type,
                  onChange: setType,
                  options: [
                    { value: "HERO", label: "HERO" },
                    { value: "LATEST", label: "LATEST" },
                    { value: "TRENDING", label: "TRENDING" },
                    { value: "CATEGORY", label: "CATEGORY" },
                    { value: "VIDEO", label: "VIDEO" },
                    { value: "OPINION", label: "OPINION" },
                    { value: "CUSTOM", label: "CUSTOM" },
                  ],
                },
              ]
        }
      >
        {editingSection && (
          <div className="homepage-article-picker">
            {articles.length === 0 ? (
              <p>कुनै प्रकाशित समाचार भेटिएन।</p>
            ) : (
              articles.map((article) => {
                const checked = selectedIds.split(",").includes(article.id);
                return (
                  <label key={article.id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => {
                        const ids = new Set(
                          selectedIds
                            .split(",")
                            .map((id) => id.trim())
                            .filter(Boolean),
                        );
                        if (event.target.checked) ids.add(article.id);
                        else ids.delete(article.id);
                        setSelectedIds([...ids].join(","));
                      }}
                    />
                    <span>{article.title}</span>
                  </label>
                );
              })
            )}
          </div>
        )}
      </AdminDialog>
      <AdminDialog
        open={Boolean(deletingSection)}
        title="गृहपृष्ठ खण्ड हटाउने?"
        submitLabel="खण्ड हटाउनुहोस्"
        onClose={() => setDeletingSection(null)}
        onSubmit={remove}
        fields={[]}
      >
        <p className="dialog-copy">
          “{deletingSection?.title || deletingSection?.name}” र यसमा राखिएका
          समाचारहरूको सूची हटाइनेछ। समाचार आफैं हट्ने छैन।
        </p>
      </AdminDialog>
    </>
  );
}
