import { countTitleLines } from "./use-title-lines";

/** 보이는 줄을 그린 다음, 한 프레임에 그리는 줄 수. 여는 움직임이나 스크롤과 겹쳐도 프레임을 넘기지 않는다 */
const ROWS_PER_FRAME = 2;
/** 보이는 곳의 위아래로 미리 그려 두는 거리(목록 높이의 비율). 모두 그려 두면 스크롤할 때마다 브라우저가 살필 것이 는다 */
const AHEAD = "200%";

/** 줄의 제목(ShelfList.tsx 의 h3)은 1rem, 굵기 600 이다 */
const TITLE_WEIGHT = 600;
const titleSize = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
/** 한가할 때 한 번에 재는 제목 수와 그 사이(ms) */
const WARM_TITLES = 10;
const WARM_GAP = 60;

const isLeft = (row: HTMLElement) => row.dataset.drawn === undefined;

/**
 * 제목의 폭을 조금씩 미리 재어 둔다. 여는 순간이나 스크롤하는 동안에 100개를 한꺼번에 재면 멈칫한다.
 * 다 잴 때마다 done 을 부른다. now 가 false 면 글꼴이 새로 왔을 때만 잰다
 */
export function warmRowHeights(titles: readonly string[], now = true, done?: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const warm = (from: number) => {
    countTitleLines(titles.slice(from, from + WARM_TITLES), titleSize(), 0, TITLE_WEIGHT);
    if (from + WARM_TITLES < titles.length) timer = setTimeout(warm, WARM_GAP, from + WARM_TITLES);
    else done?.();
  };
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(warm, WARM_GAP, 0);
  };
  if (now) start();
  // 제목 글꼴은 조각마다 늦게 온다. 온 뒤에 잰 것만 남는다
  document.fonts.addEventListener("loadingdone", start);
  return () => {
    clearTimeout(timer);
    document.fonts.removeEventListener("loadingdone", start);
  };
}

/**
 * 아직 그리지 않은 줄의 높이를 그린 뒤와 같게 한다. 줄마다 다른 것은 제목이 한 줄인지 두 줄인지뿐이다
 * (bookshelf.module.css 의 listItem). titles 는 rows 와 순서가 같다
 */
export function fitRowHeights(rows: readonly HTMLElement[], titles: readonly string[]) {
  const heading = rows[0]?.querySelector("h3");
  if (!heading || !rows.some(isLeft)) return;
  const lines = countTitleLines(titles, titleSize(), heading.clientWidth, TITLE_WEIGHT);
  const stale = rows.filter((row, i) => {
    if (row.hasAttribute("data-two-lines") === (lines[i] === 2)) return false;
    row.toggleAttribute("data-two-lines");
    return isLeft(row) && !row.matches(":focus-within");
  });
  // 한 번 그렸다가 지운 줄은 브라우저가 옛 높이를 기억하고 있다. 한 프레임을 숨겨 지나가면 잊는다
  for (const row of stale) row.dataset.stale = "";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const row of stale) delete row.dataset.stale;
    }),
  );
}

/**
 * 목록을 나눠 그린다. 여는 첫 프레임에는 창의 틀만(그때는 창이 아직 보이지 않는다), 다음 프레임에 보이는 줄을,
 * 그 뒤로 가까운 줄부터 조금씩 그린다. 줄은 모두 있으므로 찾기와 낭독기, 키보드는 어느 줄에나 닿는다.
 * 화면에 들어올 때 그리면(content-visibility: auto) Safari 에서는 빨리 밀 때 빈 줄이 먼저 보이므로,
 * 스크롤하는 동안에도 위아래를 미리 그려 둔다. 돌려준 함수를 부르면 그만둔다
 */
export function drawRows(scroller: HTMLElement, rows: readonly HTMLElement[]) {
  const left = new Set<HTMLElement>();
  let first = true;
  let raf = 0;
  const step = () => {
    raf = 0;
    const { scrollTop, clientHeight } = scroller;
    const middle = scrollTop + clientHeight / 2;
    // 보이는 곳에서 떨어진 거리. 걸쳐 있으면 0
    const near = [...left]
      .map((row) => ({
        row,
        away: Math.max(0, Math.abs(row.offsetTop + row.offsetHeight / 2 - middle) - clientHeight / 2),
      }))
      .sort((a, b) => a.away - b.away);
    const seen = near.filter(({ row, away }) => away < row.offsetHeight / 2).length;
    for (const { row } of near.slice(0, first ? seen : ROWS_PER_FRAME)) {
      row.dataset.drawn = "";
      left.delete(row);
    }
    first = false;
    scroller.dataset.awake = "";
    if (left.size > 0) raf = requestAnimationFrame(step);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const row = target as HTMLElement;
        if (!isIntersecting) {
          left.delete(row);
          delete row.dataset.drawn;
        } else if (isLeft(row)) left.add(row);
      }
      if (left.size > 0) raf ||= requestAnimationFrame(step);
    },
    { root: scroller, rootMargin: `${AHEAD} 0px` },
  );
  for (const row of rows) observer.observe(row);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(raf);
  };
}

/** 닫히면 되돌린다. 다시 열 때는 그때 보이는 줄부터 그린다 */
export function eraseRows(scroller: HTMLElement, rows: readonly HTMLElement[]) {
  delete scroller.dataset.awake;
  for (const row of rows) delete row.dataset.drawn;
}
