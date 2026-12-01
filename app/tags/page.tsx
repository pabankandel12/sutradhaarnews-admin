"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faPenToSquare,
  faPlus,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { api } from "@/lib/api";
type Tag = { id: string; name: string; slug: string };
const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
export default function Tags() {
  const [items, setItems] = useState<Tag[]>([]),
    [query, setQuery] = useState(""),
    [editing, setEditing] = useState<Tag | null>(null),
    [open, setOpen] = useState(false),
    [deleting, setDeleting] = useState<Tag | null>(null),
    [name, setName] = useState(""),
    [slug, setSlug] = useState("");
  const load = async () => setItems(await api<Tag[]>("/tags"));
  useEffect(() => {
    void load().catch((e) =>
      toast.error(e instanceof Error ? e.message : "ट्याग लोड भएन"),
    );
  }, []);
  const show = (tag?: Tag) => {
    setEditing(tag || null);
    setName(tag?.name || "");
    setSlug(tag?.slug || "");
    setOpen(true);
  };
  const save = async () => {
    if (!name.trim()) return;
    try {
      await api(editing ? `/tags/${editing.id}` : "/tags", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || slugify(name),
        }),
      });
      toast.success(editing ? "ट्याग अपडेट भयो।" : "ट्याग थपियो। ");
      setOpen(false);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ट्याग सुरक्षित भएन");
    }
  };
  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/tags/${deleting.id}`, { method: "DELETE" });
      toast.success("ट्याग हटाइयो। ");
      setDeleting(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ट्याग हटाउन सकिएन");
    }
  };
  const visible = useMemo(
    () =>
      items.filter((t) =>
        `${t.name} ${t.slug}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [items, query],
  );
  const pagination = usePagination(visible, query);
  return (
    <>
      <Shell
        title="ट्याग व्यवस्थापन"
        action={
          <button className="primary-btn" onClick={() => show()}>
            <FontAwesomeIcon icon={faPlus} /> नयाँ ट्याग
          </button>
        }
      >
        <section className="panel resource">
          <div className="panel-head">
            <div>
              <h2>समाचार ट्याग</h2>
              <p>समाचारलाई विषय र सन्दर्भ अनुसार व्यवस्थित गर्नुहोस्।</p>
            </div>
          </div>
          <div className="tag-tools">
            <div className="filter-search">
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ट्याग खोज्नुहोस्"
              />
            </div>
            <span>{visible.length} ट्याग</span>
          </div>
          <div className="resource-list">
            {pagination.items.map((tag) => (
              <article key={tag.id}>
                <div className="resource-icon">#</div>
                <div>
                  <h3>{tag.name}</h3>
                  <p>/{tag.slug}</p>
                </div>
                <span>सक्रिय</span>
                <div className="resource-row-actions">
                  <button onClick={() => show(tag)}>
                    <FontAwesomeIcon icon={faPenToSquare} /> सम्पादन
                  </button>
                  <button className="danger" onClick={() => setDeleting(tag)}>
                    <FontAwesomeIcon icon={faTrash} />
                  </button>
                </div>
              </article>
            ))}
            {!visible.length && (
              <div className="resource-empty">खोजअनुसार कुनै ट्याग भेटिएन।</div>
            )}
          </div>
        </section>
        <Pagination {...pagination} />
      </Shell>
      <AdminDialog
        open={open}
        title={editing ? "ट्याग सम्पादन" : "नयाँ ट्याग"}
        submitLabel="सुरक्षित गर्नुहोस्"
        onClose={() => setOpen(false)}
        onSubmit={save}
        fields={[
          {
            type: "text",
            label: "ट्याग नाम",
            value: name,
            onChange: setName,
            placeholder: "अर्थतन्त्र",
            required: true,
          },
          {
            type: "text",
            label: "URL slug",
            value: slug,
            onChange: setSlug,
            placeholder: "arthatantra",
          },
        ]}
      />
      <AdminDialog
        open={Boolean(deleting)}
        title="ट्याग हटाउने?"
        submitLabel="ट्याग हटाउनुहोस्"
        onClose={() => setDeleting(null)}
        onSubmit={remove}
        fields={[]}
      >
        <p className="dialog-copy">
          “{deleting?.name}” ट्याग हटाइनेछ। यसले पुराना समाचारहरू हटाउँदैन।
        </p>
      </AdminDialog>
    </>
  );
}
