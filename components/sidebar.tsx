"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faXmark } from "@fortawesome/free-solid-svg-icons";
import { navigation, type AdminRole } from "@/lib/navigation";
import { useLanguage } from "./language-provider";

export function Sidebar({
  role,
  open,
  onClose,
}: {
  role: AdminRole;
  open: boolean;
  onClose: () => void;
}) {
  const path = usePathname();
  const { t } = useLanguage();
  const items = navigation.filter((item) => item.roles.includes(role));
  const activeHref = items
    .filter(
      (item) =>
        path === item.href ||
        (item.href !== "/" && path.startsWith(`${item.href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      <button
        className={`sidebar-backdrop ${open ? "is-open" : ""}`}
        aria-label="मेनु बन्द गर्नुहोस्"
        onClick={onClose}
      />
      <aside
        className={`sidebar ${open ? "is-open" : ""}`}
        aria-label="न्युजरुम नेभिगेसन"
      >
        <div className="sidebar-brand-row">
          <Link
            className="admin-logo"
            href={role === "AD_MANAGER" ? "/ads" : "/"}
            aria-label={t("newsroom")}
            onClick={onClose}
          >
            <img src="/logo.png" alt="सूत्रधार न्यूज" />
            <div>
              <strong>{t("editorialDesk")}</strong>
              <span>NEWSROOM CMS</span>
            </div>
          </Link>
          <button
            className="sidebar-close"
            type="button"
            aria-label="मेनु बन्द गर्नुहोस्"
            onClick={onClose}
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
        <nav>
          <p className="sidebar-label">कार्यस्थान</p>
          {items.map((item) => (
            <Link
              className={activeHref === item.href ? "active" : ""}
              aria-current={activeHref === item.href ? "page" : undefined}
              href={item.href}
              key={item.href}
              onClick={onClose}
            >
              <FontAwesomeIcon icon={item.icon} />
              <span>{t(item.key)}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <FontAwesomeIcon icon={faCircleCheck} />
          <div>
            <strong>सिस्टम तयार छ</strong>
            <span>सम्पादकीय सेवा सक्रिय</span>
          </div>
        </div>
      </aside>
    </>
  );
}
