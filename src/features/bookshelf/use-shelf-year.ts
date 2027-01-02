"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cameWithDocument } from "@/components/my-shelf";
import { useT } from "@/i18n/client";
import type { CoverFlowHandle } from "./CoverFlow";
import { syncLibrary } from "./library-memory";
import { fetchShelfYear } from "./shelf-client";
import { isSaving, noteEdit, renew, showShelf, startReading } from "./shelf-saves";
import type { ShelfFocus, ShelfYear } from "./types";

const PENDING_RETRY_MS = 3000;
const PENDING_RETRIES = 12;
/** 이보다 빨리(ms) 잇달아 바꾸면 이만큼 멈춘 뒤의 연도만 받아서 보인다. 지나가는 연도는 번쩍이지 않는다 */
const HURRY_MS = 220;
/** 새 연도가 이만큼(ms) 지나도 오지 않으면 기다린다고 알린다 */
const WAIT_MS = 200;

/**
 * 떠난 책장. 화면이 넷 이상 쌓이면 Next 가 오래된 화면을 버리므로, 다시 만들 때 여기서 이어받는다. 받아 둔 화면(RSC)은
 * 고치기 전의 것일 수 있다. 이 문서의 메모리에만 있고, 보는 사람이 바뀌면 문서를 새로 받으므로 함께 사라진다
 */
interface Left {
  shelfId: string;
  years: number[];
  counts: Record<number, number>;
  books: RefObject<Map<number, ShelfYear>>;
}
let left: Left | null = null;

/** 보던 연도만 남기고 다시 받게 한다. 저장하는 중인 연도는 서버가 아직 옛것이라 남긴다 */
const carry = (books: Map<number, ShelfYear> | undefined, shown: ShelfYear) =>
  new Map([...[...(books ?? [])].filter(([year]) => isSaving(year)), [shown.year, shown]]);

/** 받은 책장과, 그것이 아직 새것인지 */
interface Received {
  next: ShelfYear;
  isLatest: () => boolean;
}

