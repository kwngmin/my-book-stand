import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { TitledScreen } from "@/components/TitledScreen";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getRepository } from "@/lib/repository";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("profile.support"),
});

/** 고객센터. 공지사항의 목록 */
export default function SupportPage() {
  return (
    <Suspense
      fallback={
        <TitledScreen title={<T k="profile.support" />} action={<PolicyLink />} busy>
          <p className="sr-only">
            <T k="common.loading" />
          </p>
          <Head />
          <NoticesSkeleton />
        </TitledScreen>
      }
    >
      <Support />
    </Suspense>
  );
}

const Head = () => (
  <h2 className="flex min-h-12 items-center text-sm text-muted-foreground">
    <T k="support.notices" />
  </h2>
);

/**
 * 공지를 내려 봐도 늘 보이게 제목 줄에 둔다. 글자의 오른쪽 끝은 다른 화면의 아이콘 버튼처럼 화면 끝에서 16px 이고,
 * 글자를 크게 해도 제목을 밀어내지 않는다
 */
const PolicyLink = () => (
  <Link
    href="/privacy"
    className="touch-bar flex h-(--icon-button) shrink-0 touch-manipulation items-center rounded-md pr-[calc(12px-(48px-var(--icon-button))/2)] pl-[12px] text-[length:min(0.875rem,18px,4.6vw)] font-bold whitespace-nowrap underline underline-offset-4 -outline-offset-2"
  >
    <T k="privacy.title" />
  </Link>
);

/** 공지 네 줄 */
const NoticesSkeleton = () => (
  <SkeletonGroup className="border-t">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="border-b">
        <Pulse index={i} className="grid gap-1 py-3.5">
          <BoneLine width="70%" height={14} className="text-[15px]" />
          <BoneLine width="25%" height={10} className="text-[13px]" />
        </Pulse>
      </div>
    ))}
  </SkeletonGroup>
);

async function Support() {
  await io(); // 새 공지가 곧 보이게 요청마다 읽는다
  const notices = await (await getRepository()).listNotices();
  return (
    <>
      <TitledScreen title={<T k="profile.support" />} action={<PolicyLink />}>
        <Head />
        {notices.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            <T k="support.empty" />
          </p>
        ) : (
          <ul className="animate-in border-t duration-200 fade-in-0">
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
