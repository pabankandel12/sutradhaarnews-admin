"use client";

import { useEffect, useState } from "react";
import type { ToastEvent } from "@/lib/toast";

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastEvent[]>([]);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const receive = (event: Event) => {
      const item = (event as CustomEvent<ToastEvent>).detail;
      setItems((current) =>
        [
          ...current.filter((value) => value.message !== item.message),
          item,
        ].slice(-4),
      );
      const timer = setTimeout(
        () => {
          setItems((current) =>
            current.filter((value) => value.id !== item.id),
          );
          timers.delete(timer);
        },
        item.kind === "error" ? 9000 : 5000,
      );
      timers.add(timer);
    };
    window.addEventListener("newsroom:toast", receive);
    return () => {
      window.removeEventListener("newsroom:toast", receive);
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <>
      {children}
      <section className="toast-stack" aria-label="Notifications">
        {items.map((item) => (
          <div
            key={item.id}
            className={`toast toast-${item.kind}`}
            role={item.kind === "error" ? "alert" : "status"}
          >
            <span className="toast-symbol" aria-hidden>
              {item.kind === "success" ? "✓" : "!"}
            </span>
            <span>{item.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() =>
                setItems((current) =>
                  current.filter((value) => value.id !== item.id),
                )
              }
            >
              ×
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
