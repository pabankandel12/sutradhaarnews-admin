import type { Metadata } from "next";
import "./globals.css";
import "./editor.css";
import "./newsroom.css";
import "./language.css";
import "./foundation.css";
import { LanguageProvider } from "@/components/language-provider";
import { ToastProvider } from "@/components/toast-provider";
import "./workspace.css";
export const metadata: Metadata = {
  title: "सूत्रधार न्युजरुम",
  description: "सूत्रधार न्यूज सम्पादकीय व्यवस्थापन",
  icons: {
    icon: [{ url: "/logo.png", type: "image/png" }],
    shortcut: ["/logo.png"],
    apple: [{ url: "/logo.png", type: "image/png" }],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ne">
      <body>
        <LanguageProvider>
          <ToastProvider>{children}</ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
