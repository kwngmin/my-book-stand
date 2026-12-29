// 아래로 스크롤하면 앱바 아래의 줄(화면 이름 · 연도 · 정렬)이 앱바 뒤로 올라가고, 위로 스크롤하면 내려온다(내 서재 · 어워드).
//
// 목록은 처음부터 그 줄의 밑까지 깔려 있어(bookshelf.module.css 의 .underBar[data-tucks]) 줄만 transform 으로 움직인다.
// 숨은 상태는 main 의 data-tucked 하나이고, 바뀌는 순간에만 적는다. React 는 다시 그리지 않는다.

/** 방향이 바뀌고 이만큼(px) 더 가야 숨거나 나온다. 손끝의 떨림에는 움직이지 않는다 */
const HIDE_AFTER = 16;
const SHOW_AFTER = 10;

const mainOf = (element: Element | null) => element?.closest("main");

/** 숨은 줄을 다시 보인다 */
export const untuck = (element: Element | null) => mainOf(element)?.removeAttribute("data-tucked");

/** scroller 의 스크롤에 맞춰 그 화면의 줄을 숨기고 보인다. 돌려준 것을 부르면 보이는 채로 그만둔다 */
export function tuckBar(scroller: HTMLElement) {
  const main = mainOf(scroller)!;
  const listeners = new AbortController();
  const { signal } = listeners;
  /** 줄의 높이. 목록의 윗여백과 같다 */
  let bar = 0;
  let height = -1;
  let max = 0;
  /** 지금 방향으로 돌아선 자리 */
  let turn = 0;

  const isHeld = () => main.querySelector('[data-bar] :is(:focus-visible, [aria-expanded="true"])') !== null;

  const onScroll = () => {
    const { clientHeight, scrollHeight } = scroller;
    const limit = Math.max(0, scrollHeight - clientHeight);
    // 끝을 지나 튕기는 동안에는 끝에 멈춰 있는 것으로 본다
    const y = Math.min(limit, Math.max(0, scroller.scrollTop));
    // 처음이거나(돌아와 보던 자리로 맞춘 것) 창의 높이가 바뀌었거나(주소 막대) 목록이 짧아져 끌려 온 것은 사람이 민 것이 아니다
    const moved = height === clientHeight && !(limit < max && y >= limit - 1);
    if (!moved) {
      height = clientHeight;
      turn = y;
    }
    max = limit;
    const tucked = main.hasAttribute("data-tucked");
    turn = tucked ? Math.max(turn, y) : Math.min(turn, y);
    if (y <= bar) {
      // 이보다 위에서 숨기면 목록의 윗여백이 빈 채로 드러난다
      if (tucked) untuck(main);
      turn = y;
    } else if (tucked ? turn - y > SHOW_AFTER : y - turn > HIDE_AFTER) {
      if (!tucked && isHeld()) turn = y;
      else {
        main.toggleAttribute("data-tucked", !tucked);
        turn = y;
      }
    }
  };
  // 숨은 줄의 버튼에 초점이 오면 나온다
  const onFocus = ({ target }: FocusEvent) => {
    if (target instanceof Element && target.closest("[data-bar]")) untuck(main);
  };

  let gutter = 0;
  const observer = new ResizeObserver(() => {
    bar = parseFloat(getComputedStyle(scroller).paddingTop);
    // 스크롤 막대가 자리를 차지하는 기기에서는 줄이 막대를 덮지 않는다
    const width = scroller.offsetWidth - scroller.clientWidth;
    if (width !== gutter) main.style.setProperty("--gutter", `${(gutter = width)}px`);
  });
  observer.observe(scroller);

  main.setAttribute("data-tucks", "");
  scroller.addEventListener("scroll", onScroll, { passive: true, signal });
  main.addEventListener("focusin", onFocus, { signal });
  return () => {
    listeners.abort();
    observer.disconnect();
    main.removeAttribute("data-tucks");
    untuck(main);
  };
}
