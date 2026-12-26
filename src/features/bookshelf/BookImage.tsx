"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface BookImageProps {
  src: string;
  className?: string;
  /** 당장 보이지 않는 면(접힌 표지)은 보이는 것들이 다 온 뒤에 받는다 */
  hidden?: boolean;
  /** 이미지를 받지 못했다 — 부르는 쪽이 글자로 그린 면을 드러낸다 */
  onFail?: () => void;
}

/** 자리를 차지하지 않는 책 이미지. 다 받아 해독한 뒤에만 나타나서, 늦게 와도 책이 움직이거나 끊기지 않는다 */
export function BookImage({ src, className, hidden = false, onFail }: BookImageProps) {
  const [ready, setReady] = useState(false);
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      data-ready={ready ? "" : undefined}
      decoding="async"
      fetchPriority={hidden ? "low" : undefined}
      referrerPolicy="no-referrer"
      className={cn(
        "absolute inset-0 size-full object-cover transition-opacity duration-200",
        !ready && "opacity-0",
        className,
      )}
      onLoad={(event) => {
        event.currentTarget.decode().then(
          () => setReady(true),
          () => setReady(true),
        );
      }}
      onError={onFail}
    />
  );
}
