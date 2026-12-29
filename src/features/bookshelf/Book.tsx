"use client";

import { useCallback, useState, type CSSProperties, type ReactNode } from "react";
import { PendingCover } from "@/components/Loading";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { BookImage } from "./BookImage";
import styles from "./bookshelf.module.css";
import type { ShelfController } from "./shelf-controller";
import { spineTextStyle } from "./spine-text";
import type { ShelfBook } from "./types";

/** 이미지와 글자 대신 그대로 그릴 두 면 */
export interface BookFaces {
  spine: ReactNode;
  cover: ReactNode;
}

interface BookProps {
  book: ShelfBook;
  index: number;
  total: number;
  selected: boolean;
  thickness: number;
  coverWidth: number;
  height: number;
  controller: ShelfController;
  faces?: BookFaces;
}

export const bookElementId = (id: string) => `book-${id}`;

/** 책 한 권. 자리와 도는 정도는 ShelfController 가 직접 쓰고, 여기서는 생김새만 그린다 */
export function Book({
  book,
  index,
  total,
  selected,
  thickness,
  coverWidth,
  height,
  controller,
  faces,
}: BookProps) {
  const [spineFailed, setSpineFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const title = titleOf(book);
  const { id } = book;
  const ref = useCallback(
    (root: HTMLDivElement | null) => (root ? controller.mountBook(id, root) : undefined),
    [controller, id],
  );
  const spineUrl = spineFailed ? null : book.spineUrl;
  const coverUrl = coverFailed ? null : book.coverUrl;
  const rating = book.rating ? `, ${t("rating.of", { rating: book.rating })}` : "";

  /** 이미지가 없을 때 글자로 그린 표지 */
  const written = (
    <>
      <div>
        <div lang={langOf(book)} className={cn(styles.coverTitle, titleFont(title))}>
          {title}
        </div>
        <div className={styles.coverRule} />
      </div>
      <div lang="ko" className={styles.coverAuthor}>
        {book.author}
      </div>
    </>
  );

  return (
    <div
      ref={ref}
      id={bookElementId(id)}
      className={styles.book}
      data-book-id={id}
      role="option"
      aria-selected={selected}
      aria-setsize={total}
      aria-posinset={index + 1}
      aria-label={`${title}${book.author ? `, ${book.author}` : ""}${rating}`}
      style={
        {
          "--t": `${thickness}px`,
          "--w": `${coverWidth}px`,
          "--c": book.color,
          "--ink": book.ink,
          height,
        } as CSSProperties
      }
    >
      <div className={styles.body} data-body>
        <div className={styles.spine} data-face="spine">
          {faces?.spine}
          {!faces && !spineUrl && book.status !== "pending" && (
            <span
              className={styles.spineText}
              style={spineTextStyle(`${height}px`, title, thickness >= 22 ? book.author : "")}
            >
              <span lang={langOf(book)} className={cn(styles.spineTitle, titleFont(title))}>
                {title}
              </span>
              {thickness >= 22 && (
                <span lang="ko" className={styles.spineAuthor}>
                  {book.author}
                </span>
              )}
            </span>
          )}
          {!faces && spineUrl && (
            <BookImage src={spineUrl} className="object-fill" onFail={() => setSpineFailed(true)} />
          )}
        </div>
        <div className={styles.cover} data-face="cover">
          {faces?.cover}
          {!faces &&
            !coverUrl &&
            (book.status === "pending" ? <PendingCover>{written}</PendingCover> : written)}
          {!faces && coverUrl && (
            <BookImage
              src={coverUrl}
              hidden={!selected}
              className="object-cover"
              onFail={() => setCoverFailed(true)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
