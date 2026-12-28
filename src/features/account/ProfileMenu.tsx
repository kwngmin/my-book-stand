"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, useTransition, type ComponentType } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { ColorModeDialog } from "@/components/ColorModeDialog";
import {
  AccountIcon,
  ColorModeIcon,
  ContactIcon,
  ExportIcon,
  LoginIcon,
  LogoutIcon,
  SupportIcon,
  type IconProps,
} from "@/components/icons";
import { LeavingIndicator } from "@/components/Loading";
import { useMenuOrSheet } from "@/components/menu-or-sheet";
import { announceNickname, onNickname } from "@/components/my-shelf";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExportDialog } from "@/features/export/ExportDialog";
import { InquiryDialog } from "@/features/inquiry/InquiryDialog";
import { useToast } from "@/features/bookshelf/use-toast";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AccountDialog } from "./AccountDialog";
import { signOut } from "./actions";
import type { LoginProvider } from "./provider";

/** 보는 사람 자신. 앱바와 함께 와서, 내 정보 창은 서버에 묻지 않고 이 값을 바로 보인다 */
export interface MenuViewer {
  publicId: string;
  /** 정하지 않았으면 null */
  nickname: string | null;
  /** 가입한 간편 로그인. 모르는 곳이면 null */
  provider: LoginProvider | null;
  joinedAt: Date;
}

interface ProfileMenuProps {
  /** 로그인하지 않았으면 null */
  viewer: MenuViewer | null;
}

interface MenuEntry {
  Icon: ComponentType<IconProps>;
  label: string;
  /** 옮겨 갈 주소. 없으면 onSelect 를 부른다 */
  href?: string;
  onSelect?: () => void;
  /** 이 항목 아래에 구분선을 긋는다 */
  divided?: boolean;
}

function EntryBody({ Icon, label }: MenuEntry) {
  return (
    <>
      <Icon />
      {label}
    </>
  );
}

/** 앱바 오른쪽 위의 프로필 버튼. 누르면 메뉴가, 휴대폰에서는 바텀시트가 뜬다 */
export function ProfileMenu({ viewer }: ProfileMenuProps) {
  const t = useT();
  const signedIn = viewer !== null;
  const router = useRouter();
  /** 방금 바꾼 닉네임. 서버의 값을 기다리지 않고 보여 준다 */
  const [renamed, setRenamed] = useState<string | null>(null);
  const sent = viewer?.nickname ?? null;
  // 서버의 값이 바뀌어 왔으면 그것이 새것이다(다른 기기에서 바꾼 것일 수도 있다)
  const [wasSent, setWasSent] = useState(sent);
  if (sent !== wasSent) {
    setWasSent(sent);
    setRenamed(null);
  }
  const nickname = renamed ?? sent;
  const rename = useCallback(
    (changed: string) => {
      setRenamed(changed);
      router.refresh(); // 미리 받아 둔 다른 화면에도 새 이름이 나오게 한다
    },
    [router],
  );
  const mine = viewer?.publicId;
  useEffect(() => (mine ? onNickname(mine, rename) : undefined), [mine, rename]);
  const suffix = t("profile.suffix");
  const name = nickname ? nickname + suffix : t("profile.anonymous");
  /** 메뉴에서 띄운 창 */
  const [showing, setShowing] = useState<"info" | "export" | "theme" | "inquiry" | null>(null);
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
    ...(signedIn
      ? [
          {
            Icon: ExportIcon,
            label: t("profile.exportLog"),
            onSelect: () => show("export"),
            divided: true,
          },
          { Icon: AccountIcon, label: t("profile.info"), onSelect: () => show("info") },
        ]
      : []),
    { Icon: ColorModeIcon, label: t("profile.theme"), onSelect: () => show("theme") },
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
        <DropdownMenuContent
          align="end"
          sideOffset={6}
          finalFocus={focusAfterMenu}
          className="w-max max-w-(--available-width) min-w-52"
        >
          {entries.map((entry) => (
            <Fragment key={entry.label}>
              <DropdownMenuItem
                className="min-h-11 gap-3 px-3 break-keep wrap-anywhere"
                render={entry.href ? <Link href={entry.href} /> : undefined}
                onClick={entry.onSelect}
              >
                <EntryBody {...entry} />
              </DropdownMenuItem>
              {entry.divided && <DropdownMenuSeparator />}
            </Fragment>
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
                    "flex min-h-12 w-full items-center gap-4 px-5 py-2 text-left text-base break-keep wrap-anywhere -outline-offset-2 active:bg-accent [&>svg]:shrink-0",
                  onClick: () => {
                    entry.onSelect?.();
                    close();
                  },
                  children: <EntryBody {...entry} />,
                };
                return (
                  // 위 메뉴의 구분선과 같은 간격이다. 목록에는 항목만 둔다
                  <li key={entry.label} className={cn(entry.divided && "mb-1 border-b pb-1")}>
                    {entry.href ? <Link href={entry.href} {...props} /> : <button type="button" {...props} />}
                  </li>
                );
              })}
            </ul>
          </DialogContent>
        </Dialog>
      )}
      {viewer && (
        <AccountDialog
          viewer={{ ...viewer, nickname }}
          open={showing === "info"}
          onOpenChange={(opened) => setShowing(opened ? "info" : null)}
          finalFocus={buttonRef}
          onRenamed={(changed) => {
            rename(changed);
            announceNickname({ shelf: viewer.publicId, nickname: changed });
          }}
        />
      )}
      {viewer && (
        <ExportDialog
          open={showing === "export"}
          onClose={() => setShowing(null)}
          finalFocus={buttonRef}
          shelfId={viewer.publicId}
        />
      )}
      <ColorModeDialog open={showing === "theme"} onClose={() => setShowing(null)} finalFocus={buttonRef} />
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
