"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { isPublicId } from "@/lib/public-id";
import { HomeIcon, LibraryIcon, AwardIcon } from "./icons";
import styles from "./toolbar.module.css";

type Tab = "home" | "library" | "rank";

const TABS = [
  { tab: "home", label: "스탠드", Icon: HomeIcon },
  { tab: "library", label: "라이브러리", Icon: LibraryIcon },
  { tab: "rank", label: "어워드", Icon: AwardIcon },
] as const;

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
  /** 보는 사람의 책장. 순위로 곧장 들어왔을 때 홈이 되는 곳 */
  viewerShelf: string | null;
}

/** 스탠드(책장) · 라이브러리 · 어워드를 오간다. 세 화면의 공통 틀에 있어 화면이 바뀌어도 그대로 남는다 */
export function Toolbar({ viewerShelf }: ToolbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const shelf = /^\/s\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const year = params.get("year");
  const here: Tab = !shelf ? "rank" : params.get("view") === "library" ? "library" : "home";
  /** 새 화면이 오기 전에 누른 것부터 바꾼다 */
  const [current, setCurrent] = useOptimistic<Tab>(here);

  // 순위에 가 있는 동안에도 보던 책장과 연도를 기억한다
  const [last, setLast] = useState({ shelf, year });
  if (shelf && (last.shelf !== shelf || last.year !== year)) setLast({ shelf, year });

  const from = params.get("from");
  const home = shelf ?? (from && isPublicId(from) ? from : viewerShelf);
  const hrefOf = (tab: Tab) => {
    if (tab === "rank") return home ? `/rank?from=${home}` : "/rank";
    if (!home) return "/"; // 로그인하지 않았으면 로그인 화면으로 간다
    const query = new URLSearchParams();
    if (last.shelf === home && last.year) query.set("year", last.year);
    if (tab === "library") query.set("view", "library");
    return `/s/${home}${query.size > 0 ? `?${query}` : ""}`;
  };

  /** 순위 바로 앞이 보던 책장인지. 그러면 돌아올 때 서버를 기다리지 않고 남아 있는 화면을 바로 보인다 */
  const cameFromShelf = useRef(false);
  const returning = useRef(false);

  const go = (tab: Tab, href: string) => {
    if (returning.current || (tab === here && current === here)) return;
    if (!shelf && tab !== "rank" && cameFromShelf.current) {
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
    if (shelf) cameFromShelf.current = tab === "rank";
    startTransition(() => {
      setCurrent(tab);
      // 다른 곳으로 가려다 되돌아왔다. 가던 것을 그만둔다
      if (tab === here) window.history.replaceState(null, "", window.location.href);
      // 홈과 라이브러리는 한 주소의 두 모습이라 서버에 묻지 않는다
      else if (shelf && tab !== "rank") window.history.pushState(null, "", href);
      else router.push(href);
    });
  };

  return (
    <nav aria-label="화면" className={styles.toolbar}>
      {TABS.map(({ tab, label, Icon }) => {
        const href = hrefOf(tab);
        return (
          <Link
            key={tab}
            href={href}
            prefetch={shelf && tab !== "rank" ? false : null}
            aria-current={tab === current ? "page" : undefined}
            aria-label={tab === "rank" ? "어워드 베타" : undefined}
            className={styles.item}
            onNavigate={(event) => {
              event.preventDefault();
              go(tab, href);
            }}
          >
            {/* 고른 화면의 바탕은 밝다 */}
            <Icon filled={tab === current} onLight={tab === current} />
            <span className={styles.label}>{label}</span>
            {tab === "rank" && (
              <span className={styles.beta} aria-hidden>
                베타
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
