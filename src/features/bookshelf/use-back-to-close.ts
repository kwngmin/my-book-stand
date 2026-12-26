"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * 창이 열려 있는 동안 뒤로 가기가 화면을 떠나는 대신 창을 닫게 한다. 열 때 같은 주소의 기록을 하나 얹고,
 * 다른 길로 닫으면 다 닫힌 뒤에 그 기록을 걷는다.
 * onBack 이 false 를 돌려주면(쓰던 글을 버릴지 묻는 중) 창이 그대로 있으므로 기록을 다시 얹는다.
 */
export function useBackToClose(wanted: boolean, mounted: boolean, onBack: () => boolean) {
  const entry = useRef<"none" | "added" | "leaving">("none");
  const latest = useRef({ wanted, onBack });
  useLayoutEffect(() => {
    latest.current = { wanted, onBack };
  });

  const add = () => {
    window.history.pushState(null, "");
    entry.current = "added";
  };

  useEffect(() => {
    if (wanted && entry.current === "none") add();
    if (!wanted && !mounted && entry.current === "added") {
      entry.current = "leaving";
      window.history.back();
    }
  }, [wanted, mounted]);

  useEffect(() => {
    const onPop = () => {
      const was = entry.current;
      entry.current = "none";
      if (was === "added" && !latest.current.onBack()) add();
      // 기록을 걷는 사이에 다시 열었다
      if (was === "leaving" && latest.current.wanted) add();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      entry.current = "none";
    };
  }, []);
}
