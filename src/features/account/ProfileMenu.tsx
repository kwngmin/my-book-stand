"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ComponentType } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import {
  AccountIcon,
  BookmarkIcon,
  ContactIcon,
  ExportIcon,
  LoginIcon,
  LogoutIcon,
  ShareIcon,
  SupportIcon,
  type IconProps,
} from "@/components/icons";
import { LeavingIndicator } from "@/components/Loading";
import { useMenuOrSheet } from "@/components/menu-or-sheet";
import { sharePage } from "@/components/share";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InquiryDialog } from "@/features/inquiry/InquiryDialog";
import { useToast } from "@/features/bookshelf/use-toast";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AccountDialog } from "./AccountDialog";
import { signOut } from "./actions";

/** 보는 사람 자신. 닉네임이 없으면 null */
export interface MenuViewer {
  nickname: string | null;
}

interface ProfileMenuProps {
  /** 로그인하지 않았으면 null */
  viewer: MenuViewer | null;
  /** 내 책장이 아닌 곳을 보고 있을 때 내 책장으로 돌아가는 주소 */
  myShelfHref?: string | null;
  /** 공유할 주소에 남길 값의 이름(순위의 연도). 나머지는 뺀다 */
  shareParam?: string;
}

interface MenuEntry {
  Icon: ComponentType<IconProps>;
  label: string;
  /** 이름 바로 옆의 작은 표시. 낭독기에도 이름에 이어 읽힌다 */
  badge?: string;
  /** 옮겨 갈 주소. 없으면 onSelect 를 부른다 */
  href?: string;
  onSelect?: () => void;
}

function EntryBody({ Icon, label, badge }: MenuEntry) {
  return (
    <>
      <Icon />
      {badge ? (
        <span className="flex items-center gap-2">
          {label}{" "}
          <span className="shrink-0 rounded-full border border-gold/50 px-1.5 text-[11px] leading-4 font-semibold whitespace-nowrap text-gold">
            {badge}
          </span>
        </span>
      ) : (
        label
      )}
    </>
  );
}

/** 앱바 오른쪽 위의 프로필 버튼. 누르면 메뉴가, 휴대폰에서는 바텀시트가 뜬다 */
export function ProfileMenu({ viewer, myShelfHref, shareParam }: ProfileMenuProps) {
  const t = useT();
  const signedIn = viewer !== null;
  const router = useRouter();
  /** 방금 바꾼 닉네임. 서버의 값을 기다리지 않고 보여 준다 */
  const [renamed, setRenamed] = useState<string | null>(null);
  const nickname = renamed ?? viewer?.nickname;
  const suffix = t("profile.suffix");
  const name = nickname ? nickname + suffix : t("profile.anonymous");
  /** 메뉴에서 띄운 창 */
  const [showing, setShowing] = useState<"info" | "inquiry" | null>(null);
  const { toast, notify } = useToast();
  const [leaving, start] = useTransition();

  const buttonRef = useRef<HTMLButtonElement>(null);
  /** 시트가 다 닫히면 띄울 창(문의하기는 기다리지 않는다). 두 창이 겹쳐 움직이거나 초점을 다투지 않는다 */
  const [next, setNext] = useState<typeof showing>(null);
  const showNext = () => {
    setNext(null);
    setShowing(next);
  };

  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet(() => setNext(null));
  /** 문의 창으로 넘어갈 때는 닫히는 메뉴가 초점을 프로필 버튼으로 되가져가지 않게 한다 */
  const focusAfterMenu = () => (showing === "inquiry" ? false : buttonRef.current);
  // 시트가 닫히던 중에 메뉴로 바뀌면 다 닫혔다는 소식이 오지 않는다
  const [wasPhone, setWasPhone] = useState(phone);
  if (phone !== wasPhone) {
    setWasPhone(phone);
    if (next) showNext();
  }

  // 이 버튼은 화면을 옮겨도 남는다. 띄운 창은 그 화면에 두고 간다
  const pathname = usePathname();
  const [wasAt, setWasAt] = useState(pathname);
  if (pathname !== wasAt) {
    setWasAt(pathname);
    setNext(null);
    setShowing(null);
  }

  const close = () => setOpen(false);
  const show = phone ? setNext : setShowing;
  const { attach, grab } = useSheet(open && phone, close);

  const entries: MenuEntry[] = [
    ...(signedIn ? [] : [{ Icon: LoginIcon, label: t("profile.login"), href: "/login" }]),
    ...(signedIn && myShelfHref
      ? [{ Icon: BookmarkIcon, label: t("profile.myShelf"), href: myShelfHref }]
      : []),
    ...(signedIn
      ? [
          { Icon: AccountIcon, label: t("profile.info"), onSelect: () => show("info") },
          {
            Icon: ExportIcon,
            label: t("profile.export"),
            badge: t("profile.exportBadge"),
            onSelect: () => notify(t("profile.exportSoon")),
          },
        ]
      : []),
    { Icon: ShareIcon, label: t("profile.share"), onSelect: () => void sharePage(t, notify, shareParam) },
    { Icon: SupportIcon, label: t("profile.support"), href: "/support" },
    // 누른 그 순간에 열어야 iOS 가 자판을 올린다. 시트가 내려가기를 기다리지 않고 그 위로 덮는다
    { Icon: ContactIcon, label: t("profile.inquiry"), onSelect: () => setShowing("inquiry") },
    ...(signedIn
      ? [{ Icon: LogoutIcon, label: t("profile.logout"), onSelect: () => start(() => signOut()) }]
      : []),
  ];

  return (
    <>
      <DropdownMenu {...menu}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...trigger}
          render={
            <Button
              variant="tonal"
              size="lg"
              aria-label={signedIn ? t("profile.menuOf", { name }) : t("profile.menu")}
              title={t("profile.menu")}
              // 보이는 높이는 40px, 누르는 자리는 48px
              className="touch-target h-[40px] min-w-[48px] shrink rounded-full px-3.5"
            />
          }
        >
          {signedIn ? (
            <span className="flex min-w-0">
              {/* 길면 이름만 줄이고 뒤에 붙는 부름말은 남긴다 */}
              <span className="max-w-24 truncate sm:max-w-32 md:max-w-40">
                {nickname ?? t("profile.anonymous")}
              </span>
              {nickname && suffix && <span className="shrink-0">{suffix}</span>}
            </span>
          ) : (
            t("profile.short")
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} finalFocus={focusAfterMenu} className="min-w-52">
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
          onOpenChangeComplete={(opened) => !opened && next && showNext()}
        >
          <DialogContent
            ref={attach}
            finalFocus={focusAfterMenu}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel={t("profile.close")} onClose={close} onGrab={grab}>
              <DialogTitle className="sr-only">{t("profile.menu")}</DialogTitle>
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
          open={showing === "info"}
          onOpenChange={(opened) => setShowing(opened ? "info" : null)}
          finalFocus={buttonRef}
          onRenamed={(changed) => {
            setRenamed(changed);
            router.refresh(); // 미리 받아 둔 다른 화면에도 새 이름이 나오게 한다
          }}
        />
      )}
      {leaving && <LeavingIndicator />}
      <InquiryDialog
        open={showing === "inquiry"}
        onClose={() => setShowing(null)}
        finalFocus={buttonRef}
        onSent={() => notify(t("inquiry.sent"))}
      />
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
