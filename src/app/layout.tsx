import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { barColor, DEFAULT_MODE, isColorMode, MODE_COOKIE, schemeOf } from "@/components/color-mode";
import { ColorModeWatch } from "@/components/ColorModeWatch";
import { PressFeedback } from "@/components/PressFeedback";
import { Splash } from "@/components/Splash";
import { I18nProvider } from "@/i18n/client";
import { getLocale, getMessages, getT } from "@/i18n/server";
import { hasLoginCookie } from "@/lib/auth/login-cookie";
import { TITLE_FONT_CSS } from "@/lib/fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const name = t("app.name");
  return { title: { default: name, template: `%s · ${name}` }, description: t("app.description") };
}

export const viewport: Viewport = {
  viewportFit: "cover",
};

/**
 * 고른 언어(쿠키)에 따라 html 의 lang 부터 달라지므로, 미리 그려 두는 것 없이 요청마다 처음부터 그 언어로 그린다.
 * 그래서 다른 사람의 언어로 그린 화면이 캐시에서 나갈 일이 없다. 쿠키만 읽으면 머리(head)와 스크립트는 바로 나간다.
 * 화면 모드도 같은 쿠키에서 읽어 html 에 적는다. 첫 그림부터 그 색이고, 색을 정하는 스크립트가 따로 없다
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <Document>{children}</Document>
    </Suspense>
  );
}

async function Document({ children }: { children: ReactNode }) {
  const [locale, messages, jar] = await Promise.all([getLocale(), getMessages(), cookies()]);
  const chosen = jar.get(MODE_COOKIE)?.value;
  const mode = isColorMode(chosen) ? chosen : DEFAULT_MODE;
  return (
    // data-splash 는 Splash 의 스크립트가 붙기 전에 적는다
    <html lang={locale} data-theme={mode} suppressHydrationWarning>
      <head>
        {/* viewport 에 두면 화면을 옮길 때마다 미리 받아 둔 옛 값으로 되돌아간다. 바꾸는 것은 color-mode.ts 가 한다 */}
        <meta name="color-scheme" content={schemeOf(mode)} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={barColor(mode, "dark")} />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={barColor(mode, "light")} />
      </head>
      <body>
        {/* 로그인하지 않은 사람의 화면에는 미리 준비할 것이 없다 */}
        {hasLoginCookie(jar.getAll()) && <Splash />}
        <I18nProvider locale={locale} messages={messages}>
          {children}
        </I18nProvider>
        <PressFeedback />
        <ColorModeWatch />
        {/* 제목 글꼴의 목록. 머리에 두면 첫 화면이 이것을 기다리므로 맨 끝에 둔다 */}
        <link rel="stylesheet" href={TITLE_FONT_CSS} />
      </body>
    </html>
  );
}
