"use client";

import { useState, type CSSProperties } from "react";
import type { BookInfo } from "@/features/books/types";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookImage } from "@/features/bookshelf/BookImage";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import shelf from "@/features/bookshelf/bookshelf.module.css";
import { imageAt } from "@/features/bookshelf/sharp-image";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { Medal } from "./Medal";
import { topStand } from "./rank-layout";
import { EYE, fillsFrame, standBook, STAND_WIDTH, TURN } from "./standing-book";

/** 칸을 가득 채운 앞표지. 부르는 쪽의 상자(relative, overflow-hidden)를 다 쓴다. frame 은 그 가로 ÷ 세로 */
export function FilledCover({ book, frame, sizes }: { book: BookInfo; frame: number; sizes: string }) {
  const fills = fillsFrame(book, frame);
  return (
    <>
      {!fills && book.coverUrl && (
        <img
          src={imageAt(book.coverUrl, "M") ?? book.coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full scale-125 object-cover blur-[10px] brightness-60"
        />
      )}
      <BookThumb
        book={book}
        className={cn(
          "absolute inset-0 aspect-auto size-full rounded-none [&>[lang]]:text-[13px]",
          fills ? "[&_img]:object-cover [&_img]:object-center" : "[&_img]:object-center",
        )}
        sizes={sizes}
        large
      />
    </>
  );
}

const h = (ratio: number) => `calc(var(--book) * ${ratio.toFixed(4)})`;

/**
 * 왼쪽의 책등과 오른쪽의 앞표지가 함께 보이게 비스듬히 선 책. 아래는 카드의 끝에서 잘린다.
 * 책등의 그림은 책장의 것과 같다. 크기는 --book(책의 높이) 하나로 정하고 움직이지 않는다
 */
export function StandingCover({ book, rank }: { book: BookInfo; rank: number }) {
  const { titleOf, langOf } = useBookTitle();
  const [spineFailed, setSpineFailed] = useState(false);
  const { thickness, edge, cover, cornerY } = standBook(book);
  const title = titleOf(book);
  return (
    <span aria-hidden data-stand className={topStand}>
      {/* 책의 온 높이로 세우고, 넘치는 아래쪽은 카드가 자른다 */}
      <span
        className="absolute inset-x-0 top-0 block h-(--book)"
        style={{ perspective: h(EYE), perspectiveOrigin: "50% 50%" }}
      >
        <span
          data-spine
          className="absolute top-0 flex h-full justify-center overflow-hidden"
          style={
            {
              "--t": h(thickness),
              left: h(edge - thickness),
              // 두 면 사이로 바탕이 비치지 않게 모서리를 0.5px 넘긴다
              width: `calc(${h(thickness)} + 0.5px)`,
              transformOrigin: `${h(thickness)} 50%`,
              transform: `rotateY(${TURN - 90}deg)`,
              background: book.color,
              color: book.ink,
            } as CSSProperties
          }
        >
          {book.spineUrl && !spineFailed ? (
            <BookImage src={book.spineUrl} className="object-fill" onFail={() => setSpineFailed(true)} />
          ) : (
            book.status !== "pending" && (
              <span className={shelf.spineText}>
                <span lang={langOf(book)} className={cn(shelf.spineTitle, titleFont(title))}>
                  {title}
                </span>
              </span>
            )
          )}
          {/* 빛을 등진 면 */}
          <span className="absolute inset-0 bg-black/25" />
        </span>
        <span
          data-front
          className="absolute top-0 h-full overflow-hidden"
          style={{
            left: h(edge),
            width: h(cover),
            transformOrigin: "0 50%",
            transform: `rotateY(${TURN}deg)`,
            background: book.color,
          }}
        >
          <FilledCover book={book} frame={cover} sizes="180px" />
        </span>
      </span>
      {/* 메달은 기울이지 않고, 앞표지의 귀퉁이가 보이는 자리에서 밖으로 8px 나간다 */}
      <Medal
        rank={rank}
        className="absolute -translate-x-full"
        style={{ left: `calc(${h(STAND_WIDTH)} + 8px)`, top: `calc(${h(cornerY)} - 8px)` }}
      />
    </span>
  );
}
