"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { CoverFlowHandle } from "./CoverFlow";
import { fetchShelfYear } from "./shelf-client";
import type { ShelfFocus, ShelfYear } from "./types";

const PENDING_RETRY_MS = 3000;
const PENDING_RETRIES = 12;

interface Options {
  shelfId: string;
  years: number[];
  initial: ShelfYear;
  flow: RefObject<CoverFlowHandle | null>;
  /** 커버플로우가 화면에 보이는 중인지. 목록에서는 책을 치우는 움직임을 기다리지 않는다 */
  isFlowVisible: () => boolean;
  onError: (message: string) => void;
}

/**
 * 보고 있는 연도의 책과, 연도를 바꾸는 순서를 맡는다.
 * 책을 치우는 움직임과 새 책을 받는 일을 함께 시작해 둘 다 끝났을 때 바꾼다.
 */
export function useShelfYear({
  shelfId,
  years: initialYears,
  initial,
  flow,
  isFlowVisible,
  onError,
}: Options) {
  const [years, setYears] = useState(initialYears);
  const [shelf, setShelf] = useState(initial);
  const [selected, setSelected] = useState(initial.year);
  const [focus, setFocus] = useState<ShelfFocus | null>(null);
  const [waiting, setWaiting] = useState(false);
  const cache = useRef(new Map([[initial.year, initial]]));
  const loading = useRef(new Map<number, Promise<ShelfYear>>());
  const turn = useRef(0);
  const shown = useRef(initial);
  /** 내가 고친 횟수. 고치는 사이에 도착한 옛 응답을 버리는 데 쓴다 */
  const edits = useRef(0);

  const commit = (next: ShelfYear, nextFocus: ShelfFocus | null = null) => {
    cache.current.set(next.year, next);
    shown.current = next;
    setFocus(nextFocus);
    setShelf(next);
  };

  const receive = async (year: number): Promise<ShelfYear> => {
    const { years: latest, ...next } = await fetchShelfYear(shelfId, year);
    // 지금 고른 연도는 마지막 책을 빼도 남겨 둔다
    setYears((prev) => {
      const merged = [...new Set([...latest, shown.current.year])].sort((a, b) => b - a);
      return merged.join() === prev.join() ? prev : merged;
    });
    return next;
  };

  const load = (year: number) => {
    const running = loading.current.get(year);
    if (running) return running;
    const request = receive(year).finally(() => loading.current.delete(year));
    loading.current.set(year, request);
    return request;
  };

  /** 누르기 전에 미리 받아 둔다. 실패는 누를 때 다시 알린다 */
  const prepare = (year: number) => {
    if (cache.current.has(year)) return;
    const seen = edits.current;
    load(year).then(
      (next) => {
        if (seen === edits.current) cache.current.set(year, next);
      },
      () => {},
    );
  };

  const remember = (year: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("year", String(year));
    window.history.replaceState(null, "", url);
  };

  /** 그 연도로 바꾼다. 다 바꿨으면 true */
  const select = async (year: number, ready?: ShelfYear, nextFocus: ShelfFocus | null = null) => {
    if (ready) cache.current.set(year, ready);
    if (year === selected && !ready) return year === shown.current.year;
    const mine = ++turn.current;
    const direction = Math.sign(shown.current.year - year);
    setSelected(year);
    const slow = setTimeout(() => setWaiting(true), 350);
    try {
      const known = cache.current.get(year);
      const hiding = isFlowVisible() ? flow.current?.hide(direction) : undefined;
      const [next] = await Promise.all([known ?? load(year), hiding]);
      if (mine !== turn.current) return false;
      commit(next, nextFocus);
      remember(year);
      return true;
    } catch {
      if (mine !== turn.current) return false;
      setSelected(shown.current.year);
      onError(`${year}년 책장을 불러오지 못했습니다`);
      return false;
    } finally {
      clearTimeout(slow);
      if (mine === turn.current) {
        setWaiting(false);
        flow.current?.show();
      }
    }
  };

  /** 책장이 가려져 있는 동안 year 의 책 id 로 옮겨 둔다. 드러낼 준비가 되면 true */
  const open = async (year: number, id: string) => {
    if (year === shown.current.year && year === selected) {
      flow.current?.reveal(id);
      return true;
    }
    return select(year, undefined, { id, isNew: false });
  };

  /** 지금 연도의 책을 고친다(평점 · 빼기 · 순서). 화면에 바로 보인다 */
  const edit = (year: number, change: (books: ShelfYear["books"]) => ShelfYear["books"]) => {
    edits.current++;
    const target = cache.current.get(year);
    if (!target) return;
    const books = change(target.books);
    if (books === target.books) return; // 바뀐 것은 없어도 그사이 오던 옛 응답은 버린다
    const next = { ...target, books };
    cache.current.set(year, next);
    if (shown.current.year === year) commit(next);
  };

  /** 서버의 책장과 다시 맞춘다. 움직이는 중이면 멎은 뒤에 바꾼다 */
  const refresh = async (year: number) => {
    const seen = edits.current;
    const next = await receive(year).catch(() => null);
    if (!next) return;
    await flow.current?.whenIdle();
    if (seen !== edits.current) return;
    if (JSON.stringify(cache.current.get(year)) === JSON.stringify(next)) return;
    cache.current.set(year, next);
    if (shown.current.year === year) commit(next);
  };

  /** 새로 추가한 연도의 책장으로 간다 */
  const openAdded = (next: ShelfYear) => {
    setYears((prev) => [...new Set([...prev, next.year])].sort((a, b) => b - a));
    return select(next.year, next);
  };

  // 새 책을 꽂아 돌아왔을 때 — 다른 연도였으면 그 연도로 넘어가고, 같은 연도면 그 자리에 떨어진다
  const accept = (next: ShelfYear, entryId: string) => {
    edits.current++;
    setYears((prev) => [...new Set([...prev, next.year])].sort((a, b) => b - a));
    if (shown.current.year === next.year && selected === next.year)
      commit(next, { id: entryId, isNew: true });
    else void select(next.year, next, { id: entryId, isNew: true });
  };

  /** 다른 화면에서 꽂은 책을 넣는다. 보던 연도와 책은 그대로 둔다 */
  const absorb = (next: ShelfYear) => {
    edits.current++;
    setYears((prev) => [...new Set([...prev, next.year])].sort((a, b) => b - a));
    if (shown.current.year === next.year) commit(next);
    else cache.current.set(next.year, next);
  };

  // 예스24에서 아직 못 받은 책이 있으면 몇 번 더 물어본다
  const pending = shelf.books.some((book) => book.status === "pending");
  const [retries, setRetries] = useState(0);
  useEffect(() => {
    if (!pending || retries >= PENDING_RETRIES) return;
    let live = true;
    const timer = setTimeout(async () => {
      await refresh(shelf.year);
      if (live) setRetries((n) => n + 1);
    }, PENDING_RETRY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh 는 ref 로만 최신 값을 읽는다
  }, [pending, retries, shelf.year]);

  // 순위(북 오브 더 이어)에 갔다가 돌아오면 이 화면은 그대로 남아 있다. 그사이 바뀐 것이 있는지 확인한다
  const revisited = useRef(false);
  useEffect(() => {
    if (revisited.current) {
      cache.current = new Map([[shown.current.year, shown.current]]);
      void refresh(shown.current.year);
    }
    revisited.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면에 다시 나타날 때만 돈다
  }, []);

  return {
    shelf,
    years,
    selected,
    focus,
    waiting,
    select,
    open,
    prepare,
    edit,
    refresh,
    accept,
    absorb,
    openAdded,
  };
}
