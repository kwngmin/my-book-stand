/** 이만큼(px) 안으로 들어오면 목록이 저절로 밀린다 */
const EDGE = 72;
/** 가장자리 끝에서 밀리는 빠르기(px/ms) */
const EDGE_SPEED = 0.9;
const SHIFT = "transform 170ms cubic-bezier(0.2, 0.8, 0.2, 1)";
const SHIFT_MS = 190;

/** 그만둔 줄이 아직 돌아가는 중이면 곧장 끝낸다. 새로 끄는 줄의 모습을 나중에 지우지 않게 한다 */
let settle = () => {};

interface RowDragOptions {
  scroller: HTMLElement;
  rows: HTMLElement[];
  from: number;
  handle: HTMLElement;
  pointerId: number;
  clientY: number;
  /** 손을 놓았다. 비켜난 모습 그대로일 때 부른다 */
  onDrop: (to: number) => void;
  /** 놓았거나 그만두었다 */
  onEnd: () => void;
}

/**
 * 목록의 한 줄을 손잡이로 끌어 옮긴다. 손잡이의 pointerdown 에서 부르고, 돌려준 함수를 부르면 그만둔다.
 * 끄는 동안 목록의 짜임은 그대로 두고 transform 만 쓴다. 한 프레임에 한 번, 다 읽은 뒤에 쓴다.
 * 화면 밖의 줄은 보일 때 높이가 정해지므로(content-visibility) 자리를 미리 적어 두지 않고 그때그때 읽는다.
 */
export function startRowDrag({
  scroller,
  rows,
  from,
  handle,
  pointerId,
  clientY,
  onDrop,
  onEnd,
}: RowDragOptions) {
  settle();
  const row = rows[from]!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const listeners = new AbortController();
  const { signal } = listeners;
  const { top: startTop, height } = row.getBoundingClientRect();
  /** 목록의 위아래에서 제목 쪽과 출처 알약이 덮는 자리. 가장자리는 그 안쪽부터 잰다 */
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(scroller);
  const [covered, coveredEnd] = [parseFloat(scrollPaddingTop) || 0, parseFloat(scrollPaddingBottom) || 0];
  /** 줄의 윗변에서 잡은 곳까지 */
  const grip = clientY - startTop;
  let pointerY = clientY;
  let to = from;
  let last = performance.now();
  let raf = 0;
  let ended = false;

  const shiftOf = (i: number) => (i > from && i <= to ? -height : i < from && i >= to ? height : 0);

  const frame = (now: number) => {
    const dt = Math.min(50, now - last);
    last = now;
    const view = scroller.getBoundingClientRect();
    const into = Math.max(-1, Math.min(1, pull(pointerY, view.top + covered, view.bottom - coveredEnd)));
    if (into !== 0) scroller.scrollTop += Math.sign(into) * Math.max(1, Math.abs(into) * EDGE_SPEED * dt);

    const first = rows[0]!.offsetTop;
    const end = rows.at(-1)!;
    const lowest = end.offsetTop + end.offsetHeight - height;
    // 목록 밖으로 끌면 스크롤할 자리가 끝없이 늘어나므로 안에 가둔다
    const top = Math.max(first, Math.min(lowest, pointerY - grip - view.top + scroller.scrollTop));
    let next = from;
    while (next < rows.length - 1 && top + height > middle(rows[next + 1]!)) next++;
    while (next > 0 && top < middle(rows[next - 1]!)) next--;
    const offset = top - row.offsetTop;

    row.style.transform = `translate3d(0,${offset.toFixed(1)}px,0)`;
    if (next !== to) {
      const [lo, hi] = [Math.min(to, next), Math.max(to, next)];
      to = next;
      for (let i = lo; i <= hi; i++) {
        if (i === from) continue;
        const shift = shiftOf(i);
        rows[i]!.style.transition = reduced ? "" : SHIFT;
        rows[i]!.style.transform = shift ? `translate3d(0,${shift}px,0)` : "";
      }
    }
    raf = requestAnimationFrame(frame);
  };

  const clean = () => {
    for (const each of rows) each.style.transition = each.style.transform = "";
    delete row.dataset.lifted;
  };

  const stop = () => {
    ended = true;
    cancelAnimationFrame(raf);
    listeners.abort();
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  };

  const cancel = () => {
    if (ended) return;
    stop();
    if (reduced) clean();
    else {
      for (const each of rows) {
        if (!each.style.transform) continue;
        each.style.transition = SHIFT;
        each.style.transform = "";
      }
      const timer = setTimeout(() => settle(), SHIFT_MS);
      settle = () => {
        clearTimeout(timer);
        settle = () => {};
        clean();
      };
    }
    delete row.dataset.dragging;
    onEnd();
  };

  const drop = () => {
    if (ended) return;
    if (to === from) return cancel();
    stop();
    delete row.dataset.dragging;
    onDrop(to);
    onEnd();
  };

  const mine = (handler: (e: PointerEvent) => void) => (e: PointerEvent) => {
    if (e.pointerId === pointerId) handler(e);
  };
  handle.addEventListener(
    "pointermove",
    mine((e) => (pointerY = e.clientY)),
    { signal },
  );
  handle.addEventListener("pointerup", mine(drop), { signal });
  handle.addEventListener("pointercancel", mine(cancel), { signal });
  handle.addEventListener("lostpointercapture", mine(cancel), { signal });
  handle.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  window.addEventListener("blur", cancel, { signal });
  // 줄의 높이가 달라진다(화면 회전 · 접고 펴기)
  window.addEventListener("resize", cancel, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape") return;
      // 목록이 든 창까지 닫히지 않게 여기서 멈춘다
      e.preventDefault();
      e.stopPropagation();
      cancel();
    },
    { signal, capture: true },
  );

  handle.setPointerCapture(pointerId);
  row.dataset.lifted = row.dataset.dragging = "";
  raf = requestAnimationFrame(frame);
  return cancel;
}

const middle = (row: HTMLElement) => row.offsetTop + row.offsetHeight / 2;

/** 가장자리에 들어온 정도. 위쪽은 음수, 가운데는 0 */
function pull(y: number, top: number, bottom: number) {
  if (y < top + EDGE) return (y - top - EDGE) / EDGE;
  if (y > bottom - EDGE) return (y - bottom + EDGE) / EDGE;
  return 0;
}
