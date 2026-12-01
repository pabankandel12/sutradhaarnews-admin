"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

type SelectOption = { value: string; label: string };

type DialogField =
  | {
      type: "text" | "textarea";
      label: string;
      value: string;
      onChange: (value: string) => void;
      placeholder?: string;
      required?: boolean;
    }
  | {
      type: "select";
      label: string;
      value: string;
      onChange: (value: string) => void;
      options: SelectOption[];
    };

export function AdminDialog({
  open,
  title,
  submitLabel,
  fields,
  children,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  submitLabel: string;
  fields: DialogField[];
  children?: ReactNode;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
}) {
  const dialog = useRef<HTMLFormElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
      if (event.key !== "Tab" || !dialog.current) return;
      const focusable = dialog.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href]",
      );
      if (!focusable.length) return;
      const first = focusable[0],
        last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);
  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "अनुरोध पूरा भएन");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <form
        ref={dialog}
        className="admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="dialog-heading">
          <h3 id="admin-dialog-title">{title}</h3>
          <button
            ref={closeButton}
            className="dialog-close"
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
        <div className="dialog-fields">
          {fields.map((field) => {
            if (field.type === "select") {
              return (
                <label key={field.label}>
                  <span>{field.label}</span>
                  <select
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                  >
                    {field.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            }

            return (
              <label key={field.label}>
                <span>{field.label}</span>
                {field.type === "textarea" ? (
                  <textarea
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                    placeholder={field.placeholder}
                    rows={4}
                    required={field.required}
                  />
                ) : (
                  <input
                    type="text"
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                  />
                )}
              </label>
            );
          })}
        </div>

        {children}

        <div className="dialog-actions">
          <button
            className="secondary-btn"
            type="button"
            disabled={submitting}
            onClick={onClose}
          >
            रद्द गर्नुहोस्
          </button>
          <button className="primary-btn" disabled={submitting} type="submit">
            {submitting ? "सुरक्षित हुँदैछ…" : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
