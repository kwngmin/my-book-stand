import type { Metadata } from "next";
import { Suspense } from "react";
import { KeptScroll } from "@/components/KeptScroll";
import { SeenBy } from "@/components/ScreenBar";
import { TitledYears } from "@/components/TitledYears";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { loadOwnBooks, loadRankingScreen, toRankItems } from "@/features/ranking/ranking-data";
import { SmallCard, TopCard } from "@/features/ranking/RankCards";
import { RankBooks } from "@/features/ranking/RankBooks";
import { RefreshPending } from "@/features/ranking/RefreshPending";
import { RankPane } from "@/features/ranking/RankPane";
import { board, smallList, topList } from "@/features/ranking/rank-layout";
import { RankSkeleton } from "@/features/ranking/RankSkeleton";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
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
      <div data-slide="full" className={bars.bar}>
        <TitledYears title={<T k="nav.awards" />} />
      </div>
      <p className="sr-only">
        <T k="awards.loading" />
      </p>
      <div data-slide="full" className={cn(bars.underBar, "overflow-hidden")}>
        <RankSkeleton />
      </div>
    </main>
  );
}

async function Ranking({ searchParams }: Pick<PageProps<"/rank">, "searchParams">) {
  const { viewer, thisYear, years, year, ranked } = await loadRankingScreen(
    Number((await searchParams).year),
  );
  const items = await toRankItems(ranked);

  return (
    <>
      <SeenBy publicId={viewer} />
      {/* 위쪽 줄과 그 아래의 목록은 책장 · 내 서재와 같은 자리에 선다 */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <p className="sr-only" aria-live="polite">
          <T k="awards.summary" year={year} />
        </p>
        <RankPane years={years} year={year}>
          <RankBooks
            {...{ items, year, thisYear }}
            shelfId={viewer}
            // 기다리지 않는다. 순위가 먼저 보이고 뒤따라 간다
            own={viewer === null ? null : loadOwnBooks(ranked.map(({ isbn13 }) => isbn13))}
          >
            {/* 연도를 바꾸면 맨 위부터 보여 준다 */}
            <KeptScroll
              key={year}
              underBar
              data-ranking
              className={cn(bars.underBar, "overflow-y-auto overscroll-contain")}
            >
              {/* duration 은 전환의 시간도 바꾼다. 레일이 폭을 바꾸면 바로 그 폭이어야 한다 */}
              <div
                data-slide="flow"
                className={cn(board, "animate-in transition-none duration-200 fade-in-0")}
              >
                {items.length === 0 ? (
                  <p data-flow className="mx-auto w-fit py-24 text-center text-muted-foreground">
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
