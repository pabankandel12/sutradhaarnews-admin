"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faImage,
  faMagnifyingGlass,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { api } from "@/lib/api";

export type LibraryMedia = {
  id: string;
  type: "IMAGE" | "VIDEO";
  title?: string | null;
  key: string;
  deliveryUrl: string;
  url?: string;
  createdAt: string;
};

export function MediaPicker({
  selectedId = "",
  onSelect,
  onSelectMany,
  labels,
}: {
  selectedId?: string;
  onSelect?: (media: LibraryMedia) => void;
  onSelectMany?: (media: LibraryMedia[]) => void;
  labels?: { trigger: string; heading: string; confirm: string };
}) {
  const [selected, setSelected] = useState<LibraryMedia[]>([]);
  const dialog = useRef<HTMLElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false),
    [items, setItems] = useState<LibraryMedia[]>([]),
    [query, setQuery] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    api<LibraryMedia[]>("/media")
      .then((items) => {
        if (active) setItems(items);
      })
      .catch(
        (reason) =>
          active &&
          setError(reason instanceof Error ? reason.message : "मिडिया लोड भएन"),
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const nodes = dialog.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input",
      );
      if (!nodes?.length) return;
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("keydown", keydown);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open]);
  const images = useMemo(
    () =>
      items.filter(
        (item) =>
          item.type === "IMAGE" &&
          `${item.title || ""} ${item.key}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [items, query],
  );
  return (
    <>
      <button
        type="button"
        className="secondary-btn full"
        onClick={() => {
          setSelected([]);
          setOpen(true);
        }}
      >
        <FontAwesomeIcon icon={faImage} />{" "}
        {labels?.trigger || (onSelectMany ? "लेखका लागि तस्बिर छान्नुहोस्" : "पुस्तकालयबाट छान्नुहोस्")}
      </button>
      {open && (
        <div className="dialog-backdrop" onMouseDown={() => setOpen(false)}>
          <section
            ref={dialog}
            className="media-picker"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <p>मिडिया पुस्तकालय</p>
                <h3 id={titleId}>
                  {labels?.heading || (onSelectMany ? "समाचारमा राख्ने तस्बिरहरू" : "मुख्य तस्बिर छान्नुहोस्")}
                </h3>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="बन्द गर्नुहोस्"
                onClick={() => setOpen(false)}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </header>
            <div className="media-picker-search">
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="तस्बिर खोज्नुहोस्"
              />
            </div>
            {loading ? (
              <p className="media-picker-note">मिडिया लोड हुँदैछ…</p>
            ) : error ? (
              <p className="media-picker-note error">{error}</p>
            ) : (
              <div className="media-picker-grid">
                {images.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    aria-label={item.title || item.key.split("/").pop() || "तस्बिर"}
                    className={
                      (
                        onSelectMany
                          ? selected.some((value) => value.id === item.id)
                          : selectedId === item.id
                      )
                        ? "selected"
                        : ""
                    }
                    aria-pressed={
                      onSelectMany
                        ? selected.some((value) => value.id === item.id)
                        : selectedId === item.id
                    }
                    onClick={() => {
                      if (onSelectMany)
                        setSelected((current) =>
                          current.some((value) => value.id === item.id)
                            ? current.filter((value) => value.id !== item.id)
                            : [...current, item],
                        );
                      else {
                        onSelect?.(item);
                        setOpen(false);
                      }
                    }}
                  >
                    <img src={item.deliveryUrl || item.url} alt={item.title || ""} />
                    <span>{item.title || item.key.split("/").pop()}</span>
                  </button>
                ))}
                {!images.length && (
                  <p className="media-picker-note">
                    छान्न मिल्ने तस्बिर भेटिएन। नयाँ तस्बिर अपलोड गर्नुहोस्।
                  </p>
                )}
              </div>
            )}
            {onSelectMany && (
              <footer className="media-picker-footer">
                <span>{selected.length} तस्बिर चयन गरिएको</span>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={!selected.length || loading}
                  onClick={() => {
                    onSelectMany(selected);
                    setOpen(false);
                  }}
                >
                  {labels?.confirm || "लेखमा थप्नुहोस्"}
                </button>
              </footer>
            )}
          </section>
        </div>
      )}
    </>
  );
}
