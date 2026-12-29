"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BackIcon } from "@/components/icons";
import { KeptScroll } from "@/components/KeptScroll";
import { barTitle } from "@/features/bookshelf/bar-button";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./more.module.css";

const ROOT = "/support";
/** more.module.css 와 같은 조건 */
const TWO_PANES = "(min-width: 840px) and (min-height: 480.02px)";

const watchPanes = (notify: () => void) => {
  const query = window.matchMedia(TWO_PANES);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useTwoPanes = () =>
  useSyncExternalStore(
    watchPanes,
    () => window.matchMedia(TWO_PANES).matches,
    () => false,
  );

interface PanesProps {
  /** 개인정보처리방침과 공지의 목록 */
  list: ReactNode;
  /** 고른 것. 더 보기의 첫 화면에서는 가장 새 공지이고, 두 열일 때만 보인다 */
  children: ReactNode;
}

/**
 * 더 보기 · 공지 상세 · 개인정보처리방침의 틀. 좁으면 목록과 상세 가운데 주소가 가리키는 하나만 보이고, 넓으면 나란히 선다.
 * 틀은 세 주소에서 그대로 남아, 다른 공지를 골라도 목록은 보던 자리에 있다
 */
export function MorePanes(props: PanesProps) {
  const pathname = usePathname();
  // 다른 화면으로 떠나면 가려진 채 남는다. 그동안에는 보던 것을 붙든다
  const [at, setAt] = useState(pathname);
  if (pathname !== at && /^\/(support|privacy)(\/|$)/.test(pathname)) setAt(pathname);
  return <Panes {...props} root={at === ROOT} />;
}

/** 주소를 아직 모를 때는 상세로 친다. 더 보기의 첫 화면은 미리 그려 두어 기다리지 않는다 */
export function Panes({ list, children, root = false }: PanesProps & { root?: boolean }) {
  const t = useT();
  const title = t("nav.more");
  // 떠난 화면은 가려진 채 남지만 이 정리는 떠날 때 돈다
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.setAttribute("data-still", "");
    return () => page.removeAttribute("data-still");
  }, []);
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden">
      <div data-slide="full" className={bars.bar}>
        {root ? (
          <h1 className={barTitle}>{title}</h1>
        ) : (
          <>
            <p className={cn(barTitle, styles.wideOnly)}>{title}</p>
            <p className={cn(barTitle, styles.narrowOnly)}>
              <Link
                href={ROOT}
                className="-ml-[8px] inline-flex h-12 items-center gap-1 rounded-md pr-3 pl-1 -outline-offset-2"
              >
                <BackIcon />
                {title}
              </Link>
            </p>
          </>
        )}
      </div>
      <div data-slide="full" data-view={root ? "list" : "detail"} className={styles.panes}>
        <div className={styles.list}>
          <Pane>{list}</Pane>
        </div>
        <div className={styles.detail}>{children}</div>
      </div>
    </main>
  );
}

/** 따로 스크롤되는 한 열 */
export const Pane = ({ children }: { children: ReactNode }) => (
  <KeptScroll className={styles.pane}>
    <div className={cn("takes-spare", styles.inner)}>{children}</div>
  </KeptScroll>
);

/** 목록에서 고르는 것. shownFirst 는 더 보기의 첫 화면에서 옆 열에 보이는 것이다 */
export function PaneLink({
  href,
  shownFirst = false,
  prefetch,
  className,
  children,
}: {
  href: string;
  shownFirst?: boolean;
  prefetch?: boolean | "auto";
  className: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const twoPanes = useTwoPanes();
  const here = pathname === href;
  const beside = shownFirst && pathname === ROOT;
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-current={here ? "page" : beside && twoPanes ? "true" : undefined}
      data-selected={here || beside ? "" : undefined}
      className={className}
    >
      {children}
    </Link>
  );
}
