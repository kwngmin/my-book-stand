import { isOccupied } from "@/components/coming-back";

/** 화면의 움직임과 사람의 손이 모두 이만큼(ms) 멎어 있어야 한다. 잇달아 추가하려고 버튼을 다시 누를 틈을 준다 */
const QUIET_MS = 2000;
/** 그동안 이 간격(ms)으로 살핀다 */
const LOOK_MS = 250;

const STIRS = ["pointerdown", "pointermove", "wheel", "touchmove", "keydown", "scroll"] as const;

/** 창 · 시트 · 메뉴가 열려 있거나 아직 닫히는 중인지. 닫힌 채 그려 둔 창은 보이지 않는다 */
const isCovered = () =>
  [...document.querySelectorAll(":is([data-open], [data-closed])")].some((el) => el.checkVisibility());

/** 끝이 있는 움직임이 돌고 있는지. 스켈레톤처럼 되풀이되는 것은 세지 않는다 */
const isAnimating = () =>
  document
    .getAnimations()
    .some(
      ({ playState, effect }) => playState === "running" && effect?.getComputedTiming().endTime !== Infinity,
    );

/** 로고가 떠 있거나 걷히는 중인지(components/entry.ts) */
const isSplashUp = () => "splash" in document.documentElement.dataset;

/**
 * 화면이 조용해지면 run 을 한 번 부른다. isBusy 는 밖에서 보이지 않는 그 화면만의 일(커버플로우의 움직임 등)이다.
 * 돌려주는 것은 그만 기다리는 함수다
 */
export function whenCalm(isBusy: () => boolean, run: () => void) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal, capture: true, passive: true };
  let since = performance.now();
  let held = false;
  const stir = () => void (since = performance.now());
  for (const type of STIRS) window.addEventListener(type, stir, options);
  window.addEventListener("pointerdown", () => void (held = true), options);
  for (const type of ["pointerup", "pointercancel"])
    window.addEventListener(
      type,
      () => {
        held = false;
        stir();
      },
      options,
    );

  const look = () => {
    if (
      held ||
      document.visibilityState !== "visible" ||
      isSplashUp() ||
      isBusy() ||
      isOccupied() ||
      isCovered() ||
      isAnimating()
    )
      stir();
    const left = since + QUIET_MS - performance.now();
    if (left > 0) {
      timer = setTimeout(look, Math.min(left, LOOK_MS));
      return;
    }
    listeners.abort();
    run();
  };
  let timer = setTimeout(look, LOOK_MS);
  return () => {
    clearTimeout(timer);
    listeners.abort();
  };
}