interface Options {
  shelfId: string;
  years: number[];
  counts: Record<number, number>;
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
  counts: initialCounts,
  initial: sent,
  flow,
  isFlowVisible,
  onError,
}: Options) {
  const t = useT();
  const [known] = useState(() => (left?.shelfId === shelfId ? left : null));
  const [initial] = useState(() => known?.books.current.get(sent.year) ?? sent);
  const [years, setYears] = useState(known?.years ?? initialYears);
  const [counts, setCounts] = useState(known?.counts ?? initialCounts);
  const [shelf, setShelf] = useState(initial);
  const [selected, setSelected] = useState(initial.year);
  const [focus, setFocus] = useState<ShelfFocus | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [opening] = useState(() => carry(known?.books.current, initial));
  const cache = useRef(opening);
  const loading = useRef(new Map<number, Promise<Received>>());
  const turn = useRef(0);
  const turnedAt = useRef(-Infinity);
  const shown = useRef(initial);

  useEffect(() => {
    left = { shelfId, years, counts, books: cache };
  }, [shelfId, years, counts]);

  /** 책장에 연도를 넣고 권수를 맞춘다 */
  const tally = ({ year, books }: ShelfYear) => {
    if (books.length > 0)
      setYears((prev) => (prev.includes(year) ? prev : [...prev, year].sort((a, b) => b - a)));
    setCounts((prev) => ((prev[year] ?? 0) === books.length ? prev : { ...prev, [year]: books.length }));
  };

  const commit = (next: ShelfYear, nextFocus: ShelfFocus | null = null) => {
    cache.current.set(next.year, next);
    shown.current = next;
    setFocus(nextFocus);
    setShelf(next);
    tally(next);
  };

  const receive = async (year: number): Promise<Received> => {
    const reading = startReading(year);
    const { years: latest, counts: latestCounts, ...next } = await fetchShelfYear(shelfId, year);
    // 그사이 어느 연도든 고쳤거나 저장하는 중이면 옛 연도와 권수일 수 있다
    if (reading.all()) {
      setYears((prev) => (latest.join() === prev.join() ? prev : latest));
      setCounts((prev) => (JSON.stringify(latestCounts) === JSON.stringify(prev) ? prev : latestCounts));
    }
    return { next, isLatest: reading.year };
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
    load(year).then(
      ({ next, isLatest }) => {
        if (isLatest() && !cache.current.has(year)) cache.current.set(year, next);
      },
      () => {},
    );
  };

  const remember = (year: number) => {
    const url = new URL(window.location.href);
    if (url.pathname !== `/s/${shelfId}`) return; // 바꾸는 사이에 다른 화면으로 갔다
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
    const slow = setTimeout(() => mine === turn.current && setWaiting(true), WAIT_MS);
    const hurried = performance.now() - turnedAt.current < HURRY_MS;
    turnedAt.current = performance.now();
    const prepared = async () => {
      if (hurried) {
        await new Promise((resolve) => setTimeout(resolve, HURRY_MS));
        if (mine !== turn.current) return;
      }
      if (cache.current.has(year)) return;
      const { next, isLatest } = await load(year);
      // 받는 사이에 다른 해로 갔어도 돌아올 때 쓴다
      if (!cache.current.has(year)) cache.current.set(year, next);
      // 기다리게 하지 않고 먼저 보인 옛것이다
      if (!isLatest()) renew(year);
    };
    try {
      const hiding = isFlowVisible() ? flow.current?.hide(direction) : undefined;
      await Promise.all([prepared(), hiding]);
      // 책을 치우는 사이에 고친 것까지 보인다
      const next = cache.current.get(year);
      if (mine !== turn.current || !next) return false;
      commit(next, nextFocus);
      remember(year);
      return true;
    } catch {
      if (mine !== turn.current) return false;
      setSelected(shown.current.year);
      onError(t("shelf.loadFailed", { year }));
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
    noteEdit(year);
    const target = cache.current.get(year);
    if (!target) return;
    const books = change(target.books);
    if (books === target.books) return; // 바뀐 것은 없어도 그사이 오던 옛 응답은 버린다
    const next = { ...target, books };
    cache.current.set(year, next);
    syncLibrary(shelfId, next);
    if (shown.current.year === year) commit(next);
  };

  /** 서버의 책장과 다시 맞춘다. 움직이는 중이면 멎은 뒤에 바꾼다. 저장하는 중이면 묻지 않고 끝난 뒤로 미룬다 */
  const refresh = async (year: number) => {
    if (isSaving(year)) return renew(year);
    if (!cache.current.has(year)) return; // 고를 때 새로 받는다
    const received = await receive(year).catch(() => null);
    if (!received) return;
    await flow.current?.whenIdle();
    const { next, isLatest } = received;
    if (!isLatest()) return renew(year);
    if (JSON.stringify(cache.current.get(year)) === JSON.stringify(next)) return;
    cache.current.set(year, next);
    if (shown.current.year === year) commit(next);
  };

  // 새 책을 꽂아 돌아왔을 때 — 다른 연도였으면 그 연도로 넘어가고, 같은 연도면 그 자리에 떨어진다
  const accept = (next: ShelfYear, entryId: string) => {
    noteEdit(next.year);
    tally(next);
    syncLibrary(shelfId, next);
    if (shown.current.year === next.year && selected === next.year)
      commit(next, { id: entryId, isNew: true });
    else void select(next.year, next, { id: entryId, isNew: true });
  };

  /** 다른 화면에서 꽂은 책을 넣는다. 보던 연도와 책은 그대로 둔다 */
  const absorb = (next: ShelfYear) => {
    noteEdit(next.year);
    tally(next);
    syncLibrary(shelfId, next);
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

  // 순위(어워드)에 갔다가 돌아오면 이 화면은 그대로 남아 있고, 처음 열 때도 미리 받아 둔 것일 수 있다.
  // 그사이 다른 기기에서 바꾼 것이 있는지 확인한다
  const revisited = useRef(known !== null || !cameWithDocument(`/s/${shelfId}`));
  useEffect(() => {
    const leave = showShelf((year) => void refresh(year));
    if (revisited.current) {
      cache.current = carry(cache.current, shown.current);
      renew(shown.current.year);
    }
    revisited.current = true;
    return leave;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면에 다시 나타날 때만 돈다
  }, []);

  return {
    shelf,
    years,
    counts,
    selected,
    focus,
    waiting,
    /** 아직 못 받은 책을 다시 묻기를 그만뒀는지 */
    gaveUp: retries >= PENDING_RETRIES,
    select,
    open,
    prepare,
    edit,
    accept,
    absorb,
  };
}
