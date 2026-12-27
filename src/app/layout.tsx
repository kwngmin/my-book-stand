import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { PressFeedback } from "@/components/PressFeedback";
import { I18nProvider } from "@/i18n/client";
import { getLocale, getMessages, getT } from "@/i18n/server";
import { TITLE_FONT_CSS } from "@/lib/fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const name = t("app.name");
  return { title: { default: name, template: `%s · ${name}` }, description: t("app.description") };
}

export const viewport: Viewport = {
  themeColor: "#171411",
  viewportFit: "cover",
};

/**
 * 고른 언어(쿠키)에 따라 html 의 lang 부터 달라지므로, 미리 그려 두는 것 없이 요청마다 처음부터 그 언어로 그린다.
 * 그래서 다른 사람의 언어로 그린 화면이 캐시에서 나갈 일이 없다. 쿠키만 읽으면 머리(head)와 스크립트는 바로 나간다
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <Document>{children}</Document>
    </Suspense>
  );
}

async function Document({ children }: { children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return (
    <html lang={locale} className="dark">
      <body>
        <I18nProvider locale={locale} messages={messages}>
          {children}
        </I18nProvider>
        <PressFeedback />
        {/* 제목 글꼴의 목록. 머리에 두면 첫 화면이 이것을 기다리므로 맨 끝에 둔다 */}
        <link rel="stylesheet" href={TITLE_FONT_CSS} />
      </body>
    </html>
  );
}
