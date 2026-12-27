"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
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
  const ref = useRef<HTMLImageElement>(null);
  const reveal = (image: HTMLImageElement) => {
    const show = () => setReady(true);
    image.decode().then(show, show);
  };
  // 서버가 그린 그림은 hydration 전에 이미 다 왔거나 실패했을 수 있다. 그때는 load 와 error 를 듣지 못하므로 붙는 순간 확인한다
  const settle = useEffectEvent(() => {
    const image = ref.current;
    if (!image?.complete) return;
    if (image.naturalWidth > 0) reveal(image);
    else onFail?.();
  });
  useEffect(() => settle(), []);
  return (
    <img
      ref={ref}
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
      onLoad={(event) => reveal(event.currentTarget)}
      onError={onFail}
    />
  );
}
