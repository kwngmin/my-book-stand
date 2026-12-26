"use client";

import { StoreLinks } from "@/components/StoreLinks";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { AddFromRank } from "./AddFromRank";
import type { RankItem } from "./ranking-data";

interface CardProps {
  item: RankItem;
  year: number;
  signedIn: boolean;
  demo: boolean;
}

function Stats({ item }: { item: RankItem }) {
  const t = useT();
  return (
    <p className="text-xs text-muted-foreground tabular-nums">
      <strong className="font-semibold text-foreground">
        {t("awards.readers", { count: item.readers })}
      </strong>
      {item.averageRating !== null && ` · ${t("awards.rating", { rating: item.averageRating.toFixed(1) })}`}
    </p>
  );
}

function Actions({ item, year, signedIn, demo, compact }: CardProps & { compact?: boolean }) {
  const { book, aladinUrl } = item;
  const { titleOf } = useBookTitle();
  const title = titleOf(book);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StoreLinks title={title} yes24Url={book.link} aladinUrl={aladinUrl} compact={compact} />
      <AddFromRank
        book={{ isbn13: book.isbn13, title, author: book.author, coverUrl: book.coverUrl }}
        {...{ year, signedIn, demo }}
      />
    </div>
  );
}

/** 1 · 2 · 3위 */
export function TopCard(props: CardProps) {
  const { item } = props;
  const first = item.rank === 1;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  /** 숫자만 크게 쓴다 */
  const [before, after] = t("awards.place", { rank: "\n" }).split("\n");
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
          {before && <span className="mr-0.5 text-base font-bold">{before}</span>}
          {item.rank}
          {after && <span className="ml-0.5 text-base font-bold">{after}</span>}
        </p>
        <h2
          lang={langOf(item.book)}
          className={cn(
            "line-clamp-2 leading-snug font-bold",
            first && "text-lg",
            titleFont(titleOf(item.book)),
          )}
        >
          {titleOf(item.book)}
        </h2>
        <p lang="ko" className="line-clamp-1 text-[13px] text-muted-foreground">
          {item.book.author}
        </p>
        <Stats item={item} />
        <div className="mt-1">
          <Actions {...props} />
        </div>
      </div>
    </li>
  );
}

/** 4위부터 한 줄에 두 권 */
export function SmallCard(props: CardProps) {
  const { item } = props;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  return (
    <li className="grid content-start gap-2 border-t py-4">
      <div className="flex gap-3">
        <BookThumb book={item.book} className="w-14" sizes="56px" />
        <div className="grid min-w-0 content-start gap-0.5">
          <p className="w-fit rounded bg-secondary px-1.5 py-0.5 text-xs font-bold tabular-nums">
            {t("awards.place", { rank: item.rank })}
          </p>
          <h2
            lang={langOf(item.book)}
            className={cn("line-clamp-2 text-sm leading-snug font-semibold", titleFont(titleOf(item.book)))}
          >
            {titleOf(item.book)}
          </h2>
          <p lang="ko" className="line-clamp-1 text-xs text-muted-foreground">
            {item.book.author}
          </p>
          <Stats item={item} />
        </div>
      </div>
      <Actions compact {...props} />
    </li>
  );
}
