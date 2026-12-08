"use client";
import { toast } from "@/lib/toast";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faCheck,
  faEye,
  faPenToSquare,
  faPaperPlane,
} from "@fortawesome/free-solid-svg-icons";
import { AdminDialog } from "@/components/admin-dialog";
import { Shell } from "@/components/shell";
import { Status } from "@/components/status";
import { api, ApiError } from "@/lib/api";
import { isSafeUrl, safeRichHtml } from "@/lib/rich-html";
import "../review-fixes.css";

type Article = {
  id: string;
  title: string;
  status: string;
  excerpt?: string | null;
  updatedAt: string;
  author: { name: string; avatarUrl?: string | null };
  category: { name: string };
  featuredImage?: { url?: string; deliveryUrl?: string } | null;
  content?: { text?: string; html?: string } | null;
  tags?: { id: string; name: string }[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  allowComments?: boolean;
  videoUrl?: string | null;
};
type Decision = {
  article: Article;
  status: "APPROVED" | "CHANGES_REQUESTED" | "PUBLISHED";
};
const nepaliDate = (value: string) =>
  new Intl.DateTimeFormat("ne-NP", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

export default function Review() {
  return (
    <Shell title="सम्पादकीय समीक्षा">
      <ReviewWorkspace />
    </Shell>
  );
}

function ReviewWorkspace() {
  const [items, setItems] = useState<Article[]>([]);
  const [selected, setSelected] = useState<Article | null>(null);
  const [busyId, setBusyId] = useState("");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [queueState, setQueueState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [previewState, setPreviewState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const requestVersion = useRef(0);
  const queueVersion = useRef(0);
  const preview = useRef<HTMLElement>(null);
  const load = async () => {
    const version = ++queueVersion.current;
    setQueueState("loading");
    try {
      const next = await api<Article[]>("/articles?status=IN_REVIEW", {
        silent: true,
        signal: AbortSignal.timeout(30_000),
      });
      if (version === queueVersion.current) {
        setItems(next);
        setQueueState("ready");
      }
    } catch {
      if (version === queueVersion.current) setQueueState("error");
    }
  };
  useEffect(() => {
    void load();
    return () => {
      requestVersion.current++;
      queueVersion.current++;
    };
  }, []);

  const choose = async (article: Article) => {
    const version = ++requestVersion.current;
    setSelected(article);
    setPreviewState("loading");
    if (window.matchMedia("(max-width: 1050px)").matches)
      preview.current?.scrollIntoView({ block: "start" });
    try {
      const detail = await api<Article>(`/articles/${article.id}`, {
        silent: true,
        signal: AbortSignal.timeout(30_000),
      });
      if (version === requestVersion.current) {
        setSelected(detail);
        setPreviewState("ready");
      }
    } catch {
      if (version === requestVersion.current) setPreviewState("error");
    }
  };
  const submitDecision = async () => {
    if (
      !decision ||
      busyId ||
      previewState !== "ready" ||
      (decision.status === "CHANGES_REQUESTED" && !decisionNote.trim())
    )
      return;
    setBusyId(decision.article.id);
    try {
      await api(
        `/articles/${decision.article.id}/${decision.status === "PUBLISHED" ? "publish" : "transition"}`,
        {
          method: "POST",
          body: JSON.stringify({
            status:
              decision.status === "PUBLISHED" ? undefined : decision.status,
            expectedUpdatedAt: decision.article.updatedAt,
            note: decisionNote.trim() || undefined,
          }),
        },
      );
      toast.success(
        decision.status === "PUBLISHED"
          ? "समाचार स्वीकृत र प्रकाशित भयो।"
          : decision.status === "APPROVED"
            ? "समाचार स्वीकृत भयो। अब प्रकाशित वा समय तालिका बनाउन सकिन्छ।"
            : "सुधारका लागि प्रतिक्रिया सहित फिर्ता पठाइयो।",
      );
      setDecision(null);
      setDecisionNote("");
      setSelected(null);
      await load();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setDecision(null);
        setPreviewState("error");
        void load();
      }
    } finally {
      setBusyId("");
    }
  };
  const image =
    selected?.featuredImage?.deliveryUrl || selected?.featuredImage?.url;
  const richCopy =
    previewState === "ready" && selected?.content?.html
      ? safeRichHtml(selected.content.html)
      : "";
  const canDecide =
    previewState === "ready" && selected?.status === "IN_REVIEW" && !busyId;

  return (
    <>
      <div className="review-workspace">
        <section
          className="panel review-queue"
          aria-label="समीक्षाको पर्खाइमा रहेका समाचार"
        >
          <div className="panel-head">
            <div>
              <h2>समीक्षा डेस्क</h2>
              <p>{items.length} समाचार निर्णयको पर्खाइमा</p>
            </div>
            <span className="queue-count">{items.length}</span>
          </div>
          <div className="review-queue-items">
            {items.map((article) => (
              <button
                className={`review-queue-item ${selected?.id === article.id ? "selected" : ""}`}
                key={article.id}
                disabled={Boolean(busyId)}
                aria-pressed={selected?.id === article.id}
                onClick={() => void choose(article)}
              >
                <Status value={article.status} />
                <h3>{article.title}</h3>
                <p>
                  {article.category.name} · {article.author.name}
                </p>
                <time>{nepaliDate(article.updatedAt)}</time>
              </button>
            ))}
            {queueState === "loading" && (
              <p className="review-empty" role="status">
                समीक्षा सूची लोड हुँदैछ…
              </p>
            )}
            {queueState === "error" && (
              <div className="review-empty">
                <p role="alert">समीक्षा सूची लोड भएन।</p>
                <button
                  className="secondary-btn"
                  type="button"
                  onClick={() => void load()}
                >
                  पुनः प्रयास गर्नुहोस्
                </button>
              </div>
            )}
            {queueState === "ready" && !items.length && (
              <div className="review-empty">
                <FontAwesomeIcon icon={faCheck} />
                <b>समीक्षा सूची खाली छ</b>
                <span>नयाँ समाचार आएपछि यहाँ देखिनेछ।</span>
              </div>
            )}
          </div>
        </section>
        <section
          className="panel review-preview"
          ref={preview}
          aria-busy={Boolean(selected && previewState === "loading")}
        >
          {!selected ? (
            <div className="review-placeholder">
              <FontAwesomeIcon icon={faEye} />
              <h2>समीक्षाका लागि समाचार छान्नुहोस्</h2>
              <p>
                यहाँ सामग्री, तस्बिर, SEO विवरण र सम्पादकीय निर्णय एकै ठाउँमा
                हेर्न सकिन्छ।
              </p>
            </div>
          ) : (
            <>
              <header className="review-preview-head">
                <div>
                  <Status value={selected.status} />
                  <p>
                    {selected.category.name} · {nepaliDate(selected.updatedAt)}
                  </p>
                </div>
                <Link
                  href={`/articles/${selected.id}`}
                  className="secondary-btn"
                >
                  <FontAwesomeIcon icon={faPenToSquare} /> सम्पादन
                </Link>
              </header>
              <div className="review-preview-body">
                <h2>{selected.title}</h2>
                {selected.excerpt && (
                  <p className="review-excerpt">{selected.excerpt}</p>
                )}
                <div className="review-author">
                  <span>{selected.author.name.slice(0, 1)}</span>
                  <div>
                    <b>{selected.author.name}</b>
                    <small>लेखक · {nepaliDate(selected.updatedAt)}</small>
                  </div>
                </div>
                {image && <img className="review-cover" src={image} alt="" />}
                {previewState === "ready" &&
                  selected.videoUrl &&
                  isSafeUrl(selected.videoUrl) && (
                    <p>
                      <a
                        className="secondary-btn"
                        href={selected.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        भिडियो खोल्नुहोस्
                      </a>
                    </p>
                  )}
                {previewState === "loading" ? (
                  <p role="status">समाचारको विवरण लोड हुँदैछ…</p>
                ) : previewState === "error" ? (
                  <div role="alert">
                    <p>
                      पूर्वावलोकन अद्यावधिक छैन। निर्णय गर्नुअघि पुनः लोड
                      गर्नुहोस्।
                    </p>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => void choose(selected)}
                    >
                      पूर्वावलोकन पुनः लोड गर्नुहोस्
                    </button>
                  </div>
                ) : richCopy ? (
                  <div
                    className="review-copy review-rich-copy"
                    dangerouslySetInnerHTML={{ __html: richCopy }}
                  />
                ) : (
                  <div className="review-copy">
                    {selected.content?.text || "समाचार सामग्री उपलब्ध छैन।"}
                  </div>
                )}
                <div className="review-meta-grid">
                  <div>
                    <small>SEO शीर्षक</small>
                    <b>{selected.seoTitle || "थपिएको छैन"}</b>
                  </div>
                  <div>
                    <small>SEO विवरण</small>
                    <b>{selected.seoDescription || "थपिएको छैन"}</b>
                  </div>
                  <div>
                    <small>ट्याग</small>
                    <b>
                      {selected.tags?.map((tag) => tag.name).join(", ") ||
                        "ट्याग छैन"}
                    </b>
                  </div>
                  <div>
                    <small>टिप्पणी</small>
                    <b>{selected.allowComments ? "खुला" : "बन्द"}</b>
                  </div>
                </div>
              </div>
              <footer className="review-decision-bar">
                <button
                  className="secondary-btn"
                  disabled={!canDecide}
                  onClick={() => {
                    setDecision({
                      article: selected,
                      status: "CHANGES_REQUESTED",
                    });
                    setDecisionNote("");
                  }}
                >
                  <FontAwesomeIcon icon={faArrowLeft} /> सुधारका लागि फिर्ता
                </button>
                <div>
                  <button
                    className="secondary-btn"
                    disabled={!canDecide}
                    onClick={() => {
                      setDecision({ article: selected, status: "APPROVED" });
                      setDecisionNote("");
                    }}
                  >
                    <FontAwesomeIcon icon={faCheck} /> स्वीकृत
                  </button>
                  <button
                    className="primary-btn"
                    disabled={!canDecide}
                    onClick={() => {
                      setDecisionNote("");
                      setDecision({ article: selected, status: "PUBLISHED" });
                    }}
                  >
                    <FontAwesomeIcon icon={faPaperPlane} /> स्वीकृत र प्रकाशित
                  </button>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>
      <AdminDialog
        open={Boolean(decision)}
        title={
          decision?.status === "PUBLISHED"
            ? "समाचार प्रकाशित गर्ने?"
            : decision?.status === "CHANGES_REQUESTED"
              ? "सुधारका लागि फिर्ता पठाउनुहोस्"
              : "समाचार स्वीकृत गर्नुहोस्"
        }
        submitLabel={
          decision?.status === "PUBLISHED"
            ? "प्रकाशित गर्नुहोस्"
            : decision?.status === "CHANGES_REQUESTED"
              ? "प्रतिक्रिया पठाउनुहोस्"
              : "स्वीकृत गर्नुहोस्"
        }
        onClose={() => setDecision(null)}
        onSubmit={submitDecision}
        fields={
          decision?.status === "CHANGES_REQUESTED"
            ? [
                {
                  type: "textarea",
                  label: "सुधारको कारण",
                  value: decisionNote,
                  onChange: setDecisionNote,
                  placeholder:
                    "लेखकले सुधार गर्नुपर्ने विषय स्पष्ट लेख्नुहोस्…",
                  required: true,
                },
              ]
            : []
        }
      >
        {decision?.status === "PUBLISHED" && (
          <p className="dialog-copy">
            “{decision.article.title}” सार्वजनिक वेबसाइटमा प्रकाशित हुनेछ।
          </p>
        )}
        {decision?.status === "APPROVED" && (
          <p className="dialog-copy">
            यो समाचार सम्पादकीय रूपमा स्वीकृत हुनेछ। प्रकाशन समय चाहिएको भए
            स्वीकृत भएपछि समाचार सम्पादनबाट तालिका बनाउन सकिन्छ।
          </p>
        )}
      </AdminDialog>
    </>
  );
}
