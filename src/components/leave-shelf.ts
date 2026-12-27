import { useSyncExternalStore } from "react";

/** 이웃의 책장으로 들어가는 화면. 책장에서 뒤로 가면 이리로 돌아온다 */
const isEntrance = (path: string) => path === "/friends" || path === "/rank";
const pathOf = (href: string) => new URL(href, "http://here").pathname;

/**
 * 방문 기록에서 이 책장을 연 화면을 찾는다. 책장 안에서 쌓인 기록(모든책장을 오간 것)은 건너뛴다.
 * 링크로 바로 들어왔거나 다른 데서 왔으면 null
 */
export function findEntrance<T extends { url: string | null }>(
  entries: readonly T[],
  index: number,
  shelfPath: string,
): T | null {
  const before = entries.slice(0, index).findLast(({ url }) => !url || pathOf(url) !== shelfPath);
  return before?.url && isEntrance(pathOf(before.url)) ? before : null;
}

// 브라우저에서만 쓴다. 공통 틀의 툴바가 채운다
let viewerShelf: string | null | undefined;
let last = "";
let entrance: string | null = null;

/** 화면이 바뀔 때마다 부른다 */
export function noteScreen(href: string, viewer: string | null) {
  viewerShelf = viewer;
  const path = pathOf(href);
  if (path.startsWith("/s/") && pathOf(last) !== path) entrance = isEntrance(pathOf(last)) ? last : null;
  last = href;
}

const unchanging = () => () => {};
/** 아직 내용이 오지 않은 이 책장이 남의 것인지. 앱 안에서 옮겨 왔을 때만 미리 안다 */
export const useIsNeighbor = (path: string) =>
  useSyncExternalStore(
    unchanging,
    () => viewerShelf !== undefined && path.startsWith("/s/") && path !== `/s/${viewerShelf}`,
    () => false,
  );

/**
 * 이웃의 책장에서 한 번에 나온다. 연 화면으로 기록을 거슬러 가면 그 화면이 스크롤까지 그대로 다시 보인다.
 * 기록을 볼 수 없는 옛 브라우저에서는 그 화면을 새로 얹고, 링크로 바로 들어왔으면 fallback 으로 간다
 */
export function leaveShelf(push: (href: string) => void, fallback: string) {
  if (!("navigation" in window)) return push(entrance ?? fallback);
  const { navigation, location } = window;
  const found = findEntrance(navigation.entries(), navigation.currentEntry?.index ?? 0, location.pathname);
  if (!found) return push(fallback);
  // 잇달아 눌러도 같은 자리로 간다. 도중에 다른 데로 가면 거절되는데, 그때는 할 일이 없다
  const { committed, finished } = navigation.traverseTo(found.key);
  for (const step of [committed, finished]) step?.catch(() => {});
}
