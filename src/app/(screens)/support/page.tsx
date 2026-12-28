import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { TitledScreen } from "@/components/TitledScreen";
import { buttonVariants } from "@/components/ui/button";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { loadNotices } from "@/features/notices/notice-data";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("profile.support"),
});

/** 고객센터. 공지사항의 목록 */
export default function SupportPage() {
  return (
    <Suspense
      fallback={
        <TitledScreen title={<T k="profile.support" />} busy>
          <p className="sr-only">
            <T k="common.loading" />
          </p>
          <PolicyLink />
          <Head />
          <NoticesSkeleton />
        </TitledScreen>
      }
    >
      <Support />
    </Suspense>
  );
}

/** 위의 버튼과 다른 묶음으로 보이게 띄운다. 불러오는 중에도 같은 자리다 */
const Head = () => (
  <h2 className="mt-6 flex min-h-12 items-center text-sm text-muted-foreground">
    <T k="support.notices" />
  </h2>
);

/** 공지사항 묶음의 위. 본문의 폭을 다 쓰는 외곽선 버튼이다 */
const PolicyLink = () => (
  <Link
    href="/privacy"
    className={cn(buttonVariants({ variant: "outline", size: "dialog" }), "mt-2 flex w-full text-center")}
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
  const notices = await loadNotices();
  return (
    <>
      <TitledScreen title={<T k="profile.support" />}>
        <PolicyLink />
        <Head />
        {notices.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            <T k="support.empty" />
          </p>
        ) : (
          <ul className="animate-in border-t duration-200 fade-in-0">
            {notices.map(({ id, title, createdAt }, i) => (
              <li key={id} className="border-b">
                <Link
                  href={`/support/${id}`}
                  // 앞의 몇 개는 본문까지 미리 받는다. 나머지는 틀만 받는다
                  prefetch={i < 5 || "auto"}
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
