"use client";

import { useSyncExternalStore } from "react";
import { MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
import type { ShelfYear } from "@/features/bookshelf/types";

/** 어워드에서 책을 내 독서기록부에 추가하는 일이 어디까지 왔는지 */
export type Adding = { state: "idle" | "saving" } | { state: "failed"; message: string };
/** 고른 연도에 이 책을 추가할 수 있는지까지 더한 것. 버튼에 보인다 */
export type AddStatus = Adding | { state: "added" | "full" };

/** 어워드를 그릴 때 읽은 내 독서기록부. 본인의 화면에만 온다 */
export interface OwnBooks {
  years: number[];
  /** 책이 있는 연도의 권수 */
  counts: Readonly<Record<number, number>>;
  /** 순위에 있는 책을 추가한 연도들. 열쇠는 isbn13 */
  yearsOf: Readonly<Record<string, readonly number[]>>;
}

interface Store {
  adding: Readonly<Record<string, Adding>>;
  /** 이 탭에서 책을 넣거나 뺀 연도에 있는 책(isbn13) 모두. OwnBooks 보다 새것이다 */
  shelves: Readonly<Record<string, readonly string[]>>;
}

const NONE: Store = { adding: {}, shelves: {} };
let all = NONE;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const update = (next: Partial<Store>) => {
  all = { ...all, ...next };
  for (const listener of listeners) listener();
};

const shelfKey = (shelfId: string | null, year: number) => `${shelfId}/${year}`;
/** 사람과 연도, 책마다 따로 기억한다. 저장하는 사이에 창을 닫거나 연도를 바꿔도 결과가 다른 책에 붙지 않는다 */
export const addingKey = (shelfId: string | null, year: number, isbn13: string) =>
  `${shelfKey(shelfId, year)}/${isbn13}`;

/** 연도를 바꾸면 화면이 새로 만들어지므로 화면 밖에 둔다. 새로고침하면 사라진다 */
export const useAdding = () =>
  useSyncExternalStore(
    subscribe,
    () => all,
    () => NONE,
  );

export const setAdding = (key: string, adding: Adding) =>
  update({ adding: { ...all.adding, [key]: adding } });

const isbnsOf = (books: readonly { isbn13: string }[]) => books.map(({ isbn13 }) => isbn13);

/** 책을 추가하고 받은 그 연도의 책들. 잇달아 추가한 것의 답이 뒤바뀌어 와도 빠뜨리지 않게 합친다 */
export function noteAdded(shelfId: string, { year, books }: ShelfYear) {
  const key = shelfKey(shelfId, year);
  const known = new Set([...(all.shelves[key] ?? []), ...isbnsOf(books)]);
  update({ shelves: { ...all.shelves, [key]: [...known] } });
}

/** 책을 뺐다. before 는 빼기 전에 그 연도에 있던 책들이다 */
export function noteRemoved(shelfId: string, { year, books: before }: ShelfYear, isbn13: string) {
  const key = shelfKey(shelfId, year);
  const left = (all.shelves[key] ?? isbnsOf(before)).filter((each) => each !== isbn13);
  update({ shelves: { ...all.shelves, [key]: left } });
}

/** 고를 수 있는 연도. 순위가 있는 연도와 내 독서기록부에 있는 연도이고, 최근 연도부터다 */
export function yearChoices(
  { shelves }: Store,
  shelfId: string | null,
  own: OwnBooks | null,
  years: readonly number[],
) {
  const mine = Object.keys(shelves).flatMap((key) => {
    const [owner, year] = key.split("/");
    return owner === shelfId ? [Number(year)] : [];
  });
  return [...new Set([...years, ...(own?.years ?? []), ...mine])].sort((a, b) => b - a);
}

/** 그 연도에 이 책을 추가할 수 있는지. 아직 내 독서기록부를 받지 못했으면 추가할 수 있다고 본다(서버가 다시 확인한다) */
export function statusOf(
  { adding, shelves }: Store,
  shelfId: string | null,
  own: OwnBooks | null,
  year: number,
  isbn13: string,
): AddStatus {
  const now = adding[addingKey(shelfId, year, isbn13)];
  if (now?.state === "saving") return now;
  const known = shelves[shelfKey(shelfId, year)];
  if (known ? known.includes(isbn13) : own?.yearsOf[isbn13]?.includes(year)) return { state: "added" };
  if (now?.state === "failed") return now;
  if ((known?.length ?? own?.counts[year] ?? 0) >= MAX_BOOKS_PER_YEAR) return { state: "full" };
  return { state: "idle" };
}
