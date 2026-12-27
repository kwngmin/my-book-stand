"use client";

import { GroupsIcon, StarIcon } from "@/components/icons";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { AddFromRank } from "./AddFromRank";
import { Medal } from "./Medal";
import type { RankItem } from "./ranking-data";

interface CardProps {
  item: RankItem;
  year: number;
  signedIn: boolean;
  demo: boolean;
}

/** 아이콘과 숫자만 보이고, 낭독기는 글로 읽는다. 별점을 준 사람이 없으면 사람 수만 */
function Stats({ item }: { item: RankItem }) {
  const t = useT();
  const { readers: count, averageRating } = item;
  const rating = averageRating?.toFixed(1);
  return (
    <p data-stats className="text-xs font-semibold tabular-nums">
      <span className="sr-only">
        {rating ? t("awards.rating", { count, rating }) : t("awards.readers", { count })}
      </span>
      <span aria-hidden className="flex flex-wrap items-center gap-x-1">
        <span className="flex items-center gap-[3px]">
          <GroupsIcon className="size-[1.4em] text-muted-foreground" />
          {count}
        </span>
        {rating && (
          <span className="flex items-center gap-1">
            <span className="text-muted-foreground">•</span>
            <span className="flex items-center gap-[3px]">
              <StarIcon filled className="size-[1.25em] text-gold" />
              {rating}
            </span>
          </span>
        )}
      </span>
    </p>
  );
}

function Add({ item: { book }, year, signedIn, demo }: CardProps) {
  const { titleOf } = useBookTitle();
  return (
    <AddFromRank
      book={{ isbn13: book.isbn13, title: titleOf(book), author: book.author, coverUrl: book.coverUrl }}
      {...{ year, signedIn, demo }}
    />
  );
}

/**
 * 예스24 상품 페이지로 가는 링크. 약관상 책마다 있어야 한다. 제목과 표지가 같은 곳으로 가므로
 * 키보드와 낭독기에는 이름이 있는 표지만 남긴다. 손가락에도 표지가 넉넉하다
 */
function useProductLink(book: RankItem["book"]) {
  const t = useT();
  const { titleOf } = useBookTitle();
  const view = t("store.view", { store: t("store.yes24") });
  const shared = { href: book.link, target: "_blank", rel: "noopener noreferrer", title: view };
  return {
    cover: { ...shared, "data-product": "", "aria-label": `${titleOf(book)} — ${view}` },
    title: { ...shared, tabIndex: -1, className: "hover:underline underline-offset-2" },
  };
}

/** 1 · 2 · 3위 */
export function TopCard(props: CardProps) {
  const { item } = props;
  const first = item.rank === 1;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const link = useProductLink(item.book);
  /** 숫자만 크게 쓴다 */
  const [before, after] = t("awards.place", { rank: "\n" }).split("\n");
  return (
    <li
      className={cn(
        "flex items-center gap-4 rounded-xl bg-floor p-4 md:flex-col md:items-start md:p-5",
        first && "bg-[#352c1d]",
      )}
    >
      <a {...link.cover} className="shrink-0 rounded-[3px]">
        <BookThumb
          book={item.book}
          className={cn(
            "w-24 md:w-32 md:[&_img]:object-bottom-left",
            // 메달을 거는 상자도 표지의 그림과 같은 쪽에 붙인다
            "[&>[data-frame]]:inset-x-0 [&>[data-frame]]:top-0 [&>[data-frame]]:mx-auto",
            "md:[&>[data-frame]]:top-auto md:[&>[data-frame]]:bottom-0 md:[&>[data-frame]]:ml-0",
            first && "w-28 md:w-40",
          )}
          sizes={first ? "(min-width: 768px) 160px, 112px" : "(min-width: 768px) 128px, 96px"}
          large
        >
          <Medal
            rank={item.rank}
            className={cn("absolute -top-2 -right-2 w-8 md:w-9", first && "w-9 md:w-11")}
          />
        </BookThumb>
      </a>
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
          <a {...link.title}>{titleOf(item.book)}</a>
        </h2>
        <p lang="ko" className="line-clamp-1 text-[13px] text-muted-foreground">
          {item.book.author}
        </p>
        <Stats item={item} />
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <Add {...props} />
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
  const link = useProductLink(item.book);
  return (
    <li className="grid content-start gap-2 border-t py-4">
      <div className="flex gap-3">
        <a {...link.cover} className="shrink-0 self-start rounded-[3px]">
          <BookThumb book={item.book} className="w-14" sizes="56px" />
        </a>
        <div className="grid min-w-0 content-start gap-0.5">
          <p className="w-fit rounded bg-secondary px-1.5 py-0.5 text-xs font-bold tabular-nums">
            {t("awards.place", { rank: item.rank })}
          </p>
          <h2
            lang={langOf(item.book)}
            className={cn("line-clamp-2 text-sm leading-snug font-semibold", titleFont(titleOf(item.book)))}
          >
            <a {...link.title}>{titleOf(item.book)}</a>
          </h2>
          <p lang="ko" className="line-clamp-1 text-xs text-muted-foreground">
            {item.book.author}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Stats item={item} />
        <Add {...props} />
      </div>
    </li>
  );
}
