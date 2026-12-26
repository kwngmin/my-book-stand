"use client";

import { useEffect, useRef, useState } from "react";
import type { BookInfo } from "@/features/books/types";
import { useBookTitle } from "@/features/books/use-book-title";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { imageAt, loadSharp, needsSharp } from "./sharp-image";

interface BookThumbProps {
  book: { title: string; coverUrl: string | null; color: string; ink: string; status?: BookInfo["status"] };
  className?: string;
  /** 화면에 그리는 너비(img 의 sizes). 화면 배율에 맞는 크기만 받는다 */
  sizes: string;
  /** 크게 보이는 표지 — 필요하면 XL 을 받아 겹친다 */
  large?: boolean;
}

/** 목록 · 순위의 앞표지. 이미지가 없거나 받지 못하면 색과 제목으로 그린다 */
export function BookThumb({ book, className, sizes, large = false }: BookThumbProps) {
  const { titleOf, langOf } = useBookTitle();
  const ref = useRef<HTMLImageElement>(null);
  // 작은 크기(M)를 받지 못하면 L 로, L 도 안 되면 글자로 그린다
  const [failures, setFailures] = useState(0);
  const small = book.coverUrl && failures === 0 ? imageAt(book.coverUrl, "M") : null;
  const coverUrl = failures > (book.coverUrl && imageAt(book.coverUrl, "M") ? 1 : 0) ? null : book.coverUrl;

  useEffect(() => {
    const base = ref.current;
    if (!large || !base || !coverUrl) return;
    const controller = new AbortController();
    const { signal } = controller;
    let layer: HTMLImageElement | null = null;
    const sharpen = async () => {
      if (!base.naturalWidth || !needsSharp(base.clientWidth * 1.5, window.devicePixelRatio)) return;
      const image = await loadSharp(base, coverUrl, signal);
      if (image && !signal.aborted) base.after((layer = image));
    };
    if (base.complete) void sharpen();
    else base.addEventListener("load", sharpen, { once: true, signal });
    return () => {
      controller.abort();
      layer?.remove();
    };
  }, [large, coverUrl]);

  return (
    <span
      className={cn("relative block aspect-[2/3] shrink-0 overflow-hidden rounded-[3px]", className)}
      style={coverUrl ? undefined : { background: book.color, color: book.ink }}
    >
      {coverUrl ? (
        <img
          ref={ref}
          src={coverUrl}
          srcSet={small ? `${small} 147w, ${coverUrl} 267w` : undefined}
          sizes={small ? sizes : undefined}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-contain object-top"
          onError={() => setFailures((n) => n + 1)}
        />
      ) : (
        <span
          lang={langOf(book)}
          className={cn(
            "line-clamp-4 p-1.5 text-[10px] leading-tight font-bold break-keep",
            titleFont(titleOf(book)),
          )}
        >
          {titleOf(book)}
        </span>
      )}
    </span>
  );
}
