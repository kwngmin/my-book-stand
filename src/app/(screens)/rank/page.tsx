import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { KeptScroll } from "@/components/KeptScroll";
import { nicknameOf } from "@/features/account/nickname";
import { ProfileMenu } from "@/features/account/ProfileMenu";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { currentYear } from "@/features/bookshelf/limits";
import { loadRanking } from "@/features/ranking/ranking-data";
import { SmallCard, TopCard } from "@/features/ranking/RankCards";
import { RefreshPending } from "@/features/ranking/RefreshPending";
import { RankYears } from "@/features/ranking/RankYears";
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
    <>
      <AppBar />
      <main className="min-h-0 flex-1" aria-busy>
        <h1 className="sr-only">
          <T k="nav.awards" />
        </h1>
        <p className="sr-only">
          <T k="awards.loading" />
        </p>
      </main>
    </>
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
  const shelfId = from ?? viewer?.publicId;
  const myShelfHref = viewer && viewer.publicId !== shelfId ? `/s/${viewer.publicId}` : null;
  const shared = { year, signedIn: viewer !== null, demo: usesDemoBooks() };

  return (
    <>
      <AppBar>
        <ProfileMenu
          viewer={viewer && { nickname: nicknameOf(viewer) }}
          myShelfHref={myShelfHref}
          shareParam="year"
        />
      </AppBar>
      {/* 위쪽 줄과 그 아래의 목록은 책장 · 모든책장과 같은 자리에 선다 */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <h1 className="sr-only">
          <T k="nav.awards" />
        </h1>
        <p className="sr-only" aria-live="polite">
          <T k="awards.summary" year={year} />
        </p>
        <div className={bars.bar}>
          <RankYears years={years} year={year} from={from} />
        </div>
        {/* 연도를 바꾸면 맨 위부터 보여 준다 */}
        <KeptScroll key={year} data-ranking className={cn(bars.underBar, "overflow-y-auto")}>
          <div className="mx-auto max-w-4xl animate-in px-4 pb-4 duration-300 fade-in-0">
            {items.length === 0 ? (
              <p className="py-24 text-center text-muted-foreground">
                <T k="awards.empty" year={year} />
              </p>
            ) : (
              <>
                <ol className="grid gap-3 md:grid-cols-3">
                  {items.slice(0, 3).map((item) => (
                    <TopCard key={item.book.isbn13} item={item} {...shared} />
                  ))}
                </ol>
                <ol start={4} className="mt-6 grid grid-cols-2 gap-x-4 md:gap-x-8">
                  {items.slice(3).map((item) => (
                    <SmallCard key={item.book.isbn13} item={item} {...shared} />
                  ))}
                </ol>
                {items.some(({ book }) => book.status === "pending") && <RefreshPending />}
              </>
            )}
          </div>
        </KeptScroll>
      </main>
    </>
  );
}
