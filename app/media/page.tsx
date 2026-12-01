"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";
import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faImage,
  faMagnifyingGlass,
  faPlay,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { AdminDialog } from "@/components/admin-dialog";
import { MediaUpload } from "@/components/media-upload";
import { api } from "@/lib/api";

type Media = {
  id: string;
  type: "IMAGE" | "VIDEO";
  title?: string;
  key: string;
  mimeType: string;
  size: number;
  deliveryUrl: string;
  createdAt: string;
};

export default function MediaPage() {
  const [items, setItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Media | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"" | "IMAGE" | "VIDEO">("");

  const load = () =>
    api<Media[]>("/media")
      .then(setItems)
      .finally(() => setLoading(false));

  useEffect(() => {
    void load().catch(() => setLoading(false));
  }, []);

  const remove = async () => {
    if (!pendingDelete) return;
    try {
      await api(`/media/${pendingDelete.id}`, { method: "DELETE" });
      toast.success("मिडिया हटाइयो।");
      setItems((current) =>
        current.filter((item) => item.id !== pendingDelete.id),
      );
      setPendingDelete(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "मिडिया हटाउन सकिएन",
      );
    }
  };
  const visible = items.filter(
    (item) =>
      (!type || item.type === type) &&
      `${item.title || ""} ${item.key}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );

  const pagination = usePagination(visible, query + type);

  return (
    <>
      <Shell title="मिडिया पुस्तकालय">
        <div className="media-manager">
          <section className="panel media-upload-panel">
            <div className="panel-head">
              <div>
                <h2>Cloudinary अपलोड</h2>
                <p>तस्बिर अधिकतम १५ MB · भिडियो अधिकतम १०० MB</p>
              </div>
            </div>
            <MediaUpload
              onUploaded={() => {
                toast.success("मिडिया अपलोड भयो।");
                void load();
              }}
            />
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>अपलोड गरिएका फाइल</h2>
                <p>{visible.length} मिडिया</p>
              </div>
            </div>

            <div className="media-tools">
              <div className="filter-search">
                <FontAwesomeIcon icon={faMagnifyingGlass} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="फाइल खोज्नुहोस्"
                />
              </div>
              <select
                value={type}
                onChange={(event) =>
                  setType(event.target.value as "" | "IMAGE" | "VIDEO")
                }
              >
                <option value="">सबै फाइल</option>
                <option value="IMAGE">तस्बिर</option>
                <option value="VIDEO">भिडियो</option>
              </select>
            </div>

            {loading ? (
              <div className="media-empty">लोड हुँदैछ...</div>
            ) : visible.length === 0 ? (
              <div className="media-empty">
                अहिलेसम्म कुनै मिडिया अपलोड भएको छैन।
              </div>
            ) : (
              <div className="media-grid">
                {pagination.items.map((item) => (
                  <article key={item.id}>
                    <div className="media-thumb">
                      {item.type === "IMAGE" ? (
                        <img src={item.deliveryUrl} alt={item.title || ""} />
                      ) : (
                        <>
                          <video src={item.deliveryUrl} />
                          <FontAwesomeIcon
                            className="video-play"
                            icon={faPlay}
                          />
                        </>
                      )}
                    </div>
                    <div>
                      <span>
                        <FontAwesomeIcon
                          icon={item.type === "IMAGE" ? faImage : faPlay}
                        />{" "}
                        {item.type === "IMAGE" ? "तस्बिर" : "भिडियो"}
                      </span>
                      <h3>{item.title || item.key.split("/").pop()}</h3>
                      <p>{(item.size / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                    <button
                      onClick={() => setPendingDelete(item)}
                      aria-label="हटाउनुहोस्"
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
        <Pagination {...pagination} />
      </Shell>

      <AdminDialog
        open={Boolean(pendingDelete)}
        title="मिडिया हटाउने?"
        submitLabel="स्थायी रूपमा हटाउनुहोस्"
        onClose={() => setPendingDelete(null)}
        onSubmit={remove}
        fields={[]}
      >
        <p className="dialog-copy">
          “{pendingDelete?.title || pendingDelete?.key.split("/").pop()}”
          Cloudinary र मिडिया पुस्तकालयबाट हटाइनेछ। प्रयोगमा रहेको फाइल पहिले सम्बन्धित
          समाचारबाट हटाउनुहोस्।
        </p>
      </AdminDialog>
    </>
  );
}
