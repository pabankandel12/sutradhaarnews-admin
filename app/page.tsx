"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faEye,
  faFileCircleCheck,
  faFilePen,
  faNewspaper,
  faPen,
} from "@fortawesome/free-solid-svg-icons";
import { Shell } from "@/components/shell";
import { Status } from "@/components/status";
import { api } from "@/lib/api";
type Article = {
  id: string;
  title: string;
  status: string;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  author: { name: string };
  category: { name: string };
};
export default function Dashboard() {
  const [articles, setArticles] = useState<Article[]>([]);
  useEffect(() => {
    api<Article[]>("/articles")
      .then(setArticles)
      .catch(() => {});
  }, []);
  const review = articles.filter((x) => x.status === "IN_REVIEW").length;
  const today = new Date().toDateString();
  const publishedToday = articles.filter(
    (x) =>
      x.status === "PUBLISHED" &&
      new Date(x.updatedAt).toDateString() === today,
  ).length;
  const views = articles.reduce((sum, x) => sum + x.viewCount, 0);
  return (
    <Shell
      title="ड्यासबोर्ड"
      action={
        <Link className="primary-btn" href="/articles/new">
          <FontAwesomeIcon icon={faPen} /> नयाँ समाचार
        </Link>
      }
    >
      <div className="stats">
        <article>
          <i className="blue">
            <FontAwesomeIcon icon={faNewspaper} />
          </i>
          <div>
            <span>कुल समाचार</span>
            <strong>{articles.length}</strong>
            <small>Neon बाट प्रत्यक्ष</small>
          </div>
        </article>
        <article>
          <i className="orange">
            <FontAwesomeIcon icon={faFilePen} />
          </i>
          <div>
            <span>समीक्षामा</span>
            <strong>{review}</strong>
            <small>सम्पादकीय पर्खाइ</small>
          </div>
        </article>
        <article>
          <i className="green">
            <FontAwesomeIcon icon={faFileCircleCheck} />
          </i>
          <div>
            <span>आज प्रकाशित</span>
            <strong>{publishedToday}</strong>
            <small>स्वीकृत समाचार</small>
          </div>
        </article>
        <article>
          <i className="purple">
            <FontAwesomeIcon icon={faEye} />
          </i>
          <div>
            <span>कुल भ्यु</span>
            <strong>{views.toLocaleString("ne-NP")}</strong>
            <small>सबै प्रकाशित सामग्री</small>
          </div>
        </article>
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>हालका समाचार</h2>
            <p>पछिल्लो सम्पादकीय गतिविधि</p>
          </div>
          <Link href="/articles">
            सबै हेर्नुहोस् <FontAwesomeIcon icon={faArrowRight} />
          </Link>
        </div>
        <div className="admin-table">
          <div className="table-row table-head">
            <span>समाचार</span>
            <span>लेखक</span>
            <span>स्थिति</span>
            <span>अद्यावधिक</span>
          </div>
          {articles.slice(0, 8).map((a) => (
            <div className="table-row" key={a.id}>
              <span>
                <b>{a.title}</b>
                <small>{a.category.name}</small>
              </span>
              <span>{a.author.name}</span>
              <span>
                <Status value={a.status} />
              </span>
              <span>{new Date(a.updatedAt).toLocaleDateString("ne-NP")}</span>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
