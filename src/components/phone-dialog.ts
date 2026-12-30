import { useSyncExternalStore } from "react";
import top from "./top-dialog.module.css";

/** globals.css 의 phone 과 같은 조건 */
const PHONE = "(width < 640px), (max-height: 480px)";
const watchPhone = (onChange: () => void) => {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** 지금 휴대폰인지. 그림을 그린 뒤에만 부른다 */
export const isPhone = () => window.matchMedia(PHONE).matches;

/** 휴대폰인지. 서버에서는 알 수 없어 아니라고 본다. 생김새만 바꿀 때는 CSS 의 phone 을 쓴다 */
export const usePhone = () => useSyncExternalStore(watchPhone, isPhone, () => false);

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
 * 자판이 올라온 동안 창을 끌어도 화면이 밀리지 않게 한다. iOS Safari 는 자판이 보이는 영역만 줄이면 body 가
 * overflow: hidden 이어도 그만큼 페이지를 밀 수 있게 풀고(WebKit 버그 240860 · 332417), 자리를 따라가는 창은 한 박자 늦어 흔들린다.
 * 그래서 스크롤할 것이 없는 자리에서는 세로로 끄는 것을 브라우저가 맡지 않게 한다. 가로 스크롤과 확대는 그대로 되고,
 * 확대한 동안(data-zoomed)에는 화면을 옮겨 볼 수 있게 푼다. 태블릿(wide 이고 손가락으로 쓰는 기기)도 같다.
 * 초점을 받을 때 저절로 밀리는 것은 focusInPlace 가 막는다
 */
export const phoneStill = {
  overlay: [
    "phone:not-[:has(~[data-zoomed])]:[touch-action:pan-x_pinch-zoom]",
    "wide:pointer-coarse:not-[:has(~[data-zoomed])]:[touch-action:pan-x_pinch-zoom]",
  ],
  /**
   * 투명도 0 에서 나타나면 그사이 초점을 받은 입력칸 때문에, 자판을 한 번 내릴 때까지 창 안의 목록이 구르지 않고 페이지가 밀린다
   * (iOS 27.2 에서 0 · 0.01 은 그렇고 0.1 부터는 괜찮았다)
   */
  popup: [
    "phone:not-data-zoomed:[touch-action:pan-x_pinch-zoom] phone:data-open:fade-in-20",
    "wide:pointer-coarse:not-data-zoomed:[touch-action:pan-x_pinch-zoom] wide:pointer-coarse:data-open:fade-in-20",
  ],
  /** 창 안에서 구르는 목록. 내용이 짧아도 1px 은 구르게 해서, 끌면 페이지가 아니라 목록이 받아 제자리에 머문다 */
  list: [
    "phone:relative phone:after:pointer-events-none phone:after:absolute phone:after:top-0 phone:after:left-0",
    "phone:after:h-[calc(100%+1px)] phone:after:w-px phone:in-data-zoomed:after:hidden",
    "wide:pointer-coarse:relative wide:pointer-coarse:after:pointer-events-none wide:pointer-coarse:after:absolute",
    "wide:pointer-coarse:after:top-0 wide:pointer-coarse:after:left-0 wide:pointer-coarse:after:h-[calc(100%+1px)]",
    "wide:pointer-coarse:after:w-px wide:pointer-coarse:in-data-zoomed:after:hidden",
  ],
  /**
   * 창이 통째로 구르는 창(문의하기 · 내 정보)에서 popup 대신 쓴다. 세로로 끄는 것을 막으면 내용이 길 때 버튼까지 구르지 못하므로,
   * 목록처럼 1px 은 구르게 해서 창이 받는다. 끝에서 더 끌어도 튕기지 않는다.
   * 마우스를 쓰는 좁은 창에는 스크롤 막대가 생기지 않게 손가락으로 쓰는 기기에서만 한다
   */
  scroller: [
    "phone:overscroll-none",
    "phone:pointer-coarse:after:pointer-events-none phone:pointer-coarse:after:absolute phone:pointer-coarse:after:top-0",
    "phone:pointer-coarse:after:left-0 phone:pointer-coarse:after:h-[calc(100%+1px)] phone:pointer-coarse:after:w-px",
    "phone:data-zoomed:after:hidden",
    "wide:pointer-coarse:overscroll-none wide:pointer-coarse:after:pointer-events-none wide:pointer-coarse:after:absolute",
    "wide:pointer-coarse:after:top-0 wide:pointer-coarse:after:left-0 wide:pointer-coarse:after:h-[calc(100%+1px)]",
    "wide:pointer-coarse:after:w-px wide:pointer-coarse:data-zoomed:after:hidden",
  ],
};

/**
 * 휴대폰에서 화면 위쪽에 뜨는 창(DialogContent 의 className). 글을 쓰는 창이 자판에 밀려 움직이지 않는다.
 * 자판까지 올라와 자리가 모자라면 창 안에서 스크롤된다. 버튼만 있는 확인 창(AlertDialog)은 가운데에 둔다
 */
export const phoneTop = [
  "phone:[--gap-top:calc(max(0.5rem,env(safe-area-inset-top))+0.5rem)]",
  "phone:top-[calc(var(--view-top,0px)+var(--gap-top))] phone:translate-y-0",
  "phone:max-h-[calc(var(--view-height,100dvh)-var(--gap-top)-max(0.5rem,var(--view-bottom,env(safe-area-inset-bottom))))]",
  "phone:overflow-y-auto phone:overscroll-contain",
  top.popup,
];
/** 그 창의 막(DialogContent 의 overlayClassName) */
export const phoneTopOverlay = top.overlay;

/**
 * 휴대폰이 아닌 화면에서 글을 쓰는 창(내 정보 · 문의하기 · 책 추가. DialogContent 의 className). 태블릿의 자판에 덜 가리게
 * 가운데가 아니라 위에 둔다. 고르거나 확인하는 창은 가운데에 둔다. 창의 위쪽은 앱바의 아래 끝, 곧 제목의 줄이 시작하는 선이다.
 * 낮은 화면(699px 까지)에서는 앱바와 함께 56px 에서 44px 로 준다. 위쪽이 고정이라 내용이 늘어도 아래로만 길어진다.
 * 자판이 올라와도 자리와 높이는 그대로이고 자판이 창의 아래를 덮는다. 그래서 followVisibleArea 의 --view-* 를 쓰지 않는다.
 * 내용이 화면보다 길면 창 안에서 구른다. 창마다의 최대 높이는 --tallest 로 준다
 */
export const wideTop = [
  "wide:top-(--app-bar) wide:translate-y-0",
  "wide:max-h-[min(var(--tallest,100dvh),calc(100dvh-var(--app-bar)-1rem))]",
  "wide:overflow-y-auto wide:overscroll-contain",
];

/** 자판이 줄이는 높이는 이보다 크다(px). 주소창이 접히고 펴지는 것과 가른다 */
const KEYBOARD_MIN = 100;

/**
 * 태블릿에서 입력칸이 초점을 받을 때 화면이 밀리지 않게 한다. iPad Safari 는 칸이나 커서가 자판에서 50pt 안쪽이거나 그 아래면
 * 칸이 가운데에 오게 화면을 민다(WebKit 의 WKWebView _zoomToFocusRect). preventScroll 로 준 초점에서만 밀지 않으므로,
 * 누르거나 자판의 ⌃⌄ 로 옮기는 초점도 그렇게 준다. 글자를 칠 때는 고정된(fixed) 창 안이라 밀지 않는다.
 * 휴대폰은 창이 보이는 자리에 맞춰 서므로 그대로 둔다
 */
function focusInPlace(popup: HTMLElement) {
  const off = () =>
    isPhone() || !window.matchMedia("(pointer: coarse)").matches || popup.hasAttribute("data-zoomed");
  const fieldAt = ({ target }: Event) =>
    target instanceof Element ? target.closest<HTMLElement>("input, textarea") : null;
  const take = (event: Event, field: HTMLElement | null | undefined) => {
    if (off() || !field || field === document.activeElement) return;
    event.preventDefault();
    field.focus({ preventScroll: true });
  };
  const onPress = (event: Event) => take(event, fieldAt(event));
  // 이름표를 눌러도 그 칸이 초점을 받는다
  const onClick = (event: Event) =>
    take(event, event.target instanceof Element ? event.target.closest("label")?.control : null);
  // 자판의 ⌃⌄ 로 옮겨 오거나 창(Base UI)이 열리며 준 초점. 이미 초점이 있는 칸에 다시 주면 옵션만 바뀐다.
  // iOS 27 은 이 소식을 알린 뒤에 처음의 옵션을 적는다. 자판이 떠 있으면 여기서 준 것이 남고, 아니면 덮이므로 끝난 뒤에 또 준다
  const onFocus = (event: Event) => {
    const field = fieldAt(event);
    if (off() || !field) return;
    const again = () => field === document.activeElement && field.focus({ preventScroll: true });
    again();
    queueMicrotask(again);
  };
  popup.addEventListener("mousedown", onPress);
  popup.addEventListener("click", onClick);
  popup.addEventListener("focus", onFocus, true);
  return () => {
    popup.removeEventListener("mousedown", onPress);
    popup.removeEventListener("click", onClick);
    popup.removeEventListener("focus", onFocus, true);
  };
}

/** 자판이 올라와도 창의 높이(dvh)는 그대로다. 실제로 보이는 자리를 재서 창에 알린다. onFit 은 잴 때마다 자판이 있는지와 함께 불린다 */
export function followVisibleArea(
  popup: HTMLDivElement | null,
  onFit?: (keyboard: boolean, view: VisualViewport) => void,
) {
  const view = window.visualViewport;
  if (!popup || !view) return;
  const fit = () => {
    const zoomed = view.scale > 1.01;
    popup.toggleAttribute("data-zoomed", zoomed);
    if (zoomed) return; // 손가락으로 확대한 것은 자판이 아니다
    popup.style.setProperty("--view-top", `${view.offsetTop}px`);
    popup.style.setProperty("--view-height", `${view.height}px`);
    // 자판이 홈 막대를 덮고 있으면 비울 필요가 없다
    const keyboard = window.innerHeight - view.height > KEYBOARD_MIN;
    if (keyboard) popup.style.setProperty("--view-bottom", "0px");
    else popup.style.removeProperty("--view-bottom");
    onFit?.(keyboard, view);
  };
  fit();
  const letGo = focusInPlace(popup);
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  return () => {
    letGo();
    view.removeEventListener("resize", fit);
    view.removeEventListener("scroll", fit);
  };
}

/**
 * 보이는 높이가 이만큼(ms) 그대로면 자판이 다 올라온 것으로 본다. 높이를 여러 번에 나눠 알리는 브라우저도 있고,
 * 창은 알린 높이까지 100ms(DialogContent 의 duration-100) 걸려 줄어들므로 그보다 길어야 한다
 */
export const KEYBOARD_QUIET = 150;
/**
 * 자판이 올라오지 않으면(하드웨어 자판, 막힌 자동 초점) 이만큼(ms)만 기다린다. 자판은 iOS 가 250ms(애플 포럼에 올라온
 * keyboardWillShow 기록), Android 가 285ms(AOSP InsetsController 의 ANIMATION_DURATION_SYNC_IME_MS) 동안 올라오고,
 * iOS Safari 는 주소창이 아래에 있으면 다 올라온 뒤에야 높이를 알린다(WebKit 버그 265578). 늦게 뜨는 몫까지 두 배쯤 둔다
 */
const KEYBOARD_LIMIT = 600;

/** 화면을 다 쓰는 창이 자판에 맞춰 다 줄어든 뒤에 ready 를 부른다. 자판이 창을 줄이지 않는 기기에서는 바로 부른다 */
export function afterKeyboard(ready: () => void) {
  const view = window.visualViewport;
  const shrinks = isPhone() && window.matchMedia("(pointer: coarse)").matches;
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
