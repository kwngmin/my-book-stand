import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TITLE_FONT_CSS } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "마이북스탠드", template: "%s · 마이북스탠드" },
  description: "읽은 책을 연도별로 꽂아 두는 나만의 책장",
};

export const viewport: Viewport = {
  themeColor: "#171411",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className="dark">
      <body>
        {children}
        {/* 제목 글꼴의 목록. 머리에 두면 첫 화면이 이것을 기다리므로 맨 끝에 둔다 */}
        <link rel="stylesheet" href={TITLE_FONT_CSS} />
      </body>
    </html>
  );
}
