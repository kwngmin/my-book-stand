"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { keptLibrary, loadLibraryAhead } from "@/features/bookshelf/library-memory";
import { useAddBooks } from "@/features/book-search/add-books";
import { useT } from "@/i18n/client";
import { EarlyPress } from "./EarlyPress";
import { useFreshScreens } from "./fresh-screens";
import { AddBookFabIcon, AwardIcon, HomeIcon, LibraryIcon, MenuIcon, MenuOpenIcon, MoreIcon } from "./icons";
import { noteViewer } from "./my-shelf";
import styles from "./navigation.module.css";
import { PUSHES, RAIL, RailMotion } from "./rail-motion";

type Tab = "home" | "library" | "rank" | "more";

const TABS = [
  { tab: "home", label: "nav.stand", Icon: HomeIcon },
  { tab: "library", label: "nav.library", Icon: LibraryIcon },
  { tab: "rank", label: "nav.awards", Icon: AwardIcon },
  { tab: "more", label: "nav.more", Icon: MoreIcon },
] as const;

/** 뜨고 이만큼(ms) 뒤에 내 서재의 목록을 미리 받는다. 화면의 첫 그림과 다투지 않는다 */
const LIBRARY_AHEAD_MS = 400;

/** 책장 주소의 두 모습. 나머지는 따로 있는 화면이다 */
const isShelfTab = (tab: Tab) => tab === "home" || tab === "library";

/** 뒤로 가서 주소가 바뀌면 끝난다 */
const goBack = () =>
  new Promise<void>((resolve) => {
    window.addEventListener("popstate", () => resolve(), { once: true });
    setTimeout(resolve, 1000);
    window.history.back();
  });

const setView = (tab: Tab) => {
  const url = new URL(window.location.href);
  if ((url.searchParams.get("view") === "library") === (tab === "library")) return;
  if (tab === "library") url.searchParams.set("view", "library");
  else url.searchParams.delete("view");
  window.history.replaceState(null, "", url);
};

/**
 * 레일 펼치기. 넓은 화면에서는 내용을 옆으로 밀고 다시 누를 때까지 그대로 있다. 그보다 좁으면 내용 위에 겹쳐 뜨고,
 * 바깥을 누르거나 Esc, 뒤로 가기, 항목을 고르면 닫힌다. 어디에도 저장하지 않아 새로 열면 접힌 모습이다
 */
function useRail(screen: string) {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const motion = useRef<RailMotion>(null);
  const change = (next: boolean) => {
    const nav = navRef.current!;
    motion.current ??= new RailMotion(nav, nav.closest<HTMLElement>("[data-frame]")!);
    motion.current.set(next);
    setOpen(next);
  };
  /** 겹쳐 떠 있을 때만 닫는다 */
  const dismiss = () => {
    if (open && !window.matchMedia(PUSHES).matches) change(false);
  };
  useEffect(() => {
    if (!open) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const close = () => {
      if (window.matchMedia(PUSHES).matches) return;
      motion.current?.set(false);
      setOpen(false);
    };
    window.addEventListener("keydown", (event) => event.key === "Escape" && close(), { signal });
    window.addEventListener("popstate", close, { signal });
    // 휴대폰의 막대가 되거나, 미는 것과 겹치는 것이 바뀌면 움직임 없이 접는다
    for (const query of [RAIL, PUSHES])
      window.matchMedia(query).addEventListener(
        "change",
        () => {
          motion.current?.set(false, true);
          setOpen(false);
        },
        { signal },
      );
    return () => listeners.abort();
  }, [open]);
  useLayoutEffect(() => motion.current?.adopt(), [screen]);
  return { open, navRef, toggle: () => change(!open), dismiss };
}

interface NavigationProps {
  /** 보는 사람의 책장. 로그인하지 않았으면 null */
  viewerShelf: string | null;
}

