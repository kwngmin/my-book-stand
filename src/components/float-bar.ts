// 제자리에 떠 있는 위쪽 줄(내 서재 · 어워드의 이름 · 연도 · 정렬, 더 보기의 이름 · 뒤로)과 그 뒤로 지나가는 목록.
//
// 줄도 목록의 상자도 스크롤에 따라 움직이거나 바뀌지 않는다. 줄 뒤의 바탕은 늘 켜져 있다(bookshelf.module.css 의 .bar[data-cover])

/** scroller 의 스크롤 막대가 자리를 차지하는 기기에서 줄이 막대를 덮지 않게 한다. 돌려준 것을 부르면 그만둔다 */
export function floatBar(scroller: HTMLElement) {
  const main = scroller.closest("main")!;
  // 같은 줄을 다른 목록이 쓰고 난 뒤일 수 있어 처음에는 0 이어도 적는다
  let gutter = -1;
  const observer = new ResizeObserver(() => {
    const width = scroller.offsetWidth - scroller.clientWidth;
    if (width !== gutter) main.style.setProperty("--gutter", `${(gutter = width)}px`);
  });
  observer.observe(scroller);
  return () => observer.disconnect();
}
