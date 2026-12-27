import { expect, test } from "vitest";
import { findEntrance } from "@/components/leave-shelf";

const at = (...paths: (string | null)[]) =>
  paths.map((path) => ({ url: path && new URL(path, "https://example.com").href }));
const found = (entries: { url: string | null }[], index = entries.length - 1) => {
  const entry = findEntrance(entries, index, "/s/dem2reader");
  return entry && entries.indexOf(entry);
};

test("책장 안에서 쌓인 기록을 건너뛰어 책장을 연 화면을 찾는다", () => {
  const shelf = ["/s/dem2reader", "/s/dem2reader?year=2025&view=library", "/s/dem2reader?year=2024"];
  expect(found(at("/friends", ...shelf))).toBe(0);
  expect(found(at("/s/mine", "/friends", "/rank?from=dem2reader", ...shelf))).toBe(2);
  // 앞으로 갈 기록은 보지 않는다
  expect(found(at("/friends", ...shelf, "/rank"), 2)).toBe(0);
});

test("링크로 바로 들어왔거나 책장이 아닌 다른 화면에서 왔으면 없다", () => {
  expect(found(at("/s/dem2reader", "/s/dem2reader?view=library"))).toBeNull();
  expect(found(at("/login", "/s/dem2reader"))).toBeNull();
  expect(found(at("/friends", "/s/dem2nanum2", "/s/dem2reader"))).toBeNull();
  expect(found(at("/friends", null, "/s/dem2reader"))).toBeNull(); // 볼 수 없는 기록
});
