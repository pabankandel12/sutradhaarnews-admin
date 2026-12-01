"use client";
import { Pagination, usePagination } from "@/components/pagination";
import { toast } from "@/lib/toast";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArchive,
  faArrowRight,
  faCheck,
  faEllipsis,
  faPenToSquare,
  faPlus,
  faSearch,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { Status } from "@/components/status";
import { api } from "@/lib/api";
import "./articles.css";

type Article = {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
  author: { name: string };
  category: { name: string };
  featured?: boolean;
  breaking?: boolean;
};
const filters = [
  "",
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
];
const labels: Record<string, string> = {
  "": "सबै समाचार",
  DRAFT: "मस्यौदा",
  IN_REVIEW: "समीक्षामा",
  CHANGES_REQUESTED: "सुधारका लागि",
  APPROVED: "स्वीकृत",
  SCHEDULED: "तालिकामा",
  PUBLISHED: "प्रकाशित",
  ARCHIVED: "अभिलेख",
};
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("ne-NP", { dateStyle: "medium" }).format(
    new Date(date),
  );

export default function Articles() {
  const [items, setItems] = useState<Article[]>([]),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(""),
    [menu, setMenu] = useState("");
  const [role, setRole] = useState("");
  const editorial = role === "ADMIN" || role === "EDITOR";
  const load = async () => setItems(await api<Article[]>("/articles"));
  useEffect(() => {
    void api<{ role: string }>("/auth/me")
      .then((user) => setRole(user.role))
      .catch(() => {});
    void load().catch((error) =>
      toast.error(error instanceof Error ? error.message : "समाचार लोड भएन"),
    );
  }, []);
  const visible = useMemo(
    () =>
      items.filter(
        (article) =>
          (!status || article.status === status) &&
          `${article.title} ${article.category.name} ${article.author.name}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query, status],
  );
  const totals = useMemo(
    () => ({
      all: items.length,
      draft: items.filter((item) => item.status === "DRAFT").length,
      review: items.filter((item) => item.status === "IN_REVIEW").length,
      published: items.filter((item) => item.status === "PUBLISHED").length,
    }),
    [items],
  );
  const transition = async (article: Article, next: string) => {
    setBusy(article.id);
    setMenu("");
    try {
      await api(`/articles/${article.id}/transition`, {
        method: "POST",
        body: JSON.stringify({ status: next }),
      });
      toast.success(
        next === "IN_REVIEW"
          ? "समाचार समीक्षाका लागि पठाइयो।"
          : "स्थिति परिवर्तन भयो।",
      );
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "स्थिति परिवर्तन भएन");
    } finally {
      setBusy("");
    }
  };
  const publish = async (article: Article) => {
    setBusy(article.id);
    setMenu("");
    try {
      await api(`/articles/${article.id}/publish`, { method: "POST" });
      toast.success("समाचार प्रकाशित भयो।");
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "समाचार प्रकाशित भएन",
      );
    } finally {
      setBusy("");
    }
  };
  const pagination = usePagination(visible, query + status);

  return (
    <Shell
      title="समाचार व्यवस्थापन"
      action={
        <Link className="primary-btn" href="/articles/new">
          <FontAwesomeIcon icon={faPlus} /> नयाँ समाचार
        </Link>
      }
    >
      <section className="article-overview" aria-label="समाचार स्थिति">
        <button
          className={!status ? "active" : ""}
          onClick={() => setStatus("")}
        >
          <b>{totals.all}</b>
          <span>कुल समाचार</span>
        </button>
        <button
          className={status === "DRAFT" ? "active" : ""}
          onClick={() => setStatus("DRAFT")}
        >
          <b>{totals.draft}</b>
          <span>मस्यौदा</span>
        </button>
        <button
          className={status === "IN_REVIEW" ? "active" : ""}
          onClick={() => setStatus("IN_REVIEW")}
        >
          <b>{totals.review}</b>
          <span>समीक्षामा</span>
        </button>
        <button
          className={status === "PUBLISHED" ? "active" : ""}
          onClick={() => setStatus("PUBLISHED")}
        >
          <b>{totals.published}</b>
          <span>प्रकाशित</span>
        </button>
      </section>
      <section className="panel article-manager">
        <div className="article-manager-tools">
          <div className="filter-search">
            <FontAwesomeIcon icon={faSearch} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="शीर्षक, लेखक वा श्रेणी खोज्नुहोस्"
            />
          </div>
          <select
            aria-label="स्थिति छान्नुहोस्"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {filters.map((item) => (
              <option value={item} key={item}>
                {labels[item]}
              </option>
            ))}
          </select>
          <span>{visible.length} समाचार</span>
        </div>
        <div className="article-list-head">
          <span>समाचार</span>
          <span>स्थिति</span>
          <span>लेखक</span>
          <span>अद्यावधिक</span>
          <span aria-label="कार्य" />
        </div>
        <div className="article-list">
          {pagination.items.map((article) => (
            <article key={article.id}>
              <div className="article-title-cell">
                <div className="article-initial">
                  {article.category.name.slice(0, 1)}
                </div>
                <div>
                  <Link href={`/articles/${article.id}`}>{article.title}</Link>
                  <p>
                    {article.category.name}
                    {article.breaking ? " · ब्रेकिङ" : ""}
                    {article.featured ? " · मुख्य" : ""}
                  </p>
                </div>
              </div>
              <div>
                <Status value={article.status} />
              </div>
              <span>{article.author.name}</span>
              <time>{formatDate(article.updatedAt)}</time>
              <div className="article-actions">
                <Link href={`/articles/${article.id}`} title="सम्पादन">
                  <FontAwesomeIcon icon={faPenToSquare} />
                </Link>
                {article.status === "DRAFT" && (
                  <button
                    disabled={busy === article.id}
                    title="समीक्षामा पठाउनुहोस्"
                    onClick={() => void transition(article, "IN_REVIEW")}
                  >
                    <FontAwesomeIcon icon={faArrowRight} />
                  </button>
                )}
                {editorial && article.status === "APPROVED" && (
                  <button
                    disabled={busy === article.id}
                    title="प्रकाशित गर्नुहोस्"
                    onClick={() => void publish(article)}
                  >
                    <FontAwesomeIcon icon={faCheck} />
                  </button>
                )}
                <button
                  className="more-action"
                  title="थप कार्य"
                  onClick={() => setMenu(menu === article.id ? "" : article.id)}
                >
                  <FontAwesomeIcon icon={faEllipsis} />
                </button>
                {menu === article.id && (
                  <div className="article-menu">
                    <Link href={`/articles/${article.id}`}>सम्पादन गर्नुहोस्</Link>
                    {article.status === "DRAFT" && (
                      <button
                        onClick={() => void transition(article, "IN_REVIEW")}
                      >
                        समीक्षामा पठाउनुहोस्
                      </button>
                    )}
                    {editorial && article.status === "APPROVED" && (
                      <button onClick={() => void publish(article)}>
                        स्वीकृत र प्रकाशित
                      </button>
                    )}
                    {editorial && article.status === "PUBLISHED" && (
                      <button
                        onClick={() => void transition(article, "ARCHIVED")}
                      >
                        <FontAwesomeIcon icon={faArchive} /> अभिलेखमा राख्नुहोस्
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
          {!visible.length && (
            <div className="article-no-results">
              <b>{query ? "खोजअनुसार समाचार भेटिएन" : "यस स्थितिमा समाचार छैन"}</b>
              <span>फिल्टर परिवर्तन गर्नुहोस् वा नयाँ समाचार तयार गर्नुहोस्।</span>
            </div>
          )}
        </div>
      </section>
      <Pagination {...pagination} />
    </Shell>
  );
}
