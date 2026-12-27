"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { isPublicId } from "@/lib/public-id";
import { AwardIcon, FriendsIcon, HomeIcon, LibraryIcon } from "./icons";
import { noteScreen, noteViewer } from "./leave-shelf";
import styles from "./toolbar.module.css";

type Tab = "home" | "library" | "rank" | "friends";

const TABS = [
  { tab: "home", label: "nav.stand", Icon: HomeIcon },
  { tab: "library", label: "nav.libraryPublic", Icon: LibraryIcon },
  { tab: "friends", label: "nav.friends", Icon: FriendsIcon },
  { tab: "rank", label: "nav.awards", Icon: AwardIcon },
] as const;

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

interface ToolbarProps {
  /** 보는 사람의 책장. 다른 화면으로 곧장 들어왔을 때 홈이 되는 곳 */
  viewerShelf: string | null;
}

/** 독서기록부(home) · 내 서재(library) · 둘러보기(friends) · 어워드(rank)를 오간다. 공통 틀에 있어 화면이 바뀌어도 그대로 남는다 */
export function Toolbar({ viewerShelf }: ToolbarProps) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const shelf = /^\/s\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const year = params.get("year");
  /** 툴바에 없는 화면(고객센터)이면 null */
  const here = ((): Tab | null => {
    if (shelf) return params.get("view") === "library" ? "library" : "home";
    if (pathname === "/rank") return "rank";
    return pathname === "/friends" ? "friends" : null;
  })();
  const search = params.toString();
  useEffect(() => noteScreen(search ? `${pathname}?${search}` : pathname), [pathname, search]);
  useEffect(() => noteViewer(viewerShelf), [viewerShelf]);
  /** 새 화면이 오기 전에 누른 것부터 바꾼다 */
  const [current, setCurrent] = useOptimistic<Tab | null>(here);

  // 다른 화면에 가 있는 동안에도 보던 책장과 연도를 기억한다
  const [last, setLast] = useState({ shelf, year });
  if (shelf && (last.shelf !== shelf || last.year !== year)) setLast({ shelf, year });

  const from = params.get("from");
  const home = shelf ?? (from && isPublicId(from) ? from : viewerShelf);
  /** 두 번째 버튼이 내 책으로 가는지. 버튼의 폭은 이름과 상관없이 같아 이름만 바뀐다 */
  const isMine = home !== null && home === viewerShelf;
  const hrefOf = (tab: Tab) => {
    if (tab === "friends") return "/friends";
    if (tab === "rank") return home ? `/rank?from=${home}` : "/rank";
    if (!home) return "/"; // 로그인하지 않았으면 소개 화면으로 간다
    const query = new URLSearchParams();
    if (last.shelf === home && last.year) query.set("year", last.year);
    if (tab === "library") query.set("view", "library");
    return `/s/${home}${query.size > 0 ? `?${query}` : ""}`;
  };

  /** 이 화면 바로 앞이 보던 책장인지. 그러면 돌아올 때 서버를 기다리지 않고 남아 있는 화면을 바로 보인다 */
  const cameFromShelf = useRef(false);
  const returning = useRef(false);

  const go = (tab: Tab, href: string) => {
    if (returning.current || (tab === here && current === here)) return;
    // 이웃의 책장을 보다가 둘러보기에 왔으면 독서기록부는 내 책장이다. 그때는 돌아가지 않고 새로 연다
    if (!shelf && isShelfTab(tab) && cameFromShelf.current && last.shelf === home) {
      cameFromShelf.current = false;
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
    cameFromShelf.current = shelf !== null && !isShelfTab(tab);
    startTransition(() => {
      setCurrent(tab);
      // 다른 곳으로 가려다 되돌아왔다. 가던 것을 그만둔다
      if (tab === here) window.history.replaceState(null, "", window.location.href);
      // 홈과 내 서재는 한 주소의 두 모습이라 서버에 묻지 않는다
      else if (shelf && isShelfTab(tab)) window.history.pushState(null, "", href);
      else router.push(href);
    });
  };

  return (
    <nav aria-label={t("nav.label")} className={styles.toolbar}>
      {TABS.map(({ tab, label, Icon }) => {
        const href = hrefOf(tab);
        return (
          <Link
            key={tab}
            href={href}
            prefetch={shelf && isShelfTab(tab) ? false : null}
            aria-current={tab === current ? "page" : undefined}
            className={styles.item}
            onNavigate={(event) => {
              event.preventDefault();
              go(tab, href);
            }}
          >
            {/* 고른 화면의 바탕은 밝다 */}
            <Icon filled={tab === current} onLight={tab === current} />
            <span className={styles.label}>{t(tab === "library" && isMine ? "nav.library" : label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
