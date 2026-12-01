"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./language-provider";

export function usePagination<T>(items: T[], resetKey = "") {
  const [state, setState] = useState({ page: 1, size: 10, resetKey });
  useEffect(() => {
    setState((current) =>
      current.resetKey === resetKey
        ? current
        : { ...current, page: 1, resetKey },
    );
  }, [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / state.size));
  const page = resetKey !== state.resetKey ? 1 : Math.min(state.page, pages);
  return {
    items: items.slice((page - 1) * state.size, page * state.size),
    total: items.length,
    page,
    pageSize: state.size,
    onPageChange: (next: number) =>
      setState({
        ...state,
        resetKey,
        page: Math.min(pages, Math.max(1, next)),
      }),
    onPageSizeChange: (size: number) => setState({ page: 1, size, resetKey }),
  };
}

export function Pagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const { locale } = useLanguage();
  const en = locale === "en";
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav
      className="list-pagination"
      aria-label={en ? "Pagination" : "पृष्ठ नेभिगेसन"}
    >
      <label>
        {en ? "Rows" : "प्रति पृष्ठ"}
        <select
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
        >
          {[10, 20, 50].map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <span>
        {total ? (page - 1) * pageSize + 1 : 0}–
        {Math.min(page * pageSize, total)} / {total}
      </span>
      <div>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          {en ? "Previous" : "अघिल्लो"}
        </button>
        <span aria-live="polite">
          {page} / {pages}
        </span>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        >
          {en ? "Next" : "अर्को"}
        </button>
      </div>
    </nav>
  );
}
