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
    const token = localStorage.getItem("sutradhaar_admin_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    // Ignore outdated checks rather than aborting fetch during route cleanup.
    // A late response must not affect a new session or redirect another route.
    let active = true;
    const isCurrent = () =>
      active && localStorage.getItem("sutradhaar_admin_token") === token;
    setUnavailable(false);
    api<Me>("/auth/me", { silent: true, signal: AbortSignal.timeout(30_000) })
      .then((me) => {
        if (!isCurrent()) return;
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
        if (!isCurrent()) return;
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          localStorage.removeItem("sutradhaar_admin_token");
          router.replace("/login");
        } else {
          setUser(null);
          setUnavailable(true);
        }
      });
    return () => {
      active = false;
    };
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
