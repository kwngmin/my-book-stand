"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { BackIcon } from "@/components/icons";
import { KeptScroll } from "@/components/KeptScroll";
import { barTitle } from "@/features/bookshelf/bar-button";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./more.module.css";

const ROOT = "/support";

/**
 * 더 보기 안에서 링크로 옮겼을 때만 새로 보이는 쪽이 서서히 나타나게 표시한다(more.module.css 의 data-fade).
 * 처음 열거나 다른 화면에서 왔을 때, 브라우저가 이미 움직여 보인 뒤로·앞으로 가기에는 표시하지 않는다
 */
function useFade(at: string) {
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<string>(null);
  /** 브라우저가 스스로 움직여 보인(또는 그런지 알 수 없는) 뒤로 가기의 주소 */
  const moved = useRef<string>(null);
  useLayoutEffect(() => {
    const panes = ref.current!;
    const note = (event: PopStateEvent) => {
      if (event.hasUAVisualTransition === false) return;
      // Next 가 먼저 듣고 화면을 벌써 바꾸었을 수 있다. 아직 그리기 전이니 표시만 걷는다
      if (from.current === location.pathname) panes.removeAttribute("data-fade");
      else moved.current = location.pathname;
    };
    window.addEventListener("popstate", note);
    // 다른 화면으로 떠나 가려질 때 돈다
    return () => {
      window.removeEventListener("popstate", note);
      from.current = null;
      panes.removeAttribute("data-fade");
    };
  }, []);
  // 주소와 내용이 함께 바뀐 뒤, 그리기 전이다
  useLayoutEffect(() => {
    ref.current!.toggleAttribute("data-fade", from.current !== null && moved.current !== at);
    from.current = at;
    moved.current = null;
  }, [at]);
  return ref;
}

interface PanesProps {
  /** 개인정보처리방침과 공지의 목록 */
  list: ReactNode;
  /** 고른 것. 더 보기의 첫 화면에서는 고르라는 안내이고, 두 열일 때만 보인다 */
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
  const ref = useFade(at);
  return <Panes {...props} ref={ref} root={at === ROOT} />;
}

/** 주소를 아직 모를 때는 상세로 친다. 더 보기의 첫 화면은 미리 그려 두어 기다리지 않는다 */
export function Panes({
  list,
  children,
  root = false,
  ref,
}: PanesProps & { root?: boolean; ref?: Ref<HTMLDivElement> }) {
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
      <div className={bars.bar}>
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
      <div ref={ref} data-view={root ? "list" : "detail"} className={styles.panes}>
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
    <div className={styles.inner}>{children}</div>
  </KeptScroll>
);

/** 목록에서 고르는 것 */
export function PaneLink({
  href,
  prefetch,
  className,
  children,
}: {
  href: string;
  prefetch?: boolean | "auto";
  className: string;
  children: ReactNode;
}) {
  const here = usePathname() === href;
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-current={here ? "page" : undefined}
      data-selected={here ? "" : undefined}
      className={className}
    >
      {children}
    </Link>
  );
}
