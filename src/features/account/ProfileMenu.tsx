"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/features/bookshelf/use-toast";
import { cn } from "@/lib/utils";
import { AccountDialog } from "./AccountDialog";
import { signOut } from "./actions";

interface ProfileMenuProps {
  signedIn: boolean;
  /** 내 책장이 아닌 곳을 보고 있을 때 내 책장으로 돌아가는 주소 */
  myShelfHref?: string | null;
  rankHref: string;
  /** 공유할 주소에 남길 값의 이름(순위의 연도). 나머지는 뺀다 */
  shareParam?: string;
}

const item = "h-10 px-3";

/** 앱바 오른쪽 위의 프로필 버튼 */
export function ProfileMenu({ signedIn, myShelfHref, rankHref, shareParam }: ProfileMenuProps) {
  const [showingInfo, setShowingInfo] = useState(false);
  const { toast, notify } = useToast();
  const [, start] = useTransition();

  /** 지금 보는 화면의 공개 주소를 건넨다. 따로 링크를 만들지 않는다 */
  const share = async () => {
    const { origin, pathname, searchParams } = new URL(window.location.href);
    const kept = shareParam && searchParams.get(shareParam);
    const url = origin + pathname + (kept ? `?${new URLSearchParams({ [shareParam]: kept })}` : "");
    try {
      if (navigator.share) await navigator.share({ title: "마이북스탠드", url });
      else {
        await navigator.clipboard.writeText(url);
        notify("주소를 복사했습니다");
      }
    } catch (error) {
      // 공유 창을 그냥 닫은 것은 실패가 아니다
      if (!(error instanceof DOMException && error.name === "AbortError")) notify("공유하지 못했습니다");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-lg"
              aria-label="프로필 메뉴"
              title="프로필 메뉴"
              className="rounded-full"
            />
          }
        >
          <UserRound className="size-4.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
          {!signedIn && (
            <DropdownMenuItem className={item} render={<Link href="/login" />}>
              로그인
            </DropdownMenuItem>
          )}
          {signedIn && myShelfHref && (
            <DropdownMenuItem className={item} render={<Link href={myShelfHref} />}>
              내 책장
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className={item} onClick={() => void share()}>
            공유하기
          </DropdownMenuItem>
          <DropdownMenuItem className={item} render={<Link href={rankHref} />}>
            북 오브 더 이어
          </DropdownMenuItem>
          {signedIn && (
            <>
              <DropdownMenuItem className={item} onClick={() => setShowingInfo(true)}>
                내 정보
              </DropdownMenuItem>
              <DropdownMenuItem className={item} onClick={() => start(() => signOut())}>
                로그아웃
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {signedIn && <AccountDialog open={showingInfo} onOpenChange={setShowingInfo} />}
      <p
        role="status"
        className={cn(
          "pointer-events-none fixed inset-x-4 top-16 z-20 mx-auto w-fit rounded-lg bg-foreground px-4 py-2 text-center text-sm font-medium text-background transition-opacity",
          !toast && "opacity-0",
        )}
      >
        {toast}
      </p>
    </>
  );
}
