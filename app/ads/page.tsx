"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { Pagination, usePagination } from "@/components/pagination";
import { api } from "@/lib/api";
import { campaignStatus, placementName, type Ad } from "@/lib/ads";
import { toast } from "@/lib/toast";
import styles from "./ads.module.css";

export default function AdsPage() {
  return (
    <Shell
      title="विज्ञापन व्यवस्थापन"
      action={
        <Link href="/ads/new" className="primary-btn">
          + नयाँ विज्ञापन
        </Link>
      }
    >
      <AdsWorkspace />
    </Shell>
  );
}

function AdsWorkspace() {
  const [items, setItems] = useState<Ad[]>([]);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"loading" | "failed" | "ready">("loading");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<string>();
  const pagination = usePagination(
    items.filter((ad) =>
      [ad.name, placementName(ad.placement), campaignStatus(ad)]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
    ),
    query,
  );

  useEffect(() => {
    const controller = new AbortController();
    void api<Ad[]>("/ads", { signal: controller.signal, silent: true })
      .then((ads) => {
        if (!controller.signal.aborted) {
          setItems(ads);
          setState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("failed");
      });
    return () => controller.abort();
  }, [attempt]);

  async function toggle(ad: Ad) {
    if (pending) return;
    setPending(ad.id);
    try {
      const status = ad.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
      const updated = await api<Ad>("/ads/" + ad.id, {
        method: "PATCH",
        silent: true,
        body: JSON.stringify({ status }),
      });
      setItems((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        status === "PAUSED"
          ? "विज्ञापन रोकियो।"
          : "विज्ञापनको अवस्था अपडेट भयो।",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "विज्ञापनको अवस्था अपडेट भएन।",
      );
    } finally {
      setPending(undefined);
    }
  }

  return (
    <section
      className={"panel " + styles.listPanel}
      aria-labelledby="campaigns"
    >
      <div className="panel-head">
        <div>
          <h2 id="campaigns">विज्ञापन अभियानहरू</h2>
          <p>ब्यानर, स्थान, तालिका र प्रकाशन स्थिति व्यवस्थापन गर्नुहोस्।</p>
        </div>
        <span className={styles.count}>{items.length} अभियान</span>
      </div>
      {state === "loading" ? (
        <p className={styles.notice} role="status">
          विज्ञापन लोड हुँदैछ…
        </p>
      ) : state === "failed" ? (
        <div className={styles.notice} role="alert">
          <p>विज्ञापन लोड हुन सकेन।</p>
          <button
            className="secondary-btn"
            onClick={() => {
              setState("loading");
              setAttempt((i) => i + 1);
            }}
          >
            पुनः प्रयास गर्नुहोस्
          </button>
        </div>
      ) : (
        <>
          <div className={styles.listTools}>
            <input
              aria-label="अभियान खोज्नुहोस्"
              placeholder="नाम, स्थान वा स्थिति खोज्नुहोस्"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {pagination.total ? (
            <>
              <ul className={styles.list}>
                {pagination.items.map((ad) => (
                  <li key={ad.id}>
                    <div className={styles.thumb}>
                      {ad.imageUrl ? (
                        <img src={ad.imageUrl} alt="" loading="lazy" />
                      ) : (
                        "AD"
                      )}
                    </div>
                    <div className={styles.itemText}>
                      <h3>{ad.name}</h3>
                      <p>
                        {placementName(ad.placement)} <span>·</span>{" "}
                        {campaignStatus(ad)}
                      </p>
                    </div>
                    <div className={styles.actions}>
                      <Link href={"/ads/" + ad.id} className="secondary-btn">
                        सम्पादन
                      </Link>
                      <button
                        className="secondary-btn"
                        disabled={
                          Boolean(pending) ||
                          (ad.status !== "ACTIVE" &&
                            (!ad.imageUrl ||
                              (!!ad.endsAt &&
                                Date.parse(ad.endsAt) <= Date.now())))
                        }
                        onClick={() => void toggle(ad)}
                      >
                        {pending === ad.id
                          ? "सुरक्षित हुँदैछ…"
                          : ad.status === "ACTIVE"
                            ? "रोक्नुहोस्"
                            : "सक्रिय गर्नुहोस्"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination {...pagination} />
            </>
          ) : (
            <p className={styles.notice}>
              {query
                ? "खोजसँग मिल्ने अभियान छैन।"
                : "अहिलेसम्म कुनै विज्ञापन अभियान छैन।"}
            </p>
          )}
        </>
      )}
    </section>
  );
}
