"use client";

import type { CSSProperties } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { OpenIcon } from "./icons";

interface StoreLinksProps {
  title: string;
  yes24Url: string;
  aladinUrl: string;
  /** 좁은 자리 — 새 창 표시를 빼고 한 줄에 넣는다 */
  compact?: boolean;
  /** 펼친 책의 정보 아래 — 외곽선 없이 낮은 색으로, 사이에 세로선을 둔다. 누르는 자리는 손가락에 맞춘다 */
  large?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** 구매 이동. 예스24 상품 링크는 약관상 필수이고, 판매처가 구분되게 이름을 적는다 */
export function StoreLinks({
  title,
  yes24Url,
  aladinUrl,
  compact = false,
  large = false,
  className,
  style,
}: StoreLinksProps) {
  const t = useT();
  const stores = [
    { name: t("store.yes24"), href: yes24Url },
    { name: t("store.aladin"), href: aladinUrl },
  ];
  return (
    <div className={cn("flex flex-wrap", !large && "gap-1.5", className)} style={style}>
      {stores.map(({ name, href }, i) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${title} — ${t("store.view", { store: name })}`}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full border border-input px-2.5 text-xs font-medium whitespace-nowrap text-foreground hover:bg-accent",
            compact && "px-2",
            large &&
              "relative h-full rounded-md border-transparent px-[14px] text-[min(0.75rem,18px)] font-normal text-[#a09585] hover:text-foreground",
            large && i > 0 && "before:absolute before:-left-1 before:h-3 before:w-px before:bg-input",
          )}
        >
          {name}
          {!compact && !large && <OpenIcon className="size-3" />}
        </a>
      ))}
    </div>
  );
}
