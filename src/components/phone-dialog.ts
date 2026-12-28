import { useSyncExternalStore } from "react";

/** globals.css 의 phone 과 같은 조건 */
const PHONE = "(width < 640px), (max-height: 480px)";
const watchPhone = (onChange: () => void) => {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** 휴대폰인지. 서버에서는 알 수 없어 아니라고 본다. 생김새만 바꿀 때는 CSS 의 phone 을 쓴다 */
export const usePhone = () =>
  useSyncExternalStore(
    watchPhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );

/**
 * 휴대폰에서 화면을 다 쓰는 창(DialogContent 의 className). 카메라와 홈 막대를 비켜난다.
 * 자판이 올라오는 창은 가리지 않는 자리를 --view-* 로 알려 준다.
 */
export const phoneFullScreen = [
  "phone:top-(--view-top,0px) phone:left-0 phone:h-(--view-height,100dvh) phone:max-h-none phone:max-w-none",
  "phone:translate-x-0 phone:translate-y-0 phone:gap-3 phone:rounded-none phone:ring-0",
  "phone:pt-[max(1rem,env(safe-area-inset-top))] phone:pb-[max(0.75rem,var(--view-bottom,env(safe-area-inset-bottom)))]",
  "phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))]",
  "phone:*:data-[slot=dialog-close]:top-[max(0.25rem,env(safe-area-inset-top))]",
  "phone:*:data-[slot=dialog-close]:right-[max(0.25rem,env(safe-area-inset-right))]",
  "phone:*:data-[slot=dialog-close]:size-12",
  "phone:data-open:slide-in-from-bottom-6 phone:data-open:zoom-in-100",
  "phone:data-closed:slide-out-to-bottom-6 phone:data-closed:zoom-out-100",
];

/**
 * phoneFullScreen 인 창의 막(DialogContent 의 overlayClassName). 창은 자판 위의 보이는 자리에만 맞으므로,
 * 메모 창의 .surface 처럼 창과 같은 색의 바탕을 화면 전체에 따로 깔아 자판 뒤까지 덮는다.
 * 창 안에 두면 창이 움직이는 동안(transform) 창의 크기로 잘린다
 */
export const phoneSurface = "phone:bg-popover";

/**
 * 휴대폰에서 화면 위쪽에 뜨는 창(DialogContent 의 className). 글을 쓰는 창이 자판에 밀려 움직이지 않는다.
 * 자판까지 올라와 자리가 모자라면 창 안에서 스크롤된다. 버튼만 있는 확인 창(AlertDialog)은 가운데에 둔다
 */
export const phoneTop = [
  "phone:[--gap-top:calc(max(0.5rem,env(safe-area-inset-top))+0.5rem)]",
  "phone:top-[calc(var(--view-top,0px)+var(--gap-top))] phone:translate-y-0",
  "phone:max-h-[calc(var(--view-height,100dvh)-var(--gap-top)-max(0.5rem,var(--view-bottom,env(safe-area-inset-bottom))))]",
  "phone:overflow-y-auto phone:overscroll-contain",
  "phone:data-open:slide-in-from-top-6 phone:data-open:zoom-in-100",
  "phone:data-closed:slide-out-to-top-6 phone:data-closed:zoom-out-100",
];

/** 자판이 올라와도 창의 높이(dvh)는 그대로다. 실제로 보이는 자리를 재서 창에 알린다 */
export function followVisibleArea(popup: HTMLDivElement | null) {
  const view = window.visualViewport;
  if (!popup || !view) return;
  const fit = () => {
    if (view.scale > 1.01) return; // 손가락으로 확대한 것은 자판이 아니다
    popup.style.setProperty("--view-top", `${view.offsetTop}px`);
    popup.style.setProperty("--view-height", `${view.height}px`);
    // 자판이 홈 막대를 덮고 있으면 비울 필요가 없다
    if (window.innerHeight - view.height > 100) popup.style.setProperty("--view-bottom", "0px");
    else popup.style.removeProperty("--view-bottom");
  };
  fit();
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  return () => {
    view.removeEventListener("resize", fit);
    view.removeEventListener("scroll", fit);
  };
}

/** 자판이 줄이는 높이는 이보다 크다(px). 주소창이 접히고 펴지는 것과 가른다 */
const KEYBOARD_MIN = 100;
/**
 * 보이는 높이가 이만큼(ms) 그대로면 자판이 다 올라온 것으로 본다. 높이를 여러 번에 나눠 알리는 브라우저도 있고,
 * 창은 알린 높이까지 100ms(DialogContent 의 duration-100) 걸려 줄어들므로 그보다 길어야 한다
 */
const KEYBOARD_QUIET = 150;
/**
 * 자판이 올라오지 않으면(하드웨어 자판, 막힌 자동 초점) 이만큼(ms)만 기다린다. 자판은 iOS 가 250ms(애플 포럼에 올라온
 * keyboardWillShow 기록), Android 가 285ms(AOSP InsetsController 의 ANIMATION_DURATION_SYNC_IME_MS) 동안 올라오고,
 * iOS Safari 는 주소창이 아래에 있으면 다 올라온 뒤에야 높이를 알린다(WebKit 버그 265578). 늦게 뜨는 몫까지 두 배쯤 둔다
 */
const KEYBOARD_LIMIT = 600;

/** 화면을 다 쓰는 창이 자판에 맞춰 다 줄어든 뒤에 ready 를 부른다. 자판이 창을 줄이지 않는 기기에서는 바로 부른다 */
export function afterKeyboard(ready: () => void) {
  const view = window.visualViewport;
  const shrinks = window.matchMedia(PHONE).matches && window.matchMedia("(pointer: coarse)").matches;
  if (!view || !shrinks) {
    ready();
    return () => {};
  }
  const full = view.height;
  const stop = () => {
    clearTimeout(timer);
    view.removeEventListener("resize", look);
  };
  const done = () => {
    stop();
    ready();
  };
  const look = () => {
    if (full - view.height < KEYBOARD_MIN) return;
    clearTimeout(timer);
    timer = setTimeout(done, KEYBOARD_QUIET);
  };
  let timer = setTimeout(done, KEYBOARD_LIMIT);
  view.addEventListener("resize", look);
  return stop;
}
