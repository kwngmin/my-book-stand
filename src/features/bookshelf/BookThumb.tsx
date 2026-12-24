"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface BookThumbProps {
  book: { title: string; coverUrl: string | null; color: string; ink: string };
  className?: string;
}

/** 목록 · 순위의 앞표지. 이미지가 없거나 받지 못하면 색과 제목으로 그린다 */
export function BookThumb({ book, className }: BookThumbProps) {
  const [failed, setFailed] = useState(false);
  const coverUrl = failed ? null : book.coverUrl;
  return (
    <span
      className={cn("relative block aspect-[2/3] shrink-0 overflow-hidden rounded-[3px]", className)}
      style={coverUrl ? undefined : { background: book.color, color: book.ink }}
    >
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-contain object-top"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="line-clamp-4 p-1.5 text-[10px] leading-tight font-bold break-keep">
          {book.title}
        </span>
      )}
    </span>
  );
}
