import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import Link from "next/link";
import { AppBar } from "@/components/AppBar";
import { DockFrame } from "@/components/Dock";
import { Screen } from "@/components/Screen";
import { buttonVariants } from "@/components/ui/button";
import { StoreLinks } from "@/components/StoreLinks";
import { nicknameOf } from "@/features/account/nickname";
import { ProfileMenu } from "@/features/account/ProfileMenu";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { currentYear } from "@/features/bookshelf/limits";
import { AddFromRank } from "@/features/ranking/AddFromRank";
import { loadRanking, type RankItem } from "@/features/ranking/ranking-data";
import { RefreshPending } from "@/features/ranking/RefreshPending";
import { RankYears } from "@/features/ranking/RankYears";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "북 오브 더 이어" };

export default function RankPage({ searchParams }: PageProps<"/rank">) {
  return (
    <Screen>
      <Suspense fallback={<RankFallback />}>
        <Ranking searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

function RankFallback() {
  return (
    <>
      <div className="h-14 shrink-0 low:h-11" />
      <main className="flex-1" aria-busy>
        <p className="sr-only">순위를 불러오는 중</p>
      </main>
      <DockFrame label="순위 연도" />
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
      <AppBar crowded>
        {shelfId && (
          <Link
            href={`/s/${shelfId}`}
            className={cn(buttonVariants({ variant: "ghost" }), "mr-1 h-9 rounded-full px-3")}
          >
            책장으로
          </Link>
        )}
        <ProfileMenu
          viewer={viewer && { nickname: nicknameOf(viewer) }}
          myShelfHref={myShelfHref}
          rankHref={from ? `/rank?from=${from}` : "/rank"}
          shareParam="year"
        />
      </AppBar>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div key={year} className="mx-auto max-w-4xl animate-in px-4 pb-8 duration-300 fade-in-0">
          <h1 className="pt-4 text-2xl font-extrabold tracking-tight">북 오브 더 이어</h1>
          <p className="pt-1 pb-5 text-muted-foreground">{year}년에 많이 읽은 책</p>
          {items.length === 0 ? (
            <p className="py-24 text-center text-muted-foreground">아직 {year}년에 꽂힌 책이 없습니다</p>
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
      </main>
      <DockFrame label="순위 연도" demo={shared.demo}>
        <RankYears years={years} year={year} from={from} />
      </DockFrame>
    </>
  );
}

interface CardProps {
  item: RankItem;
  year: number;
  signedIn: boolean;
  demo: boolean;
}

function Stats({ item }: { item: RankItem }) {
  return (
    <p className="text-xs text-muted-foreground tabular-nums">
      <strong className="font-semibold text-foreground">{item.readers}명</strong>
      {item.averageRating !== null && ` · 평점 ${item.averageRating.toFixed(1)}`}
    </p>
  );
}

function Actions({ item, year, signedIn, demo, compact }: CardProps & { compact?: boolean }) {
  const { book, aladinUrl } = item;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StoreLinks title={book.title} yes24Url={book.link} aladinUrl={aladinUrl} compact={compact} />
      <AddFromRank
        book={{ isbn13: book.isbn13, title: book.title, author: book.author, coverUrl: book.coverUrl }}
        {...{ year, signedIn, demo }}
      />
    </div>
  );
}

/** 1 · 2 · 3위 */
function TopCard(props: CardProps) {
  const { item } = props;
  const first = item.rank === 1;
  return (
    <li
      className={cn(
        "flex items-center gap-4 rounded-xl bg-floor p-4 md:flex-col md:items-start md:p-5",
        first && "bg-[#352c1d]",
      )}
    >
      <BookThumb
        book={item.book}
        className={cn("w-24 md:w-32 md:[&_img]:object-bottom-left", first && "w-28 md:w-40")}
        sizes={first ? "(min-width: 768px) 160px, 112px" : "(min-width: 768px) 128px, 96px"}
        large
      />
      <div className="grid min-w-0 flex-1 gap-1.5 md:w-full md:content-start">
        <p className={cn("text-3xl leading-none font-extrabold tabular-nums", first && "text-5xl text-gold")}>
          {item.rank}
          <span className="ml-0.5 text-base font-bold">위</span>
        </p>
        <h2
          className={cn(
            "line-clamp-2 leading-snug font-bold",
            first && "text-lg",
            titleFont(item.book.title),
          )}
        >
          {item.book.title}
        </h2>
        <p className="line-clamp-1 text-[13px] text-muted-foreground">{item.book.author}</p>
        <Stats item={item} />
        <div className="mt-1">
          <Actions {...props} />
        </div>
      </div>
    </li>
  );
}

/** 4위부터 한 줄에 두 권 */
function SmallCard(props: CardProps) {
  const { item } = props;
  return (
    <li className="grid content-start gap-2 border-t py-4">
      <div className="flex gap-3">
        <BookThumb book={item.book} className="w-14" sizes="56px" />
        <div className="grid min-w-0 content-start gap-0.5">
          <p className="w-fit rounded bg-secondary px-1.5 py-0.5 text-xs font-bold tabular-nums">
            {item.rank}위
          </p>
          <h2 className={cn("line-clamp-2 text-sm leading-snug font-semibold", titleFont(item.book.title))}>
            {item.book.title}
          </h2>
          <p className="line-clamp-1 text-xs text-muted-foreground">{item.book.author}</p>
          <Stats item={item} />
        </div>
      </div>
      <Actions compact {...props} />
    </li>
  );
}
