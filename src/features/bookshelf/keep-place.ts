/** 스크롤 소식이 이만큼(ms) 없으면 멎은 것으로 본다. 관성으로 구르는 동안에는 프레임마다 온다 */
const QUIET_MS = 150;

/**
 * 줄의 높이가 바뀌어도(제목이나 제목 글꼴이 늦게 왔을 때) 보던 줄을 화면의 그 자리에 둔다. 되돌려 주지 않는
 * Safari 가 있고, 되돌려 주는 브라우저와는 겹치면 두 번 움직이므로 브라우저의 것은 끄고 여기서만 한다. 멎어 있으면 스크롤 자리를 옮긴다. 구르는 중에 스크롤 자리를 고치면 iOS 의 관성이
 * 끊기므로, 그때는 목록의 윗여백으로 메워 두었다가 멎은 뒤에 스크롤 자리로 바꾼다. 화면에 보이는 자리는 어느 때나 같다.
 * rows 는 list 의 줄 전부다. 돌려준 함수를 부르면 그만둔다
 */
export function keepPlace(scroller: HTMLElement, list: HTMLElement, rows: readonly HTMLElement[]) {
  let tops: number[] = [];
  let top = 0;
  /** 여백으로 메워 둔 만큼(px) */
  let owed = 0;
  let touched = false;
  let scrolledAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let raf = 0;
  const listeners = new AbortController();
  const options = { passive: true, signal: listeners.signal };

  const record = () => {
    tops = rows.map((row) => row.offsetTop);
    top = scroller.scrollTop;
  };
  const isMoving = () => touched || performance.now() - scrolledAt < QUIET_MS;
  const repay = () => {
    if (owed === 0) return;
    const next = scroller.scrollTop + owed;
    owed = 0;
    list.style.marginTop = "";
    scroller.scrollTop = next;
    record();
  };
  const repayLater = () => {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    if (owed === 0 || touched) return;
    // 화면이 바빠 밀린 스크롤 소식은 프레임보다 먼저 온다. 한 프레임 뒤에도 멎어 있을 때만 바꾼다
    timer = setTimeout(() => {
      raf = requestAnimationFrame(() => (isMoving() ? repayLater() : repay()));
    }, QUIET_MS);
  };

  const onScroll = () => {
    scrolledAt = performance.now();
    top = scroller.scrollTop;
    repayLater();
  };
  const onTouch = (event: TouchEvent) => {
    touched = event.touches.length > 0;
    repayLater();
  };
  scroller.addEventListener("scroll", onScroll, options);
  for (const type of ["touchstart", "touchend", "touchcancel"] as const)
    scroller.addEventListener(type, onTouch, options);

  scroller.style.overflowAnchor = "none";
  record();
  // 높이가 바뀐 프레임을 그리기 전에 불린다
  const observer = new ResizeObserver(() => {
    const seen = tops.findIndex((each) => each >= top);
    const i = seen < 0 ? rows.length - 1 : seen;
    const now = scroller.scrollTop;
    const moved = rows[i]!.offsetTop - now - (tops[i]! - top);
    if (Math.abs(moved) >= 0.5) {
      if (isMoving()) {
        owed += moved;
        list.style.marginTop = `${-owed}px`;
        repayLater();
      } else scroller.scrollTop = now + moved;
    }
    record();
  });
  observer.observe(list);

  return () => {
    observer.disconnect();
    listeners.abort();
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    repay();
    scroller.style.overflowAnchor = "";
  };
}
