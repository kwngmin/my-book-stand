"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { BookImage } from "./BookImage";
import styles from "./bookshelf.module.css";
import type { ShelfController } from "./shelf-controller";
import type { ShelfBook } from "./types";

interface BookProps {
  book: ShelfBook;
  index: number;
  total: number;
  selected: boolean;
  thickness: number;
  coverWidth: number;
  height: number;
  controller: ShelfController;
}

export const bookElementId = (id: string) => `book-${id}`;

/** 책 한 권. 자리와 도는 정도는 ShelfController 가 직접 쓰고, 여기서는 생김새만 그린다 */
export function Book({ book, index, total, selected, thickness, coverWidth, height, controller }: BookProps) {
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
      <div className={styles.spine} data-face="spine">
        {!spineUrl && book.status !== "pending" && (
          <span className={styles.spineText}>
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
        {spineUrl && <BookImage src={spineUrl} className="object-fill" onFail={() => setSpineFailed(true)} />}
      </div>
      <div className={styles.cover} data-face="cover">
        {!coverUrl && (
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
        )}
        {coverUrl && (
          <BookImage
            src={coverUrl}
            hidden={!selected}
            className="object-cover"
            onFail={() => setCoverFailed(true)}
          />
        )}
      </div>
    </div>
  );
}
