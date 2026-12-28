import { afterKeyboard } from "./phone-dialog";

// 글을 쓰는 창(메모 · 문의하기)의 내용이 세 단계로 차례로 나타나는 박자. data-step 이 1 · 2 · 3 인 것이
// 제목과 닫기 → 입력칸 → 그 아래의 순서다. 두 창이 같은 값을 쓴다

/**
 * 앞 단계보다 gap(ms) 늦게 시작해 duration 동안 나타난다. 문의하기에 맞췄다. 휴대폰에서 자판이 올라오는 동안(250~285ms)
 * 제목이 나타나고 있어, 자판이 다 올라온 뒤 입력칸이 끊기지 않고 뒤를 잇는다
 */
export const STEP_IN = { gap: 160, duration: 320, easing: "ease-out" };
/** 닫을 때는 함께 사라진다 */
export const STEP_OUT = { duration: 90, easing: "ease-out" };

export const stepParts = (page: HTMLElement, step: number) => [
  ...page.querySelectorAll<HTMLElement>(`[data-step="${step}"]`),
];

/**
 * 문의하기의 내용을 차례로 나타내거나 함께 감춘다. 도중에 되돌리면 지금 진하기에서 떠난다(메모는 memo-opening.ts 가 한다).
 * 휴대폰에서는 자판에 밀려 줄어드는 것이 보이지 않게, 창의 높이가 정해진 뒤에 입력칸부터 이어 간다.
 * 그동안 popup 에 data-arriving 이 붙어 있다
 */
export function playSteps(popup: HTMLElement, open: boolean) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fade = (step: number, delay = 0) => {
    const { duration, easing } = open ? STEP_IN : STEP_OUT;
    for (const { style } of stepParts(popup, step)) {
      style.transition = still ? "none" : `opacity ${duration}ms ${easing} ${delay}ms`;
      style.opacity = open ? "1" : "0";
    }
  };
  // 막 생긴 창은 감춘 모습을 한 번 셈해 두어야 거기서부터 나타난다
  for (const step of [1, 2, 3])
    for (const part of stepParts(popup, step)) void getComputedStyle(part).opacity;

  if (!open || still) {
    for (const step of [1, 2, 3]) fade(step);
    popup.toggleAttribute("data-arriving", !open);
    return () => {};
  }
  popup.toggleAttribute("data-arriving", true);
  const began = performance.now();
  fade(1);
  let last: ReturnType<typeof setTimeout> | undefined;
  const stop = afterKeyboard(() => {
    const wait = Math.max(0, STEP_IN.gap - (performance.now() - began));
    fade(2, wait);
    fade(3, wait + STEP_IN.gap);
    last = setTimeout(() => popup.removeAttribute("data-arriving"), wait + STEP_IN.gap);
  });
  return () => {
    stop();
    clearTimeout(last);
  };
}
