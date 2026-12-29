"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentType,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { barIcon } from "@/components/bar-icon";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { ColorModeDialog } from "@/components/ColorModeDialog";
import { EarlyPress } from "@/components/EarlyPress";
import {
  AccountIcon,
  ColorModeIcon,
  ContactIcon,
  LanguageIcon,
  LoginIcon,
  LogoutIcon,
  type IconProps,
} from "@/components/icons";
import { LanguageDialog, LanguagePicker } from "@/components/LanguagePicker";
import { LeavingIndicator } from "@/components/Loading";
import { useMenuOrSheet } from "@/components/menu-or-sheet";
import { announceNickname, onNickname } from "@/components/my-shelf";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { ExportSection } from "@/features/export/ExportSection";
import { useExport } from "@/features/export/use-export";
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
}

/** 메뉴의 항목들. 휴대폰의 시트에서는 화면 끝까지, 데스크톱에서는 둥근 줄이다 */
function Entries({ entries, onPick }: { entries: MenuEntry[]; onPick: () => void }) {
  return (
    <ul>
      {entries.map(({ Icon, label, href, onSelect }) => {
        const props = {
          className:
            "flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-1 text-left -outline-offset-2 hover:bg-accent active:bg-accent wrap-anywhere phone:min-h-12 phone:gap-4 phone:rounded-none phone:px-5 phone:py-2 phone:text-base [&>svg]:shrink-0 not-phone:[&>svg]:size-4",
          onClick: () => {
            onSelect?.();
            onPick();
          },
          children: (
            <>
              <Icon />
              {label}
            </>
          ),
        };
        return (
          <li key={label}>{href ? <Link href={href} {...props} /> : <button type="button" {...props} />}</li>
        );
      })}
    </ul>
  );
}

/** 구분선. 양 끝을 위아래의 글과 버튼에 맞춘다 */
const Divider = () => <hr className="mx-3 my-1 phone:mx-5" />;

/** 줄이 밀리다 멈춘 뒤 이만큼(ms)은 막 밀려온 것으로 본다. 두 번 누르는 사이가 이쯤이다 */
const SETTLE_MS = 300;

/**
 * 내려받기 묶음의 상태 글과 버튼이 열리고 접히면 그 아래의 줄이 모두 밀린다. 다른 것을 누르던 손가락 밑으로
 * 막 들어온 줄은 누른 것으로 치지 않는다. 시트는 아래가 고정이라 줄이 움직이지 않는다. 다 들어가지 않아 안에서 구를 때만 밀린다
 */
function useShiftGuard(phone: boolean) {
  const shiftedAt = useRef(-Infinity);
  /** 내려받기 묶음에 단다 */
  const watch = useCallback(
    (above: HTMLElement | null) => {
      if (!above) return;
      let height = above.offsetHeight;
      const observer = new ResizeObserver(() => {
        if (above.offsetHeight === height) return;
        height = above.offsetHeight;
        const body = above.closest("[data-menu-body]")!;
        if (!phone || body.scrollHeight > body.clientHeight + 1) shiftedAt.current = performance.now();
      });
      observer.observe(above);
      return () => observer.disconnect();
    },
    [phone],
  );
  /** 밀리는 줄들에 단다. 키보드로 누른 것(detail 이 0)은 막지 않는다 */
  const onClickCapture = (event: MouseEvent) => {
    if (event.detail === 0 || performance.now() - shiftedAt.current > SETTLE_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };
  return { watch, onClickCapture };
}

/** 메뉴처럼 위아래 방향키와 Home · End 로도 옮겨 다닌다. Tab 은 그대로 된다 */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-menu-body] :is(a, button)")]
    // 접혀 있는 버튼은 뺀다
    .filter((el) => !el.closest("[inert]"));
  const at = stops.indexOf(document.activeElement as HTMLElement);
  const to = {
    ArrowDown: stops[at + 1] ?? stops[0],
    ArrowUp: stops.at(Math.max(at, 0) - 1),
    Home: stops[0],
    End: stops.at(-1),
  }[event.key];
  if (!to) return;
  event.preventDefault();
  to.focus();
}

