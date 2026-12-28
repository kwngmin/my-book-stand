// 다른 앱이나 탭에 있다가 이 화면으로 돌아오는 순간. 브라우저에서만 쓴다

/**
 * 돌아올 때마다 떠나 있던 시간(ms)을 알린다. 돌려주는 것은 그만 듣는 함수다.
 * 페이지가 살아 있던 것(visibilitychange)과 얼려 둔 화면이 되살아난 것(pageshow 의 persisted)을 함께 듣고, 둘 다 와도 한 번만 부른다.
 * 멈춰 있는 동안 performance.now 가 함께 멈추는 브라우저가 있어 시계(Date)로 잰다
 */
export function onComingBack(run: (awayMs: number) => void) {
  let leftAt: number | null = null;
  const leave = () => {
    leftAt ??= Date.now();
  };
  const back = () => {
    if (leftAt === null || document.visibilityState !== "visible") return;
    const away = Date.now() - leftAt;
    leftAt = null;
    run(away);
  };
  const look = () => (document.visibilityState === "hidden" ? leave() : back());
  document.addEventListener("visibilitychange", look);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", back);
  return () => {
    document.removeEventListener("visibilitychange", look);
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("pageshow", back);
  };
}

/** 창 · 메뉴 · 시트가 열려 있거나 글을 쓰는 중인지 */
export const isOccupied = () =>
  document.querySelector(":is([role=dialog], [role=alertdialog], [role=menu])[data-open]") !== null ||
  document.activeElement?.matches("input, textarea, select, [contenteditable]") === true;
