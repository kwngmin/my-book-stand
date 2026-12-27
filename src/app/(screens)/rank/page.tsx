import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { KeptScroll } from "@/components/KeptScroll";
import { SeenBy } from "@/components/ScreenBar";
import { TitledYears } from "@/components/TitledYears";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { currentYear } from "@/features/bookshelf/limits";
import { loadRanking } from "@/features/ranking/ranking-data";
import { SmallCard, TopCard } from "@/features/ranking/RankCards";
import { RankBooks } from "@/features/ranking/RankBooks";
import { RefreshPending } from "@/features/ranking/RefreshPending";
import { RankPane } from "@/features/ranking/RankPane";
import { board, smallList, topList } from "@/features/ranking/rank-layout";
import { RankSkeleton } from "@/features/ranking/RankSkeleton";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";
import { cn } from "@/lib/utils";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("nav.awards") });

export default function RankPage({ searchParams }: PageProps<"/rank">) {
  return (
    <Suspense fallback={<RankFallback />}>
      <Ranking searchParams={searchParams} />
    </Suspense>
  );
}

function RankFallback() {
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden" aria-busy>
      <div className={bars.bar}>
        <TitledYears title={<T k="nav.awards" />} />
      </div>
      <p className="sr-only">
        <T k="awards.loading" />
      </p>
      <div className={bars.underBar}>
        <RankSkeleton />
      </div>
    </main>
  );
}

async function Ranking({ searchParams }: Pick<PageProps<"/rank">, "searchParams">) {
  await io(); // 빌드할 때는 여기서 멈춘다 — 저장소 설정과 오늘 날짜는 요청마다 읽는다
  const [query, viewer, repository] = await Promise.all([searchParams, getViewer(), getRepository()]);
  const thisYear = currentYear();
  const years = [...new Set([thisYear, ...(await repository.listRankingYears())])].sort((a, b) => b - a);
  const asked = Number(query.year);
  const year = years.includes(asked) ? asked : thisYear;
  const items = await loadRanking(year);
  // 보던 책장으로 돌아간다. 곧장 들어왔으면 내 책장으로
  const from = typeof query.from === "string" && isPublicId(query.from) ? query.from : null;

  return (
    <>
      <SeenBy publicId={viewer?.publicId ?? null} />
      {/* 위쪽 줄과 그 아래의 목록은 책장 · 내 서재와 같은 자리에 선다 */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <p className="sr-only" aria-live="polite">
          <T k="awards.summary" year={year} />
        </p>
        <RankPane years={years} year={year} from={from}>
          <RankBooks {...{ items, year }} shelfId={viewer?.publicId ?? null} demo={usesDemoBooks()}>
            {/* 연도를 바꾸면 맨 위부터 보여 준다 */}
            <KeptScroll key={year} data-ranking className={cn(bars.underBar, "overflow-y-auto")}>
              <div className={cn(board, "animate-in duration-200 fade-in-0")}>
                {items.length === 0 ? (
                  <p className="py-24 text-center text-muted-foreground">
                    <T k="awards.empty" year={year} />
                  </p>
                ) : (
                  <RefreshPending pending={items.some(({ book }) => book.status === "pending")}>
                    <ol className={topList}>
                      {items.slice(0, 3).map((item) => (
                        <TopCard key={item.book.isbn13} item={item} />
                      ))}
                    </ol>
                    <ol start={4} className={smallList}>
                      {items.slice(3).map((item) => (
                        <SmallCard key={item.book.isbn13} item={item} />
                      ))}
                    </ol>
                  </RefreshPending>
                )}
              </div>
            </KeptScroll>
          </RankBooks>
        </RankPane>
      </main>
    </>
  );
}
