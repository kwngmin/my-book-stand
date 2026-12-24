"use client";

import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 지금 보는 책장의 공개 주소를 건넨다. 따로 링크를 만들지 않는다 */
export function ShareButton({ onCopied }: { onCopied: () => void }) {
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: "마이북스탠드", url });
      else {
        await navigator.clipboard.writeText(url);
        onCopied();
      }
    } catch {
      // 공유 창을 닫았거나 복사가 막혔다 — 아무 일도 하지 않는다
    }
  };
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label="공유하기"
      title="공유하기"
      className="rounded-full"
      onClick={share}
    >
      <Share2 className="size-4.5" />
    </Button>
  );
}
