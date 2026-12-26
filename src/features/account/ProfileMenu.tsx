"use client";

import { BookMarked, LogIn, LogOut, Share2, Trophy, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sharePage } from "@/components/share";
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
import { ANONYMOUS } from "./nickname";

/** 보는 사람 자신. 닉네임이 없으면 null */
export interface MenuViewer {
  nickname: string | null;
}

interface ProfileMenuProps {
  /** 로그인하지 않았으면 null */
  viewer: MenuViewer | null;
  /** 내 책장이 아닌 곳을 보고 있을 때 내 책장으로 돌아가는 주소 */
  myShelfHref?: string | null;
  rankHref: string;
  /** 공유할 주소에 남길 값의 이름(순위의 연도). 나머지는 뺀다 */
  shareParam?: string;
}

const item = "h-10 gap-2.5 px-3";

/** 앱바 오른쪽 위의 프로필 버튼 */
export function ProfileMenu({ viewer, myShelfHref, rankHref, shareParam }: ProfileMenuProps) {
  const signedIn = viewer !== null;
  const router = useRouter();
  /** 방금 바꾼 닉네임. 서버의 값을 기다리지 않고 보여 준다 */
  const [renamed, setRenamed] = useState<string | null>(null);
  const nickname = renamed ?? viewer?.nickname;
  const name = nickname ? `${nickname}님` : ANONYMOUS;
  const [showingInfo, setShowingInfo] = useState(false);
  const { toast, notify } = useToast();
  const [, start] = useTransition();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size={signedIn ? "lg" : "icon-lg"}
              aria-label={signedIn ? `${name}, 프로필 메뉴` : "프로필 메뉴"}
              title="프로필 메뉴"
              className={cn("rounded-full", signedIn && "min-w-0 shrink pr-3.5 pl-2.5")}
            />
          }
        >
          <UserRound className="size-4.5" aria-hidden />
          {signedIn && (
            <span className="flex min-w-0">
              {/* 길면 이름만 줄이고 "님"은 남긴다 */}
              <span className="max-w-24 truncate sm:max-w-40">{nickname ?? ANONYMOUS}</span>
              {nickname && <span className="shrink-0">님</span>}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-52">
          {!signedIn && (
            <DropdownMenuItem className={item} render={<Link href="/login" />}>
              <LogIn aria-hidden />
              로그인
            </DropdownMenuItem>
          )}
          {signedIn && myShelfHref && (
            <DropdownMenuItem className={item} render={<Link href={myShelfHref} />}>
              <BookMarked aria-hidden />내 책장
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className={item} onClick={() => void sharePage(notify, shareParam)}>
            <Share2 aria-hidden />
            공유하기
          </DropdownMenuItem>
          <DropdownMenuItem className={item} render={<Link href={rankHref} />}>
            <Trophy aria-hidden />북 오브 더 이어
            <span className="ml-auto rounded-full border border-gold/50 px-1.5 text-[11px] leading-4 font-semibold text-gold">
              베타
            </span>
          </DropdownMenuItem>
          {signedIn && (
            <>
              <DropdownMenuItem className={item} onClick={() => setShowingInfo(true)}>
                <UserRound aria-hidden />내 정보
              </DropdownMenuItem>
              <DropdownMenuItem className={item} onClick={() => start(() => signOut())}>
                <LogOut aria-hidden />
                로그아웃
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {signedIn && (
        <AccountDialog
          open={showingInfo}
          onOpenChange={setShowingInfo}
          onRenamed={(next) => {
            setRenamed(next);
            router.refresh(); // 미리 받아 둔 다른 화면에도 새 이름이 나오게 한다
          }}
        />
      )}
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
