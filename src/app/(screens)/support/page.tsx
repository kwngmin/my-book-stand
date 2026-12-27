import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { TitledScreen } from "@/components/TitledScreen";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getRepository } from "@/lib/repository";
import { SupportBar } from "./SupportBar";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("profile.support"),
});

/** 고객센터. 공지사항의 목록 */
export default function SupportPage() {
  return (
    <Suspense
      fallback={
        <>
          <AppBar />
          <TitledScreen title={<T k="profile.support" />} busy />
        </>
      }
    >
      <Support />
    </Suspense>
  );
}

async function Support() {
  await io(); // 새 공지가 곧 보이게 요청마다 읽는다
  const notices = await (await getRepository()).listNotices();
  return (
    <>
      <SupportBar />
      <TitledScreen title={<T k="profile.support" />}>
        <div className="flex items-center justify-between gap-4 text-sm">
          <h2 className="text-muted-foreground">
            <T k="support.notices" />
          </h2>
          {/* 공지가 많아져도 늘 보이게 목록 위에 둔다 */}
          <Link
            href="/privacy"
            className="flex min-h-12 items-center rounded-md font-bold underline underline-offset-4 -outline-offset-2"
          >
            <T k="privacy.title" />
          </Link>
        </div>
        {notices.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            <T k="support.empty" />
          </p>
        ) : (
          <ul className="border-t">
            {notices.map(({ id, title, createdAt }) => (
              <li key={id} className="border-b">
                <Link
                  href={`/support/${id}`}
                  className="grid gap-1 rounded-md py-3.5 -outline-offset-2 hover:bg-accent/50"
                >
                  <span className="text-[15px] font-medium wrap-anywhere">{title}</span>
                  <NoticeDate at={createdAt.toISOString()} className="text-[13px] text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </TitledScreen>
    </>
  );
}
