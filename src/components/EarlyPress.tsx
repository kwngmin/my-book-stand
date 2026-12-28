"use client";

import {
  startTransition,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const never = () => () => {};
/** 서버가 그린 것에 스크립트가 붙기 전이면 false */
const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/**
 * 붙은 직후에는 나머지 화면이 붙느라 바빠서, 곧바로 열면 여는 움직임이 끊긴다. 한가해지면 열되 이만큼(ms)만 기다린다
 */
const BUSY_LIMIT = 500;
/** 한가해지면 부른다. 돌려준 것을 부르면 그만둔다 */
function whenIdle(run: () => void) {
  // 없는 브라우저도 있다(Safari)
  if (!("requestIdleCallback" in window)) {
    const timer = setTimeout(run, 100);
    return () => clearTimeout(timer);
  }
  const id = requestIdleCallback(run, { timeout: BUSY_LIMIT });
  return () => cancelIdleCallback(id);
}

interface EarlyPressProps {
  /** 붙기 전에 누른 것이 하려던 일. 없으면 감싸지 않는다 */
  onEarlyPress?: () => void;
  /** 버튼 하나. 받은 type 을 그대로 준다 */
  children: (type: "button" | "submit") => ReactNode;
}

/**
 * 스크립트가 붙기 전에 버튼을 누른 것도 잃지 않게 한다. React 는 붙기 전의 클릭을 버리지만, 함수를 action 으로
 * 받은 폼의 제출은 모아 두었다가 붙은 뒤에 그 함수를 부른다. 그래서 서버가 그린 버튼만 폼으로 감싸 제출 버튼으로 두고,
 * 붙으면 보통 버튼으로 바꾼다. 여러 번 누른 것은 한 번으로 친다.
 * 폼은 자리를 차지하지 않는다(contents)
 */
export function EarlyPress({ onEarlyPress, children }: EarlyPressProps) {
  const hydrated = useHydrated();
  // 붙은 뒤에도 폼을 걷어내지 않는다. 걷어내면 버튼이 새로 만들어져 초점을 잃는다
  const [fromServer] = useState(!hydrated);
  const cancel = useRef<(() => void) | null>(null);
  const forget = () => {
    cancel.current?.();
    cancel.current = null;
  };
  // 기다리는 사이에 화면을 떠나면 열지 않는다
  useLayoutEffect(() => forget, []);
  if (!fromServer || !onEarlyPress) return children("button");
  const replay = () => {
    cancel.current ??= whenIdle(() => {
      cancel.current = null;
      startTransition(onEarlyPress);
    });
  };
  return (
    // 기다리는 사이에 다시 누른 것은 버튼이 바로 받는다. 그것으로 열고 닫은 것을 뒤늦게 다시 열지 않는다
    <form action={replay} onClickCapture={forget} className="contents">
      {children(hydrated ? "button" : "submit")}
    </form>
  );
}
