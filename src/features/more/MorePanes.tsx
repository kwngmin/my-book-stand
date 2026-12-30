"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { BackIcon, CloseIcon } from "@/components/icons";
import { KeptScroll } from "@/components/KeptScroll";
import { Button } from "@/components/ui/button";
import { barTitle } from "@/features/bookshelf/bar-button";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./more.module.css";

const ROOT = "/support";

/** 링크를 눌러 옮길 때 부른다. 기본 이동을 막으면 앞의 것이 사라진 뒤에 옮긴다 */
type Leave = (href: string, event?: { preventDefault(): void }) => void;
const Through = createContext<{ leave?: Leave; aim: string | null }>({ aim: null });

/**
 * 더 보기 안에서 옮기면 앞의 것이 다 사라진 뒤에 새것이 나타난다. 시간과 곡선은 more.module.css 에 있다.
 * data-leaving 은 사라지는 동안, data-fade 는 나타나는 동안이다. "close" 와 "open" 이면 닫기 버튼도 함께다.
 * 브라우저의 뒤로·앞으로 가기는 앞의 것을 붙들 수 없어 나타나기만 하고, 브라우저가 이미 움직여 보였으면 그것도 하지 않는다.
 * 처음 열거나 다른 화면에서 왔을 때도 하지 않는다
 */
function useFadeThrough(at: string, setAim: (href: string | null) => void) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<string>(null);
  /** 브라우저가 스스로 움직여 보인(또는 그런지 알 수 없는) 뒤로 가기의 주소 */
  const moved = useRef<string>(null);
  /** 마지막에 누른 것. sent 는 앞의 것이 다 사라져 옮기기를 시작했는지 */
  const next = useRef<{ href: string; sent: boolean }>(null);

  /** 가려던 것을 그만두고, 흐려진 데서 되돌아온다 */
  const stay = useCallback(() => {
    if (!next.current) return;
    next.current = null;
    setAim(null);
    const panes = ref.current!;
    panes.style.setProperty("--appear-from", opacityOf(panes));
    panes.dataset.fade = panes.dataset.leaving === "close" ? "open" : "";
    delete panes.dataset.leaving;
  }, [setAim]);

  const leave: Leave = (href, event) => {
    const before = next.current;
    if (href === at) {
      if (before && !before.sent) event?.preventDefault();
      return stay();
    }
    event?.preventDefault();
    const mine = { href, sent: false };
    next.current = mine;
    setAim(href);
    const panes = ref.current!;
    // 이미 사라지는 중이면 이어서 사라진다
    if (!before) panes.style.setProperty("--vanish-from", opacityOf(panes));
    panes.dataset.leaving = href === ROOT ? "close" : "";
    const go = () => {
      if (next.current !== mine) return;
      mine.sent = true;
      router.push(href);
    };
    // 움직임을 줄였으면 기다릴 것이 없어 바로 옮긴다
    const vanishing = panes
      .getAnimations({ subtree: true })
      .filter((it) => it instanceof CSSAnimation && it.animationName.includes("vanish"));
    void Promise.all(vanishing.map((it) => it.finished)).then(go, go);
  };

  useLayoutEffect(() => {
    const panes = ref.current!;
    const note = (event: PopStateEvent) => {
      stay();
      if (event.hasUAVisualTransition === false) return;
      // Next 가 먼저 듣고 화면을 벌써 바꾸었을 수 있다. 아직 그리기 전이니 표시만 걷는다
      if (from.current === location.pathname) delete panes.dataset.fade;
      else moved.current = location.pathname;
    };
    // 사라지는 도중에 내비게이션 같은 바깥의 링크를 누르면 그쪽이 이긴다
    const outside = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest("a");
      if (link && !panes.closest("main")!.contains(link)) stay();
    };
    window.addEventListener("popstate", note);
    window.addEventListener("click", outside, true);
    // 다른 화면으로 떠나 가려질 때 돈다
    return () => {
      window.removeEventListener("popstate", note);
      window.removeEventListener("click", outside, true);
      from.current = next.current = null;
      delete panes.dataset.fade;
      delete panes.dataset.leaving;
    };
  }, [stay]);

  // 주소와 내용이 함께 바뀐 뒤, 그리기 전이다
  useLayoutEffect(() => {
    const panes = ref.current!;
    panes.style.removeProperty("--appear-from");
    if (next.current && !next.current.sent) {
      // 그사이 또 다른 것을 눌렀다. 지금 온 것은 보이지 않고 지나간다
      panes.style.setProperty("--vanish-from", "0");
    } else {
      next.current = null;
      delete panes.dataset.leaving;
      if (from.current === null || moved.current === at) delete panes.dataset.fade;
      else panes.dataset.fade = from.current === ROOT ? "open" : "";
    }
    from.current = at;
    moved.current = null;
  }, [at]);
  return { ref, leave };
}

