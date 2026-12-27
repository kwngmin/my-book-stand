"use client";

import { useId } from "react";
import { GroupIcon, StarIcon } from "@/components/icons";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { Medal } from "./Medal";
import { useOpenRankBook } from "./RankBooks";
import {
  byline,
  smallCard,
  smallCover,
  smallCoverSize,
  smallStats,
  smallText,
  topCard,
  topCover,
  topText,
  topTitle,
} from "./rank-layout";
import type { RankItem } from "./ranking-data";

/** 아이콘과 숫자만 보이고, 낭독기는 글로 읽는다 */
function Stats({ item, className }: { item: RankItem; className?: string }) {
  const t = useT();
  const { readers: count, averageRating } = item;
  const rating = averageRating.toFixed(1);
  return (
    <p
      data-stats
      className={cn(
        "min-w-0 text-[13px] leading-[18px] font-semibold tabular-nums [&_svg]:size-4 max-[371px]:[&_svg]:size-3.5",
        className,
      )}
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
            <StarIcon filled className="text-gold" />
            {rating}
          </span>
        </span>
      </span>
    </p>
  );
}

/**
 * 카드 전체를 덮는 버튼. 누르면 그 책의 창이 뜬다. 이름은 순위와 제목이고, 통계는 버튼 밖의 글로 읽힌다.
 * 올리거나 누르면 Material 3 의 state layer 처럼 글자색을 옅게 얹는다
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
      type="button"
      data-rank-book
      aria-haspopup="dialog"
      aria-labelledby={labelledBy}
      onClick={(event) => open(item, event.currentTarget)}
      className={cn(
        "absolute touch-manipulation transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-foreground/8 active:bg-foreground/12",
        className,
      )}
    />
  );
}

/** 1 · 2 · 3위 */
export function TopCard({ item }: { item: RankItem }) {
  const id = useId();
  const first = item.rank === 1;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  return (
    <li className={topCard(first)}>
      <span aria-hidden className="shrink-0">
        <BookThumb
          book={item.book}
          className={cn(
            topCover(first),
            "md:[&_img]:object-bottom-left",
            // 메달을 거는 상자도 표지의 그림과 같은 쪽에 붙인다
            "[&>[data-frame]]:inset-x-0 [&>[data-frame]]:top-0 [&>[data-frame]]:mx-auto",
            "md:[&>[data-frame]]:top-auto md:[&>[data-frame]]:bottom-0 md:[&>[data-frame]]:ml-0",
          )}
          sizes={first ? "(min-width: 768px) 160px, 112px" : "(min-width: 768px) 128px, 96px"}
          large
        >
          <Medal rank={item.rank} className="absolute -top-2 -right-2" />
        </BookThumb>
      </span>
      <div className={topText}>
        <p id={`${id}-place`} className="sr-only">
          {t("awards.place", { rank: item.rank })}
        </p>
        <h2
          id={`${id}-title`}
          lang={langOf(item.book)}
          className={cn("line-clamp-2 wrap-anywhere", topTitle(first), titleFont(titleOf(item.book)))}
        >
          <BookTitle book={item.book} />
        </h2>
        <p lang="ko" className={cn(byline, "line-clamp-1 text-muted-foreground")}>
          <BookByline book={item.book}>{item.book.author}</BookByline>
        </p>
        <Stats item={item} />
      </div>
      <OpenCard item={item} labelledBy={`${id}-place ${id}-title`} className="inset-0 rounded-xl" />
    </li>
  );
}

/** 4위부터 한 줄에 두 권 */
export function SmallCard({ item }: { item: RankItem }) {
  const id = useId();
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  return (
    <li className={smallCard}>
      <span aria-hidden className={smallCover}>
        <BookThumb book={item.book} className={smallCoverSize} sizes="56px" />
      </span>
      <div className={smallText}>
        <p
          id={`${id}-place`}
          className="w-fit rounded bg-secondary px-1.5 py-0.5 text-xs font-bold tabular-nums"
        >
          {t("awards.place", { rank: item.rank })}
        </p>
        <h2
          id={`${id}-title`}
          lang={langOf(item.book)}
          className={cn("line-clamp-2 text-sm leading-snug font-semibold", titleFont(titleOf(item.book)))}
        >
          <BookTitle book={item.book} />
        </h2>
        <p lang="ko" className="line-clamp-1 text-xs text-muted-foreground">
          <BookByline book={item.book}>{item.book.author}</BookByline>
        </p>
      </div>
      <Stats item={item} className={smallStats} />
      {/* 카드 사이의 여백으로 조금 나가 글과 표지가 배경의 끝에 붙지 않는다 */}
      <OpenCard
        item={item}
        labelledBy={`${id}-place ${id}-title`}
        className="-inset-x-2 inset-y-2 rounded-lg"
      />
    </li>
  );
}
