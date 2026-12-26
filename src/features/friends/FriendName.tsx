"use client";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** 친구의 닉네임과 내가 붙인 메모. 메모는 금색 글자와 바탕으로 닉네임과 구분한다 */
export function FriendName({
  nickname,
  memo,
  className,
}: {
  /** 닉네임이 없으면 null */
  nickname: string | null;
  memo: string | null;
  className?: string;
}) {
  const t = useT();
  return (
    <span className={cn("flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5", className)}>
      <span className="max-w-full truncate font-medium">{nickname ?? t("profile.anonymous")}</span>
      {memo && (
        <span
          data-friend-memo
          className="max-w-full truncate rounded-md bg-gold/15 px-1.5 text-[0.86em] leading-[1.6] text-gold"
        >
          <span className="sr-only">{t("friends.memoLabel")}: </span>
          {memo}
        </span>
      )}
    </span>
  );
}