/** 지금 보이는 것의 투명도. 넓은 화면의 목록처럼 그대로인 것은 1 이라 가장 흐린 것을 고른다 */
const opacityOf = (panes: HTMLElement) =>
  String(
    Math.min(
      ...[...panes.querySelectorAll(`.${styles.inner}, .${styles.unchosen}`)]
        .filter((el) => el.getClientRects().length)
        .map((el) => Number(getComputedStyle(el).opacity)),
    ),
  );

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
  /** 누른 것. 앞의 것이 사라지는 동안에도 목록에는 곧바로 표시한다 */
  const [aim, setAim] = useState<string | null>(null);
  if (pathname !== at && /^\/(support|privacy)(\/|$)/.test(pathname)) {
    setAt(pathname);
    setAim(null);
  }
  const { ref, leave } = useFadeThrough(at, setAim);
  return (
    <Through value={{ leave, aim }}>
      <Panes {...props} ref={ref} root={at === ROOT} />
    </Through>
  );
}

/** 주소를 아직 모를 때는 상세로 친다. 더 보기의 첫 화면은 미리 그려 두어 기다리지 않는다 */
export function Panes({
  list,
  children,
  root = false,
  ref,
}: PanesProps & { root?: boolean; ref?: Ref<HTMLDivElement> }) {
  const t = useT();
  const { leave } = useContext(Through);
  const listRef = useRef<HTMLDivElement>(null);
  const close = () => {
    // 버튼은 곧 없어진다. 초점은 방금 보던 것의 줄로 돌아간다
    listRef.current?.querySelector<HTMLElement>("[aria-current=page]")?.focus({ preventScroll: true });
    leave?.(ROOT);
  };
  const title = t("nav.more");
  // 떠난 화면은 가려진 채 남지만 이 정리는 떠날 때 돈다
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.setAttribute("data-still", "");
    return () => page.removeAttribute("data-still");
  }, []);
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden">
      <div data-cover className={cn(bars.bar, styles.bar)}>
        {root ? (
          <h1 className={barTitle}>{title}</h1>
        ) : (
          <>
            <p className={cn(barTitle, styles.wideOnly)}>{title}</p>
            <p className={cn(barTitle, styles.narrowOnly)}>
              <Link
                href={ROOT}
                onNavigate={(event) => leave?.(ROOT, event)}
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
        <div ref={listRef} className={styles.list}>
          <Pane underBar={root}>{list}</Pane>
        </div>
        <div className={styles.detail}>
          {!root && (
            <div className={styles.close}>
              <Button variant="ghost" size="icon" onClick={close}>
                <CloseIcon />
                <span className="sr-only">{t("common.close")}</span>
              </Button>
            </div>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}

/** 따로 스크롤되는 한 열. 좁으면 위쪽 줄이 그 위에 떠 있다. 목록은 상세에 가려진 동안 underBar 를 끈다 */
export const Pane = ({ children, underBar = true }: { children: ReactNode; underBar?: boolean }) => (
  <KeptScroll underBar={underBar} className={styles.pane}>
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
  const { leave, aim } = useContext(Through);
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-current={here ? "page" : undefined}
      data-selected={(aim ? aim === href : here) ? "" : undefined}
      onNavigate={(event) => leave?.(href, event)}
      className={className}
    >
      {children}
    </Link>
  );
}
