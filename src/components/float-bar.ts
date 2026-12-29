// 제자리에 떠 있는 위쪽 줄(내 서재 · 어워드의 이름 · 연도 · 정렬)과 그 뒤로 지나가는 목록.
//
// 줄도 목록의 상자도 스크롤에 따라 움직이지 않는다. 목록이 맨 위에 있지 않은 동안에만 main 에 data-over 를 적어
// 줄 뒤의 바탕(bookshelf.module.css 의 .bar[data-cover])을 드러낸다. 바뀌는 순간에만 적는다

/** scroller 가 줄 뒤로 지나가게 한다. 돌려준 것을 부르면 그만둔다 */
export function floatBar(scroller: HTMLElement) {
  const main = scroller.closest("main")!;
  let over = false;
  const look = () => {
    const next = scroller.scrollTop > 0;
    if (next !== over) main.toggleAttribute("data-over", (over = next));
  };
  let gutter = 0;
  const observer = new ResizeObserver(() => {
    // 스크롤 막대가 자리를 차지하는 기기에서는 줄이 막대를 덮지 않는다
    const width = scroller.offsetWidth - scroller.clientWidth;
    if (width !== gutter) main.style.setProperty("--gutter", `${(gutter = width)}px`);
  });
  observer.observe(scroller);
  look();
  scroller.addEventListener("scroll", look, { passive: true });
  return () => {
    scroller.removeEventListener("scroll", look);
    observer.disconnect();
    main.removeAttribute("data-over");
  };
}
