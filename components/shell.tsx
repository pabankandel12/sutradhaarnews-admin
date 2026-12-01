"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRightFromBracket,
  faBars,
  faCircleUser,
} from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { canAccessPath, homeForRole, type AdminRole } from "@/lib/navigation";
import { Sidebar } from "./sidebar";
import { LanguageSwitcher, useLanguage } from "./language-provider";
type Me = { role: string; email: string; name?: string };

export function Shell({
  children,
  title,
  action,
}: {
  children: React.ReactNode;
  title: string;
  action?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, pageTitle } = useLanguage();
  const [user, setUser] = useState<Me | null>(null);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!localStorage.getItem("sutradhaar_admin_token")) {
      router.replace("/login");
      return;
    }
    const controller = new AbortController();
    setUnavailable(false);
    api<Me>("/auth/me", { signal: controller.signal, silent: true })
      .then((me) => {
        if (controller.signal.aborted) return;
        if (
          me.role === "READER" ||
          !["REPORTER", "EDITOR", "ADMIN", "AD_MANAGER"].includes(me.role)
        ) {
          localStorage.removeItem("sutradhaar_admin_token");
          router.replace("/login");
          return;
        }
        setUser(me);
        if (!canAccessPath(me.role, pathname))
          router.replace(homeForRole(me.role));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          localStorage.removeItem("sutradhaar_admin_token");
          router.replace("/login");
        } else {
          setUser(null);
          setUnavailable(true);
        }
      });
    return () => controller.abort();
  }, [pathname, router, attempt]);

  const signOut = () => {
    localStorage.removeItem("sutradhaar_admin_token");
    router.push("/login");
  };
  if (unavailable)
    return (
      <main className="auth-loading">
        <section className="editor-card">
          <h1>न्युजरुम जडान हुन सकेन</h1>
          <p>तपाईंको सत्र सुरक्षित छ। केही समयपछि पुनः प्रयास गर्नुहोस्।</p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setAttempt((value) => value + 1)}
          >
            पुनः प्रयास गर्नुहोस्
          </button>
        </section>
      </main>
    );
  if (!user || !canAccessPath(user.role, pathname))
    return (
      <div className="auth-loading" aria-live="polite">
        {t("authenticating")}
      </div>
    );
  const displayName = user.name || user.email.split("@")[0];

  return (
    <div className="admin-shell">
      <Sidebar
        role={user.role as AdminRole}
        open={navigationOpen}
        onClose={() => setNavigationOpen(false)}
      />
      <div className="admin-main">
        <header className="topbar">
          <button
            className="menu-toggle"
            type="button"
            aria-label="मेनु खोल्नुहोस्"
            onClick={() => setNavigationOpen(true)}
          >
            <FontAwesomeIcon icon={faBars} />
          </button>
          <div className="workspace-name">
            <span>{t("newsroom")}</span>
            <b>{pageTitle(title)}</b>
          </div>
          <div className="topbar-actions">
            <LanguageSwitcher />
            <div className="account-summary">
              <FontAwesomeIcon icon={faCircleUser} />
              <div>
                <strong>{displayName}</strong>
                <small>{user.role}</small>
              </div>
            </div>
            <button
              className="logout-button"
              type="button"
              onClick={signOut}
              title={t("signOut")}
              aria-label={t("signOut")}
            >
              <FontAwesomeIcon icon={faArrowRightFromBracket} />
              <span>{t("signOut")}</span>
            </button>
          </div>
        </header>
        <main className="admin-content">
          <div className="page-title">
            <div>
              <p>{t("newsroom")}</p>
              <h1>{pageTitle(title)}</h1>
            </div>
            {action && <div className="page-action">{action}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
