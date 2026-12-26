"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ComponentType,
  type SyntheticEvent,
} from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { BetaBadge } from "@/components/BetaBadge";
import {
  AwardIcon,
  BookmarkIcon,
  ContactIcon,
  LoginIcon,
  LogoutIcon,
  PersonIcon,
  ShareIcon,
  type IconProps,
} from "@/components/icons";
import { usePhone } from "@/components/phone-dialog";
import { sharePage } from "@/components/share";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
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

/** 이용자가 의견을 보낼 곳 */
const CONTACT_EMAIL = "kwngmink@gmail.com";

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

interface MenuEntry {
  Icon: ComponentType<IconProps>;
  label: string;
  beta?: boolean;
  /** 옮겨 갈 주소. 없으면 onSelect 를 부른다 */
  href?: string;
  onSelect?: () => void;
}

function EntryBody({ Icon, label, beta }: MenuEntry) {
  return (
    <>
      <Icon />
      <span className="flex items-center gap-1.5">
        {label}
        {beta && <BetaBadge />}
      </span>
    </>
  );
}

/** 앱바 오른쪽 위의 프로필 버튼. 누르면 메뉴가, 휴대폰에서는 바텀시트가 뜬다 */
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

  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** 시트가 다 닫히면 내 정보를 연다. 두 창이 겹쳐 움직이거나 초점을 다투지 않는다 */
  const [infoNext, setInfoNext] = useState(false);
  const showInfoNext = () => {
    setInfoNext(false);
    setShowingInfo(true);
  };

  // 휴대폰을 펴거나 돌려 메뉴와 시트가 바뀌면 열려 있던 것을 닫는다
  const [wasPhone, setWasPhone] = useState(phone);
  if (phone !== wasPhone) {
    setWasPhone(phone);
    setOpen(false);
    if (infoNext) showInfoNext();
  }

  const close = () => setOpen(false);
  // 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 열려 있지 않게 한다
  useLayoutEffect(() => () => setOpen(false), []);
  const { attach, grab } = useSheet(open && phone, close);

  const entries: MenuEntry[] = [
    ...(signedIn ? [] : [{ Icon: LoginIcon, label: "로그인", href: "/login" }]),
    ...(signedIn && myShelfHref ? [{ Icon: BookmarkIcon, label: "내 책장", href: myShelfHref }] : []),
    { Icon: ShareIcon, label: "공유하기", onSelect: () => void sharePage(notify, shareParam) },
    { Icon: AwardIcon, label: "어워드", beta: true, href: rankHref },
    ...(signedIn
      ? [
          {
            Icon: PersonIcon,
            label: "내 정보",
            onSelect: () => (phone ? setInfoNext(true) : setShowingInfo(true)),
          },
        ]
      : []),
    { Icon: ContactIcon, label: "문의하기", href: `mailto:${CONTACT_EMAIL}` },
    ...(signedIn ? [{ Icon: LogoutIcon, label: "로그아웃", onSelect: () => start(() => signOut()) }] : []),
  ];

  // 휴대폰에서는 같은 버튼이 메뉴 대신 시트를 연다. 버튼을 바꿔 끼우면 초점을 잃는다
  const skipMenu = (event: SyntheticEvent & { preventBaseUIHandler: () => void }) =>
    event.preventBaseUIHandler();
  const opensSheet = phone && {
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
    onPointerDown: skipMenu,
    onMouseDown: skipMenu,
    onKeyDown: skipMenu,
    onKeyUp: skipMenu,
    onClick: (event: Parameters<typeof skipMenu>[0]) => {
      skipMenu(event);
      setInfoNext(false);
      setOpen(true);
    },
  };

  return (
    <>
      <DropdownMenu open={open && !phone} onOpenChange={(next) => !phone && setOpen(next)}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...opensSheet}
          render={
            <Button
              variant="outline"
              size={signedIn ? "lg" : "icon"}
              aria-label={signedIn ? `${name}, 프로필 메뉴` : "프로필 메뉴"}
              title="프로필 메뉴"
              // 보이는 높이는 40px, 누르는 자리는 48px
              className={cn(
                "touch-target size-[40px] rounded-full",
                signedIn && "w-auto min-w-0 shrink pr-3.5 pl-2.5",
              )}
            />
          }
        >
          <PersonIcon className={signedIn ? "size-5" : "size-6"} />
          {signedIn && (
            <span className="flex min-w-0">
              {/* 길면 이름만 줄이고 "님"은 남긴다 */}
              <span className="max-w-24 truncate sm:max-w-40">{nickname ?? ANONYMOUS}</span>
              {nickname && <span className="shrink-0">님</span>}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-52">
          {entries.map((entry) => (
            <DropdownMenuItem
              key={entry.label}
              className="h-11 gap-3 px-3"
              render={entry.href ? <Link href={entry.href} /> : undefined}
              onClick={entry.onSelect}
            >
              <EntryBody {...entry} />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {phone && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={(opened) => !opened && infoNext && showInfoNext()}
        >
          <DialogContent
            ref={attach}
            finalFocus={buttonRef}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel="메뉴 닫기" onClose={close} onGrab={grab}>
              <DialogTitle className="sr-only">프로필 메뉴</DialogTitle>
            </SheetHead>
            {/* 내려가는 동안 손가락 밑으로 지나가는 다른 항목이 눌리지 않게 한다 */}
            <ul className="min-h-0 overflow-y-auto overscroll-contain in-data-closed:pointer-events-none">
              {entries.map((entry) => {
                const props = {
                  className:
                    "flex min-h-12 w-full items-center gap-4 px-5 py-2 text-left text-base -outline-offset-2 active:bg-accent [&>svg]:shrink-0",
                  // 공유 창은 누른 그 순간에 불러야 브라우저가 막지 않는다
                  onClick: () => {
                    entry.onSelect?.();
                    close();
                  },
                  children: <EntryBody {...entry} />,
                };
                return (
                  <li key={entry.label}>
                    {entry.href ? <Link href={entry.href} {...props} /> : <button type="button" {...props} />}
                  </li>
                );
              })}
            </ul>
          </DialogContent>
        </Dialog>
      )}
      {signedIn && (
        <AccountDialog
          open={showingInfo}
          onOpenChange={setShowingInfo}
          finalFocus={buttonRef}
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
