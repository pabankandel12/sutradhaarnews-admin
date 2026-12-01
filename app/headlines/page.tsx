"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";
import { useEffect, useState } from "react";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { api } from "@/lib/api";

type Headline = {
  id: string;
  title: string;
  summary?: string | null;
  url?: string | null;
  isBreaking: boolean;
  active: boolean;
  order: number;
  createdAt: string;
};

export default function HeadlinesPage() {
  const [items, setItems] = useState<Headline[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [url, setUrl] = useState("");
  const [isBreaking, setIsBreaking] = useState(false);
  const [editing, setEditing] = useState<Headline | null>(null);

  const load = () =>
    api<Headline[]>("/headline/admin")
      .then(setItems)
      .catch(() => setItems([]));

  useEffect(() => {
    void load();
  }, []);

  const createHeadline = async () => {
    if (!title.trim()) return;
    await api(editing ? `/headline/${editing.id}` : "/headline", {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify({
        title: title.trim(),
        summary: summary.trim() || undefined,
        url: url.trim() || undefined,
        isBreaking,
        active: editing?.active ?? true,
        order: editing?.order ?? items.length,
      }),
    });
    toast.success(editing ? "शीर्षक अपडेट भयो।" : "शीर्षक सुरक्षित भयो");
    setDialogOpen(false);
    setEditing(null);
    setTitle("");
    setSummary("");
    setUrl("");
    setIsBreaking(false);
    await load();
  };
  const openEdit = (headline: Headline) => {
    setEditing(headline);
    setTitle(headline.title);
    setSummary(headline.summary || "");
    setUrl(headline.url || "");
    setIsBreaking(headline.isBreaking);
    setDialogOpen(true);
  };
  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setSummary("");
    setUrl("");
    setIsBreaking(false);
    setDialogOpen(true);
  };

  const toggleActive = async (headline: Headline) => {
    await api(`/headline/${headline.id}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !headline.active }),
    });
    await load();
  };

  const updateOrder = async (headline: Headline, delta: number) => {
    const next = Math.max(0, headline.order + delta);
    await api(`/headline/${headline.id}`, {
      method: "PATCH",
      body: JSON.stringify({ order: next }),
    });
    await load();
  };

  const pagination = usePagination(items, "");

  return (
    <>
      <Shell
        title="शीर्षक व्यवस्थापन"
        action={
          <button className="primary-btn" onClick={openCreate}>
            + नयाँ शीर्षक
          </button>
        }
      >
        <section className="panel resource">
          <div className="panel-head">
            <div>
              <h2>हेडलाइन सूची</h2>
              <p>{items.length} शीर्षकहरू</p>
            </div>
          </div>

          <div className="resource-list">
            {pagination.items.map((headline, index) => (
              <article key={headline.id}>
                <div className="resource-icon">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <h3>{headline.title}</h3>
                  <p>
                    {headline.summary || "कोई सारांश छैन"} ·{" "}
                    {headline.isBreaking ? "ब्रेकिङ" : "सामान्य"}
                  </p>
                </div>
                <span>{headline.active ? "सक्रिय" : "असक्रिय"}</span>
                <div className="resource-row-actions">
                  <button onClick={() => void toggleActive(headline)}>
                    {headline.active ? "असक्रिय बनाउनुहोस्" : "सक्रिय बनाउनुहोस्"}
                  </button>
                  <button onClick={() => openEdit(headline)}>सम्पादन</button>
                  <button onClick={() => void updateOrder(headline, -1)}>
                    ↑
                  </button>
                  <button onClick={() => void updateOrder(headline, 1)}>
                    ↓
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
        <Pagination {...pagination} />
      </Shell>

      <AdminDialog
        open={dialogOpen}
        title={editing ? "शीर्षक सम्पादन" : "नयाँ शीर्षक थप्नुहोस्"}
        submitLabel="सेभ गर्नुहोस्"
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSubmit={createHeadline}
        fields={[
          {
            type: "text",
            label: "शीर्षक",
            value: title,
            onChange: setTitle,
            placeholder: "मुख्य शीर्षक",
            required: true,
          },
          {
            type: "textarea",
            label: "संक्षिप्त विवरण",
            value: summary,
            onChange: setSummary,
            placeholder: "थोडै विवरण",
          },
          {
            type: "text",
            label: "लिंक URL",
            value: url,
            onChange: setUrl,
            placeholder: "https://example.com",
          },
          {
            type: "select",
            label: "प्रकार",
            value: isBreaking ? "breaking" : "normal",
            onChange: (value) => setIsBreaking(value === "breaking"),
            options: [
              { value: "normal", label: "सामान्य" },
              { value: "breaking", label: "ब्रेकिङ" },
            ],
          },
        ]}
      />
    </>
  );
}
