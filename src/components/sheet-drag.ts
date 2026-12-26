/** 이만큼(px) 움직여야 끌기로 본다(그 아래는 누르기) */
const THRESHOLD = 5;
/** 시트 높이의 이 비율보다 내려왔거나 */
const CLOSE_PART = 0.3;
/** 이보다 빠르게(px/ms) 내리며 놓으면 닫는다 */
const CLOSE_SPEED = 0.5;
/** 놓는 빠르기는 마지막 이만큼(ms)의 움직임으로 잰다 */
const VELOCITY_MS = 80;

/**
 * 바텀시트를 손잡이 부분으로 끌어내린다. head 의 pointerdown 에서 부른다.
 * 손가락을 따라 transform 으로만 움직이고, 놓으면 그 자리 · 그 빠르기에서 닫히거나 제자리로 돌아간다.
 */
export function startSheetDrag(
  sheet: HTMLElement,
  head: HTMLElement,
  start: PointerEvent,
  close: () => void,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const { height } = sheet.getBoundingClientRect();
  let samples = [{ t: start.timeStamp, y: start.clientY }];
  let from: number | null = null;
  let y = 0;
  let raf = 0;

  const place = (at: number) => (sheet.style.transform = `translate3d(0,${at.toFixed(1)}px,0)`);
  const draw = () => {
    raf = 0;
    place(y);
  };

  const move = (e: PointerEvent) => {
    if (from === null) {
      if (Math.abs(e.clientY - start.clientY) < THRESHOLD) return;
      // 문턱만큼 튀지 않게 여기서부터 잰다. 여는 중에 잡았으면 보이는 자리에서 이어 간다
      const shown = new DOMMatrix(getComputedStyle(sheet).transform).m42;
      from = e.clientY - shown;
      sheet.style.transition = "none";
      place(shown);
      head.setPointerCapture(e.pointerId);
    }
    samples = [...samples.filter((s) => e.timeStamp - s.t <= VELOCITY_MS), { t: e.timeStamp, y: e.clientY }];
    y = Math.max(0, e.clientY - from);
    raf ||= requestAnimationFrame(draw);
  };

  const finish = (e?: PointerEvent) => {
    listeners.abort();
    cancelAnimationFrame(raf);
    if (from === null) return;
    // 끈 뒤에 따라오는 click 이 손잡이를 누른 것으로 여겨지지 않게 한다
    const swallow = (click: Event) => click.stopPropagation();
    head.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => head.removeEventListener("click", swallow, true), 50);

    const first = e && samples.find((s) => e.timeStamp - s.t <= VELOCITY_MS);
    const last = samples.at(-1)!;
    const speed = first && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    const closing = e !== undefined && (speed > CLOSE_SPEED || (y > height * CLOSE_PART && speed > -0.1));
    if (!closing) {
      release(sheet);
      return;
    }
    const lasts = Math.min(280, Math.max(100, (height - y) / Math.max(speed, 1.5)));
    sheet.style.transition = `transform ${lasts.toFixed(0)}ms cubic-bezier(0.2, 0.6, 0.4, 1)`;
    place(height);
    close();
  };

  const mine = (handler: (e: PointerEvent) => void) => (e: PointerEvent) => {
    if (e.pointerId === start.pointerId) handler(e);
  };
  window.addEventListener("pointermove", mine(move), { signal });
  window.addEventListener("pointerup", mine(finish), { signal });
  window.addEventListener(
    "pointercancel",
    mine(() => finish()),
    { signal },
  );
  window.addEventListener("blur", () => finish(), { signal });
  window.addEventListener("resize", () => finish(), { signal });
  window.addEventListener("keydown", (e) => e.key === "Escape" && finish(), { signal, capture: true });
}

/** 끌던 자리를 지우고 CSS 에 맡긴다. 지금 자리에서 전환으로 이어진다 */
export function release(sheet: HTMLElement) {
  sheet.style.transition = sheet.style.transform = "";
}
