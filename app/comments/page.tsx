"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faMagnifyingGlass,
  faReply,
  faTrash,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { Status } from "@/components/status";
import { api } from "@/lib/api";
import "./comments.css";
type Comment = {
  id: string;
  body: string;
  status: string;
  createdAt: string;
  user: { name: string };
  article: { id: string; title: string };
};
const filters = ["", "PENDING", "APPROVED", "REJECTED", "SPAM"];
const labels: Record<string, string> = {
  "": "सबै प्रतिक्रिया",
  PENDING: "निर्णय बाँकी",
  APPROVED: "स्वीकृत",
  REJECTED: "अस्वीकृत",
  SPAM: "स्प्याम",
};
const date = (value: string) =>
  new Intl.DateTimeFormat("ne-NP", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
export default function CommentsPage() {
  const [items, setItems] = useState<Comment[]>([]),
    [filter, setFilter] = useState("PENDING"),
    [query, setQuery] = useState(""),
    [busy, setBusy] = useState("");
  const load = async () =>
    setItems(
      await api<Comment[]>(`/comments${filter ? `?status=${filter}` : ""}`),
    );
  useEffect(() => {
    void load().catch((error) =>
      toast.error(error instanceof Error ? error.message : "प्रतिक्रिया लोड भएन"),
    );
  }, [filter]);
  const visible = useMemo(
    () =>
      items.filter((item) =>
        `${item.body} ${item.user.name} ${item.article.title}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [items, query],
  );
  const moderate = async (comment: Comment, status: string) => {
    setBusy(comment.id);
    try {
      await api(`/comments/${comment.id}/moderate`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(
        status === "APPROVED"
          ? "प्रतिक्रिया स्वीकृत भयो।"
          : status === "SPAM"
            ? "प्रतिक्रिया स्प्याममा पठाइयो।"
            : "प्रतिक्रिया अस्वीकृत गरियो।",
      );
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "स्थिति परिवर्तन भएन");
    } finally {
      setBusy("");
    }
  };
  const pagination = usePagination(visible, query + filter);
  return (
    <Shell title="प्रतिक्रिया व्यवस्थापन">
      <section className="comment-summary">
        <button
          className={filter === "PENDING" ? "active" : ""}
          onClick={() => setFilter("PENDING")}
        >
          <b>{filter === "PENDING" ? items.length : "—"}</b>
          <span>निर्णय बाँकी</span>
        </button>
        <button
          className={filter === "APPROVED" ? "active" : ""}
          onClick={() => setFilter("APPROVED")}
        >
          <FontAwesomeIcon icon={faCheck} />
          <span>स्वीकृत प्रतिक्रिया</span>
        </button>
        <button
          className={filter === "SPAM" ? "active" : ""}
          onClick={() => setFilter("SPAM")}
        >
          <FontAwesomeIcon icon={faTrash} />
          <span>स्प्याम</span>
        </button>
      </section>
      <section className="panel comment-manager">
        <div className="comment-tools">
          <div className="filter-search">
            <FontAwesomeIcon icon={faMagnifyingGlass} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="नाम, समाचार वा प्रतिक्रिया खोज्नुहोस्"
            />
          </div>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {filters.map((item) => (
              <option key={item} value={item}>
                {labels[item]}
              </option>
            ))}
          </select>
          <span>{visible.length} प्रतिक्रिया</span>
        </div>
        <div className="comment-list">
          {pagination.items.map((comment) => (
            <article key={comment.id}>
              <div className="comment-avatar">
                {comment.user.name.slice(0, 1)}
              </div>
              <div className="comment-content">
                <div>
                  <b>{comment.user.name}</b>
                  <time>{date(comment.createdAt)}</time>
                </div>
                <p>{comment.body}</p>
                <a href={`/articles/${comment.article.id}`}>
                  <FontAwesomeIcon icon={faReply} /> {comment.article.title}
                </a>
              </div>
              <div className="comment-actions">
                <Status value={comment.status} />
                {comment.status !== "APPROVED" && (
                  <button
                    disabled={busy === comment.id}
                    className="approve"
                    onClick={() => void moderate(comment, "APPROVED")}
                  >
                    <FontAwesomeIcon icon={faCheck} /> स्वीकृत
                  </button>
                )}
                {comment.status !== "REJECTED" && (
                  <button
                    disabled={busy === comment.id}
                    onClick={() => void moderate(comment, "REJECTED")}
                  >
                    <FontAwesomeIcon icon={faXmark} /> अस्वीकृत
                  </button>
                )}
                <button
                  disabled={busy === comment.id}
                  title="स्प्याम"
                  onClick={() => void moderate(comment, "SPAM")}
                >
                  <FontAwesomeIcon icon={faTrash} />
                </button>
              </div>
            </article>
          ))}
          {!visible.length && (
            <div className="comment-empty">यस फिल्टरमा कुनै प्रतिक्रिया भेटिएन।</div>
          )}
        </div>
      </section>
      <Pagination {...pagination} />
    </Shell>
  );
}
