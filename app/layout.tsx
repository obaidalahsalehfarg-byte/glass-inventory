"use client";
import "./globals.css";
import { I18nProvider, useI18n } from "./lib/i18n";

function HtmlWrapper({ children }: { children: React.ReactNode }) {
  const { lang, dir } = useI18n();
  return (
    <html lang={lang} dir={dir}>
      <head>
        <title>Glass Inventory — Admin</title>
        <meta name="description" content="Car Glass Inventory Management System" />
      </head>
      <body style={{ background: "#070D1A", color: "white", fontFamily: "system-ui, -apple-system, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <HtmlWrapper>{children}</HtmlWrapper>
    </I18nProvider>
  );
}
