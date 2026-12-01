"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass, faPlus } from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { api } from "@/lib/api";

type Category = {
  id: string;
  name: string;
  slug: string;
  _count?: { articles: number };
};

export default function Page() {
  const [items, setItems] = useState<Category[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [query, setQuery] = useState("");

  const load = () => api<Category[]>("/categories").then(setItems);

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDialogOpen(true);
  };

  const openEdit = (item: Category) => {
    setEditingId(item.id);
    setName(item.name);
    setSlug(item.slug);
    setDialogOpen(true);
  };

  const save = async () => {
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (!trimmedName || !trimmedSlug) {
      toast.error("श्रेणी नाम र URL slug आवश्यक छ।");
      return;
    }

    if (editingId) {
      await api(`/categories/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: trimmedName, slug: trimmedSlug }),
      });
    } else {
      await api("/categories", {
        method: "POST",
        body: JSON.stringify({ name: trimmedName, slug: trimmedSlug }),
      });
    }

    setDialogOpen(false);
    setEditingId(null);
    setName("");
    setSlug("");
    toast.success(editingId ? "श्रेणी अपडेट भयो।" : "श्रेणी थपियो। ");
    await load();
  };
  const visible = useMemo(
    () =>
      items.filter((item) =>
        `${item.name} ${item.slug}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [items, query],
  );

  const pagination = usePagination(visible, query);

  return (
    <>
      <Shell
        title="श्रेणी व्यवस्थापन"
        action={
          <button className="primary-btn" onClick={openCreate}>
            <FontAwesomeIcon icon={faPlus} /> नयाँ श्रेणी
          </button>
        }
      >
        <section className="panel resource">
          <div className="panel-head">
            <div>
              <h2>समाचार श्रेणी</h2>
              <p>{items.length} सक्रिय श्रेणी</p>
            </div>
          </div>
          <div className="tag-tools">
            <div className="filter-search">
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="श्रेणी खोज्नुहोस्"
              />
            </div>
            <span>{visible.length} श्रेणी</span>
          </div>

          <div className="resource-list">
            {pagination.items.map((x, i) => (
              <article key={x.id}>
                <div className="resource-icon">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div>
                  <h3>{x.name}</h3>
                  <p>
                    /{x.slug} · {x._count?.articles ?? 0} समाचार
                  </p>
                </div>
                <span>सक्रिय</span>
                <button onClick={() => openEdit(x)}>सम्पादन</button>
              </article>
            ))}
            {!visible.length && (
              <div className="resource-empty">खोजअनुसार कुनै श्रेणी भेटिएन।</div>
            )}
          </div>
        </section>
        <Pagination {...pagination} />
      </Shell>

      <AdminDialog
        open={dialogOpen}
        title={editingId ? "श्रेणी सम्पादन" : "नयाँ श्रेणी थप्नुहोस्"}
        submitLabel="सेभ गर्नुहोस्"
        onClose={() => {
          setDialogOpen(false);
          setEditingId(null);
          setName("");
          setSlug("");
        }}
        onSubmit={save}
        fields={[
          {
            type: "text",
            label: "श्रेणीको नाम",
            value: name,
            onChange: setName,
            placeholder: "राजनीति",
            required: true,
          },
          {
            type: "text",
            label: "URL slug",
            value: slug,
            onChange: setSlug,
            placeholder: "rajniti",
            required: true,
          },
        ]}
      />
    </>
  );
}
