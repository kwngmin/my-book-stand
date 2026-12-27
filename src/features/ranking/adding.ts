"use client";

import { useSyncExternalStore } from "react";

/** 어워드에서 책을 내 독서기록부에 추가하는 일이 어디까지 왔는지 */
export type Adding = { state: "idle" | "saving" | "added" } | { state: "failed"; message: string };

const NONE: Readonly<Record<string, Adding>> = {};
let all = NONE;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** 사람과 연도, 책마다 따로 기억한다. 저장하는 사이에 창을 닫거나 연도를 바꿔도 결과가 다른 책에 붙지 않는다 */
export const addingKey = (shelfId: string | null, year: number, isbn13: string) =>
  `${shelfId}/${year}/${isbn13}`;

/** 연도를 바꾸면 화면이 새로 만들어지므로 화면 밖에 둔다. 새로고침하면 사라진다 */
export const useAdding = () =>
  useSyncExternalStore(
    subscribe,
    () => all,
    () => NONE,
  );

export function setAdding(key: string, adding: Adding) {
  all = { ...all, [key]: adding };
  for (const listener of listeners) listener();
}
