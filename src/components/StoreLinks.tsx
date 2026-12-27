"use client";

import type { CSSProperties } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

interface StoreLinksProps {
  title: string;
  yes24Url: string;
  aladinUrl: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * 책의 정보 아래의 구매 이동(기록부의 펼친 책, 어워드의 창). 예스24 상품 링크는 약관상 필수이고, 판매처가 구분되게 이름을 적는다.
 * 외곽선 없이 낮은 색으로, 사이에 세로선을 둔다. 누르는 자리는 부르는 쪽이 정한 높이를 다 쓰고,
 * 글자는 그 맨 위의 26px 에 두어 바로 위의 별점이나 지은이와 가깝다
 */
export function StoreLinks({ title, yes24Url, aladinUrl, className, style }: StoreLinksProps) {
  const t = useT();
  const stores = [
    { name: t("store.yes24"), href: yes24Url },
    { name: t("store.aladin"), href: aladinUrl },
  ];
  return (
    <div className={cn("flex flex-wrap", className)} style={style}>
      {stores.map(({ name, href }, i) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${title} — ${t("store.view", { store: name })}`}
          className={cn(
            "group/store relative inline-flex h-full items-start text-[min(0.75rem,18px)] whitespace-nowrap text-[#a09585] hover:text-foreground",
            i > 0 && "before:absolute before:top-[7px] before:-left-1 before:h-3 before:w-px before:bg-input",
          )}
        >
          <span className="flex h-[26px] items-center rounded-md px-[14px] group-hover/store:bg-accent">
            {name}
          </span>
        </a>
      ))}
    </div>
  );
}