/**
 * 앱바 오른쪽의 버튼들. 언어와 화면모드는 휴대폰에서는 메뉴 안에, 그 밖에서는 프로필 버튼의 왼쪽에 아이콘 버튼으로 있다.
 * 어느 쪽인지는 CSS 가 가르므로 첫 그림부터 제자리다. 프로필 버튼을 누르면 메뉴가, 휴대폰에서는 바텀시트가 뜬다. 글과 진행이 함께 있어 role=menu 가 아니라 창(dialog)이다
 */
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
  const [showing, setShowing] = useState<"info" | "language" | "theme" | "inquiry" | null>(null);
  const { toast, notify } = useToast();
  const [leaving, start] = useTransition();

  const buttonRef = useRef<HTMLButtonElement>(null);
  const themeRef = useRef<HTMLButtonElement>(null);
  /** 시트가 다 닫히면 띄울 창(문의하기는 기다리지 않는다). 두 창이 겹쳐 움직이거나 초점을 다투지 않는다 */
  const [next, setNext] = useState<typeof showing>(null);
  const showNext = () => {
    setNext(null);
    setShowing(next);
  };

  /** 내려받는 중에는 화면을 돌리거나 펴도 닫지 않는다 */
  const [hold, setHold] = useState(false);
  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet({ onOpenSheet: () => setNext(null), hold });
  const download = useExport(open, viewer?.publicId);
  if (hold !== download.busy) setHold(download.busy);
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

  const { watch, onClickCapture } = useShiftGuard(phone);
  const list = (...entries: MenuEntry[]) => <Entries entries={entries} onPick={close} />;
  const body = (
    // 내려가는 동안 손가락 밑으로 지나가는 다른 항목이 눌리지 않게 한다
    <div
      data-menu-body
      className="min-h-0 overflow-y-auto overscroll-contain p-1 in-data-closed:pointer-events-none phone:px-0 phone:pb-0 [&:lang(ko)]:break-keep"
    >
      {signedIn && (
        <>
          <div ref={watch}>
            <ExportSection task={download} className="px-3 pt-3 pb-3 phone:px-5 phone:pt-0" />
          </div>
          <Divider />
        </>
      )}
      <div onClickCapture={onClickCapture}>
        {list(
          signedIn
            ? { Icon: AccountIcon, label: t("profile.info"), onSelect: () => show("info") }
            : { Icon: LoginIcon, label: t("profile.login"), href: "/login" },
          // 누른 그 순간에 열어야 iOS 가 자판을 올린다. 시트가 내려가기를 기다리지 않고 그 위로 덮는다
          { Icon: ContactIcon, label: t("profile.inquiry"), onSelect: () => setShowing("inquiry") },
        )}
        {phone && (
          <>
            <Divider />
            {list(
              { Icon: LanguageIcon, label: t("language.title"), onSelect: () => show("language") },
              { Icon: ColorModeIcon, label: t("profile.theme"), onSelect: () => show("theme") },
            )}
          </>
        )}
        {signedIn && (
          <>
            <Divider />
            {list({ Icon: LogoutIcon, label: t("profile.logout"), onSelect: () => start(() => signOut()) })}
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <LanguagePicker className="phone:hidden" />
      <EarlyPress onEarlyPress={() => setShowing("theme")}>
        {(type) => (
          <button
            ref={themeRef}
            type={type}
            aria-label={t("profile.theme")}
            aria-haspopup="dialog"
            aria-expanded={showing === "theme"}
            title={t("profile.theme")}
            onClick={() => setShowing("theme")}
            // 프로필 버튼의 바탕과도 아이콘 버튼 사이만큼(8px) 띄운다
            className={cn(barIcon, "mr-2 phone:hidden")}
          >
            <ColorModeIcon />
          </button>
        )}
      </EarlyPress>
      <Popover {...menu}>
        <PopoverTrigger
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
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={6}
          // 이어서 뜨는 창과, 자리를 넘겨받은 시트의 초점을 빼앗지 않는다
          finalFocus={() => (showing || phone ? false : buttonRef.current)}
          onKeyDown={moveFocus}
          className="w-80"
        >
          <PopoverTitle className="sr-only">{t("profile.menu")}</PopoverTitle>
          {body}
        </PopoverContent>
      </Popover>
      {phone && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={(opened) => !opened && next && showNext()}
        >
          <DialogContent
            ref={attach}
            // 문의 창으로 넘어갈 때는 닫히는 시트가 초점을 되가져가지 않게 한다
            finalFocus={() => (showing === "inquiry" ? false : buttonRef.current)}
            onKeyDown={moveFocus}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel={t("profile.close")} onClose={close} onGrab={grab}>
              <DialogTitle className="sr-only">{t("profile.menu")}</DialogTitle>
            </SheetHead>
            {body}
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
      <LanguageDialog open={showing === "language"} onClose={() => setShowing(null)} finalFocus={buttonRef} />
      <ColorModeDialog
        open={showing === "theme"}
        onClose={() => setShowing(null)}
        finalFocus={phone ? buttonRef : themeRef}
      />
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
          "beside-rail pointer-events-none fixed right-4 left-[calc(var(--side-nav)+16px)] top-16 z-20 mx-auto w-fit rounded-lg bg-foreground px-4 py-2 text-center text-sm font-medium text-background transition-opacity",
          !toast && "opacity-0",
        )}
      >
        {toast}
      </p>
    </>
  );
}
