"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PendingCover } from "@/components/Loading";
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
  /**
   * 표지 위에 얹는 그림. 표지마다 가로세로 비율이 달라, 그림이 보이는 크기에 꼭 맞춘 상자(data-frame) 안에 둔다.
   * 상자는 표지를 받은 뒤에 나타난다. 어느 쪽에 붙일지는 부르는 쪽이 img 와 함께 정한다
   */
  children?: ReactNode;
}

/** 목록 · 순위의 앞표지. 이미지가 없거나 받지 못하면 색과 제목으로 그린다 */
export function BookThumb({ book, className, sizes, large = false, children }: BookThumbProps) {
  const { titleOf, langOf } = useBookTitle();
  const ref = useRef<HTMLImageElement>(null);
  // 작은 크기(M)를 받지 못하면 L 로, L 도 안 되면 글자로 그린다
  const [failures, setFailures] = useState(0);
  const small = book.coverUrl && failures === 0 ? imageAt(book.coverUrl, "M") : null;
  const coverUrl = failures > (book.coverUrl && imageAt(book.coverUrl, "M") ? 1 : 0) ? null : book.coverUrl;

  // hydration 전에 이미 실패한 그림은 error 를 듣지 못하므로 붙는 순간 확인한다
  useEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) setFailures((n) => n + 1);
  }, []);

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
    if (base.complete && base.naturalWidth > 0) void sharpen();
    else base.addEventListener("load", sharpen, { once: true, signal });
    return () => {
      controller.abort();
      layer?.remove();
    };
  }, [large, coverUrl]);

  const framed = children !== undefined;
  const [ratio, setRatio] = useState<number | null>(null);
  useEffect(() => {
    const image = ref.current;
    if (!framed || !image || !coverUrl) return;
    const measure = () => image.naturalWidth && setRatio(image.naturalWidth / image.naturalHeight);
    image.addEventListener("load", measure);
    const frame = image.complete ? requestAnimationFrame(measure) : 0;
    return () => {
      image.removeEventListener("load", measure);
      cancelAnimationFrame(frame);
    };
  }, [framed, coverUrl]);

  // 표지가 오는 동안에는 멈춘 스켈레톤이고, 오면 그 위로 떠오른다. 화면에 넣을 때 이미 받아 둔 표지는 곧바로 보인다
  useLayoutEffect(() => {
    const image = ref.current;
    const cover = image?.parentElement;
    if (!image || !cover) return;
    // 가장자리 선(book-edge)을 그림이 보이는 크기에 맞춘다
    const fit = () =>
      image.naturalWidth && cover.style.setProperty("--ratio", `${image.naturalWidth / image.naturalHeight}`);
    if (image.complete) return void fit();
    cover.toggleAttribute("data-arriving", true);
    const arrive = () => {
      fit();
      cover.removeAttribute("data-arriving");
    };
    image.addEventListener("load", arrive);
    return () => {
      arrive();
      image.removeEventListener("load", arrive);
    };
  }, [coverUrl, small]);

  const pending = book.status === "pending";
  /** 글자로 그린 표지 */
  const written = (
    <span
      lang={langOf(book)}
      className={cn(
        "line-clamp-3 p-1.5 text-[12px] leading-tight font-bold break-keep @min-[48px]:line-clamp-4",
        titleFont(titleOf(book)),
      )}
    >
      {titleOf(book)}
    </span>
  );
  const face = (
    <span
      className={cn(
        "book-edge relative block aspect-[2/3] shrink-0 overflow-hidden rounded-[3px] data-arriving:bg-(--bone) [&[data-arriving]>img]:opacity-0",
        !coverUrl && "@container",
        framed ? "w-full" : className,
      )}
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
          className="absolute inset-0 size-full object-contain object-top transition-opacity duration-200"
          onError={() => setFailures((n) => n + 1)}
        />
      ) : pending ? (
        <PendingCover>{written}</PendingCover>
      ) : (
        written
      )}
    </span>
  );
  if (!framed) return face;
  return (
    <span className={cn("relative block shrink-0", className)}>
      {face}
      <span
        data-frame
        className={cn(
          "pointer-events-none absolute aspect-(--ratio) w-[min(100%,var(--ratio)*150%)] transition-opacity duration-200",
          coverUrl && ratio === null && "opacity-0",
        )}
        style={{ "--ratio": (coverUrl && ratio) || 2 / 3 } as CSSProperties}
      >
        {children}
      </span>
    </span>
  );
}
