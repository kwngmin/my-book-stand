"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { askViewer, onOtherViewer } from "./my-shelf";

/** 잇달아 고치면(별점을 여러 권에) 마지막으로 고친 뒤 이만큼(ms) 지나 한 번만 다시 받는다 */
const SETTLE_MS = 700;
/** 손을 댈 때마다 묻지 않고 이 간격(ms)으로만 살핀다. 아직 새것이면 요청이 나가지 않는다 */
const LOOK_MS = 20_000;
/** Next 가 떠난 화면을 남겨 두는 수 */
const KEPT = 3;

// 브라우저에서만 쓴다. 받아 둔 화면이 옛것이 됐는지는 문서에 하나다
let stale = false;
let wake: (() => void) | null = null;

/** 받아 둔 다른 화면(어워드의 순위 등)이 달라질 것을 저장했다. 쉬는 틈에 다시 받는다 */
export const noteChanged = () => {
  stale = true;
  wake?.();
};

const whenIdle = (run: () => void) => {
  // 없는 브라우저도 있다(Safari)
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 1000 });
  else run();
};

/**
 * 받아 둔 화면을 새것으로 지킨다. 내비게이션이 한 번만 부른다. ahead 는 거기서 미리 받아 두는 주소다.
 * 돌려주는 것은 화면을 옮기기 직전에 부른다. 옛것이 남아 있으면 버려서 옛 내용이 보였다 바뀌지 않게 한다
 */
export function useFreshScreens(ahead: readonly string[]) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = search ? `${pathname}?${search}` : pathname;

  /** 뒤로 가면 다시 보일 화면들 */
  const visited = useRef<string[]>([]);
  useEffect(() => {
    visited.current = [here, ...visited.current.filter((href) => href !== here)].slice(0, KEPT);
  }, [here]);

  const renew = useCallback(() => {
    if (!stale) return;
    stale = false;
    router.refresh();
    // 내비게이션에 있는 화면은 Next 가 알아서 다시 받는다
    for (const href of visited.current.slice(1))
      if (!href.startsWith("/s/")) router.prefetch(href, { kind: "full" });
  }, [router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    wake = () => {
      clearTimeout(timer);
      timer = setTimeout(() => whenIdle(renew), SETTLE_MS);
    };
    if (stale) wake();
    return () => {
      clearTimeout(timer);
      wake = null;
    };
  }, [renew]);

  // 받아 둔 화면은 5분이 지나면 버려진다. 한 화면에 오래 있어도 다음 화면이 준비돼 있게, 손을 대거나 앱으로 돌아오면
  // 다시 받는다. 가만히 두면 아무것도 묻지 않는다
  const hrefs = ahead.join(" ");
  useEffect(() => {
    let looked = performance.now();
    const look = () => {
      if (performance.now() - looked < LOOK_MS) return;
      looked = performance.now();
      for (const href of hrefs.split(" ")) if (href) router.prefetch(href, { kind: "full" });
    };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      look();
      // 다른 탭에서 로그아웃하거나 계정을 바꾸고 왔는지
      askViewer(router.refresh);
    };
    window.addEventListener("pointerdown", look, { passive: true });
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("pointerdown", look);
      document.removeEventListener("visibilitychange", back);
    };
  }, [hrefs, router]);

  // 다른 탭에서 바꿨다는 말을 들으면 이 탭으로 돌아오기 전에 확인한다. 말만 믿고 버리면 쓰던 메모를 잃을 수 있다
  useEffect(() => onOtherViewer(() => askViewer(router.refresh)), [router]);

  // 받아 둔 화면은 서버를 거치지 않고 뜬다. 보는 사람이 그대로인지는 옮길 때마다 따로 묻는다
  const from = useRef(pathname);
  useEffect(() => {
    if (from.current === pathname) return;
    from.current = pathname;
    askViewer(router.refresh);
  }, [pathname, router]);

  return renew;
}
