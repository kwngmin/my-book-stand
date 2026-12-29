import { Suspense, type ReactNode } from "react";
import { BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { buttonVariants } from "@/components/ui/button";
import { MorePanes, PaneLink, Panes } from "@/features/more/MorePanes";
import styles from "@/features/more/more.module.css";
import { NoticeSkeleton } from "@/features/more/NoticeArticle";
import { loadNotices } from "@/features/notices/notice-data";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** 더 보기 · 공지 상세 · 개인정보처리방침. 목록은 세 화면에서 같은 것이다 */
export default function MoreLayout({ children }: { children: ReactNode }) {
  return (
    // 공지 상세는 주소를 알아야 틀을 정한다
    <Suspense
      fallback={
        <Panes list={<NoticesSkeleton />}>
          <NoticeSkeleton />
        </Panes>
      }
    >
      <MorePanes
        list={
          <Suspense fallback={<NoticesSkeleton />}>
            <Choices />
          </Suspense>
        }
      >
        {children}
      </MorePanes>
    </Suspense>
  );
}

/** 위의 버튼과 다른 묶음으로 보이게 띄운다. 불러오는 중에도 같은 자리다 */
const Head = () => (
  <h2 className="mt-2 flex min-h-12 items-center text-sm text-muted-foreground">
    <T k="support.notices" />
  </h2>
);

/** 공지사항 묶음의 위. 목록의 폭을 다 쓰는 외곽선 버튼이다 */
const PolicyLink = ({ shownFirst = false }: { shownFirst?: boolean }) => (
  <PaneLink
    href="/privacy"
    shownFirst={shownFirst}
    className={cn(
      buttonVariants({ variant: "outline", size: "dialog" }),
      styles.policy,
      // transition-all 은 visibility 까지 옮겨, 가린 뒤에도 0.15초 남는다
      "mt-1 flex w-full text-center transition-[color,background-color,border-color,box-shadow,translate]",
    )}
  >
    <T k="privacy.title" />
  </PaneLink>
);

/** 공지 네 줄 */
const NoticesSkeleton = () => (
  <>
    <p className="sr-only">
      <T k="common.loading" />
    </p>
    <PolicyLink />
    <Head />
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
  </>
);

async function Choices() {
  const notices = await loadNotices();
  return (
    <>
      <PolicyLink shownFirst={notices.length === 0} />
      <Head />
      {notices.length === 0 ? (
        <p className="py-20 text-center text-muted-foreground">
          <T k="support.empty" />
        </p>
      ) : (
        // duration-200 은 transition 의 시간이기도 하다. 끄지 않으면 가린 뒤에도 0.2초 남는다
        <ul className="animate-in border-t transition-none duration-200 fade-in-0">
          {notices.map(({ id, title, createdAt }, i) => (
            <li key={id} className="border-b">
              <PaneLink
                href={`/support/${id}`}
                shownFirst={i === 0}
                // 앞의 몇 개는 본문까지 미리 받는다. 나머지는 틀만 받는다
                prefetch={i < 5 || "auto"}
                className={cn(styles.row, "grid gap-1 rounded-md py-3.5 -outline-offset-2")}
              >
                <span className="text-[15px] font-medium wrap-anywhere">{title}</span>
                <NoticeDate at={createdAt.toISOString()} className="text-[13px] text-muted-foreground" />
              </PaneLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
