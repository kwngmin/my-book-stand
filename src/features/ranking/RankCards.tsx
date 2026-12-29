"use client";

import { useId } from "react";
import { GroupIcon, StarIcon } from "@/components/icons";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { useOpenRankBook } from "./RankBooks";
import { Medal } from "./Medal";
import { FilledCover, StandingCover } from "./RankCover";
import {
  byline,
  smallCard,
  smallCover,
  smallText,
  smallTitle,
  topCard,
  topFace,
  topPlace,
  topText,
  topTitle,
} from "./rank-layout";
import type { RankItem } from "./ranking-data";

/** 아이콘과 숫자만 보이고, 낭독기는 글로 읽는다 */
function Stats({ item }: { item: RankItem }) {
  const t = useT();
  const { readers: count, averageRating } = item;
  const rating = averageRating.toFixed(1);
  return (
    <p
      data-stats
      className="min-w-0 text-[13px] leading-[18px] font-semibold tabular-nums [&_svg]:size-4 max-[371px]:[&_svg]:size-3.5"
    >
      <span className="sr-only">{t("awards.rating", { count, rating })}</span>
      <span aria-hidden className="flex flex-wrap items-center">
        <span className="flex items-center gap-[3px]">
          <GroupIcon filled />
          {count}
        </span>
        <span className="flex items-center">
          <span className="mx-[4px] text-muted-foreground max-[371px]:mx-[2px]">·</span>
          <span className="flex items-center gap-[3px]">
            <StarIcon filled className="star-on" />
            {rating}
          </span>
        </span>
      </span>
    </p>
  );
}

/** 순위. 1 · 2 · 3위는 제목 위에, 4위부터는 표지 안쪽에 있다 */
function Place({ id, rank, className }: { id: string; rank: number; className: string }) {
  const t = useT();
  return (
    <p id={id} className={cn("w-fit rounded px-1.5 py-0.5 text-xs font-bold tabular-nums", className)}>
      {t("awards.place", { rank })}
    </p>
  );
}

/** 지은이와 출판사 */
function Byline({ book, className }: { book: RankItem["book"]; className?: string }) {
  return (
    <p lang="ko" className={cn("truncate text-muted-foreground", className)}>
      <BookByline book={book}>{[book.author, book.publisher].filter(Boolean).join(" · ")}</BookByline>
    </p>
  );
}

/**
 * 카드 전체를 덮는 버튼. 누르면 그 책의 창이 뜬다. 이름은 순위와 제목이고, 통계는 버튼 밖의 글로 읽힌다.
 * 올리거나 누르면 글자색을 옅게 얹는다(state-layer). 스크립트가 붙기 전에 누른 것은 RankBooks 의 폼이 받는다
 */
function OpenCard({
  item,
  labelledBy,
  className,
}: {
  item: RankItem;
  labelledBy: string;
  className: string;
}) {
  const open = useOpenRankBook();
  return (
    <button
      type="submit"
      name="press"
      value={item.book.isbn13}
      data-rank-book
      aria-haspopup="dialog"
      aria-labelledby={labelledBy}
      onClick={(event) => open(item, event.currentTarget)}
      className={cn("absolute touch-manipulation state-layer", className)}
    />
  );
}

/** 1 · 2 · 3위 */
export function TopCard({ item }: { item: RankItem }) {
  const id = useId();
  const first = item.rank === 1;
  const { titleOf, langOf } = useBookTitle();
  return (
    <li className={topCard}>
      <span aria-hidden data-flow="box" className={topFace(first)} />
      <StandingCover book={item.book} />
      <Medal rank={item.rank} />
      <div data-flow className={topText}>
        <Place
          id={`${id}-place`}
          rank={item.rank}
          className={cn(
            "bg-foreground/10",
            topPlace,
            first && "light:bg-primary light:text-primary-foreground",
          )}
        />
        <h2
          id={`${id}-title`}
          lang={langOf(item.book)}
          className={cn("line-clamp-2 wrap-anywhere", topTitle(first), titleFont(titleOf(item.book)))}
        >
          <BookTitle book={item.book} />
        </h2>
        <Byline book={item.book} className={byline} />
        <Stats item={item} />
      </div>
      <OpenCard
        item={item}
        labelledBy={`${id}-place ${id}-title`}
        className="inset-0 rounded-xl -outline-offset-2"
      />
    </li>
  );
}

/** 4위부터의 표지 격자 */
export function SmallCard({ item }: { item: RankItem }) {
  const id = useId();
  const { titleOf, langOf } = useBookTitle();
  return (
    <li data-flow className={smallCard}>
      <div className={smallCover}>
        <span aria-hidden>
          <FilledCover
            book={item.book}
            frame={2 / 3}
            sizes="(min-width: 1200px) 14vw, (min-width: 640px) 120px, 45vw"
          />
        </span>
        {/* 밝은 표지에서도 어두운 표지에서도 읽힌다 */}
        <Place
          id={`${id}-place`}
          rank={item.rank}
          className="absolute top-1.5 left-1.5 bg-black/75 text-white ring-1 ring-white/25"
        />
      </div>
      <div className={smallText}>
        <h2
          id={`${id}-title`}
          lang={langOf(item.book)}
          className={cn("line-clamp-2 wrap-anywhere", smallTitle, titleFont(titleOf(item.book)))}
        >
          <BookTitle book={item.book} />
        </h2>
        <Byline book={item.book} className="text-xs" />
        <Stats item={item} />
      </div>
      {/* 칸 사이의 여백으로 조금 나가 표지와 글이 배경의 끝에 붙지 않는다 */}
      <OpenCard item={item} labelledBy={`${id}-place ${id}-title`} className="-inset-1.5 rounded-lg" />
    </li>
  );
}