/** 독서기록부(home) · 내 서재(library) · 어워드(rank) · 더 보기(more)를 오가고, 로그인했으면 책을 추가한다. 공통 틀에 있어 화면이 바뀌어도 그대로 남는다 */
export function Navigation({ viewerShelf }: NavigationProps) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const opened = /^\/s\/([^/]+)/.exec(pathname)?.[1] ?? null;
  // 로그인한 직후 새 틀이 오기 전에는 보는 책장이 내 책장이다
  const home = viewerShelf ?? opened;
  /** 내 책장을 보는 중이면 그 주소. 열 수 없는 남의 주소에서는 null */
  const shelf = opened === home ? home : null;
  const year = params.get("year");
  /** 공지 상세와 개인정보처리방침은 더 보기 안의 화면이다. 네 항목에 없는 화면이면 null */
  const here = ((): Tab | null => {
    if (shelf) return params.get("view") === "library" ? "library" : "home";
    if (pathname === "/rank") return "rank";
    return /^\/(support|privacy)(\/|$)/.test(pathname) ? "more" : null;
  })();
  useEffect(() => noteViewer(viewerShelf), [viewerShelf]);
  // 내 서재의 목록은 화면이 아니라 API 로 받는다. 처음 열 때 기다리지 않게 받아 둔다
  useEffect(() => {
    if (!viewerShelf || keptLibrary(viewerShelf)) return;
    const timer = setTimeout(() => loadLibraryAhead(viewerShelf), LIBRARY_AHEAD_MS);
    return () => clearTimeout(timer);
  }, [viewerShelf]);
  /** 새 화면이 오기 전에 누른 것부터 바꾼다 */
  const [current, setCurrent] = useOptimistic<Tab | null>(here);

  // 다른 화면에 가 있는 동안에도 보던 연도를 기억한다
  const [last, setLast] = useState({ shelf, year });
  if (shelf && (last.shelf !== shelf || last.year !== year)) setLast({ shelf, year });

  const hrefOf = (tab: Tab) => {
    if (tab === "rank") return "/rank";
    if (tab === "more") return "/support";
    if (!home) return "/login";
    const query = new URLSearchParams();
    if (last.shelf === home && last.year) query.set("year", last.year);
    if (tab === "library") query.set("view", "library");
    return `/s/${home}${query.size > 0 ? `?${query}` : ""}`;
  };

  /** 책장에서 여기로 간 화면. 거기 있는 동안은 바로 앞이 보던 책장이라, 돌아올 때 남아 있는 화면을 바로 보인다 */
  const [fromShelfTo, setFromShelfTo] = useState<string | null>(null);
  const cameFromShelf = fromShelfTo === pathname && last.shelf === home;
  // 거기서 더 들어갔으면(공지 상세) 다시 나와도 바로 앞이 책장이 아니다
  if (fromShelfTo && !shelf && fromShelfTo !== pathname) setFromShelfTo(null);
  /** 서버에 묻지 않고 가는 곳은 미리 받지도 않는다 */
  const isAhead = (tab: Tab) => !isShelfTab(tab) || !(shelf || cameFromShelf);
  const renew = useFreshScreens(TABS.flatMap(({ tab }) => (isAhead(tab) ? [hrefOf(tab)] : [])));
  const returning = useRef(false);

  const go = (tab: Tab, href: string) => {
    /** 이미 있는 화면. 더 보기 안의 화면에서 더 보기를 누르면 그 첫 화면으로 간다 */
    const stay = tab === here && (tab !== "more" || pathname === href);
    if (returning.current || (stay && current === here)) return;
    if (!shelf && isShelfTab(tab) && cameFromShelf) {
      returning.current = true;
      startTransition(async () => {
        setCurrent(tab);
        await goBack();
        returning.current = false;
        if (window.location.pathname === `/s/${home}`) setView(tab);
        else router.push(href);
      });
      return;
    }
    startTransition(() => {
      setCurrent(tab);
      if (!stay) setFromShelfTo(shelf !== null && !isShelfTab(tab) ? href : null);
      if (!(shelf && isShelfTab(tab))) renew();
      // 다른 곳으로 가려다 되돌아왔다. 가던 것을 그만둔다
      if (stay) window.history.replaceState(null, "", window.location.href);
      // 홈과 내 서재는 한 주소의 두 모습이라 서버에 묻지 않는다
      else if (shelf && isShelfTab(tab)) window.history.pushState(null, "", href);
      else router.push(href);
    });
  };

  const addBooks = useAddBooks();
  const { open, navRef, toggle, dismiss } = useRail(`${pathname} ${here}`);
  /** 겹쳐 뜬 레일은 초점이 밖으로 나가면 닫는다. 가려진 곳에 초점이 머물지 않는다 */
  const leave = ({ currentTarget, relatedTarget }: FocusEvent) => {
    if (relatedTarget && !currentTarget.contains(relatedTarget)) dismiss();
  };

  return (
    <nav ref={navRef} aria-label={t("nav.label")} className={styles.nav} onBlur={leave}>
      <div
        data-part="scrim"
        data-open={open ? "" : undefined}
        className={styles.scrim}
        // 누르고 있던 버튼에서 초점을 빼앗지 않는다
        onMouseDown={(event) => event.preventDefault()}
        onClick={dismiss}
      />
      <div data-part="sheet" className={styles.sheet} />
      <EarlyPress opensNothing onEarlyPress={(pressed) => pressed.length % 2 && toggle()}>
        {(type) => (
          <button
            type={type}
            aria-label={t("nav.menu")}
            aria-expanded={open}
            title={t("nav.menu")}
            data-press
            className={styles.menu}
            onClick={(event) => {
              // 사파리는 누른 버튼에 초점을 주지 않는다
              event.currentTarget.focus({ preventScroll: true });
              toggle();
            }}
          >
            <span data-part="menu">
              <MenuIcon />
            </span>
            <span data-part="menu-open">
              <MenuOpenIcon />
            </span>
          </button>
        )}
      </EarlyPress>
      {viewerShelf && (
        <EarlyPress onEarlyPress={addBooks.open}>
          {(type) => (
            <button
              type={type}
              aria-label={t("add.title")}
              aria-haspopup="dialog"
              title={t("add.title")}
              data-fab
              data-press
              className={styles.fab}
              onClick={() => {
                dismiss();
                addBooks.open();
              }}
            >
              <span className={styles.fabClip}>
                <span data-part="fab-face" className={styles.fabFace}>
                  <span aria-hidden data-part="fab-label" className={styles.fabLabel}>
                    {t("add.title")}
                  </span>
                </span>
              </span>
              <AddBookFabIcon />
            </button>
          )}
        </EarlyPress>
      )}
      {TABS.map(({ tab, label, Icon }) => {
        const href = hrefOf(tab);
        return (
          <Link
            key={tab}
            href={href}
            prefetch={isAhead(tab)}
            aria-current={tab !== current ? undefined : tab === "more" && pathname !== href ? "true" : "page"}
            data-press
            data-part="item"
            className={styles.item}
            onNavigate={(event) => {
              event.preventDefault();
              dismiss();
              go(tab, href);
            }}
          >
            <span className={styles.body}>
              <span className={styles.icon}>
                <span data-part="tone" className={styles.tone} />
                <Icon filled={tab === current} />
              </span>
              <span data-part="label" className={styles.label}>
                {t(label)}
              </span>
              {/* 펼치는 동안 아이콘 아래에서 사라지는 이름 */}
              <span aria-hidden data-part="under" data-label={t(label)} className={styles.under} />
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
