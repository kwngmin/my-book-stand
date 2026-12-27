import { useRef, useState } from "react";
import { searchForBooks } from "@/features/bookshelf/actions";
import { useT } from "@/i18n/client";
import type { BookOrigin, BookSearchItem, BookSearchResult } from "../books/types";

type Answer = Awaited<ReturnType<typeof searchForBooks>> | null;

interface ShownResult {
  origin: BookOrigin;
  /** 쪽을 바꿔 찾다가 실패했으면 null */
  items: BookSearchItem[] | null;
  anyOrigin: boolean;
}

interface BookSearchOptions {
  onMessage: (message: string) => void;
  /** 새 결과로 바꾸기 직전 */
  onShow: () => void;
}

const tidy = (query: string) => query.trim().replace(/\s+/g, " ");
const keyOf = (query: string, origin: BookOrigin) => `${origin} ${query}`;

/** 국내와 외국 중 고른 쪽에서 찾는다. 창이 열려 있는 동안 본 결과는 기억해 두고 다시 묻지 않는다 */
export function useBookSearch({ onMessage, onShow }: BookSearchOptions) {
  const t = useT();
  const [origin, setOrigin] = useState<BookOrigin>("BOOK");
  const [shown, setShown] = useState<ShownResult | null>(null);
  const [searching, setSearching] = useState(false);
  const done = useRef(new Map<string, BookSearchResult>());
  /** 답을 기다리는 검색. 돌아왔을 때 같은 것을 또 묻지 않는다 */
  const asking = useRef(new Map<string, Promise<Answer>>());
  /** 마지막 검색의 번호. 늦게 온 앞의 답은 버린다 */
  const latest = useRef(0);
  const lastQuery = useRef("");

  const ask = (query: string, from: BookOrigin) => {
    const key = keyOf(query, from);
    const waiting = asking.current.get(key);
    if (waiting) return waiting;
    const answer = searchForBooks({ query, origin: from })
      .catch(() => null)
      .then((result) => {
        asking.current.delete(key);
        if (result?.ok) {
          const { items, anyOrigin } = result;
          for (const each of anyOrigin ? (["BOOK", "FOREIGN"] as const) : [from])
            done.current.set(keyOf(query, each), { items, anyOrigin });
        }
        return result;
      });
    asking.current.set(key, answer);
    return answer;
  };

  const show = (result: BookSearchResult, from: BookOrigin) => {
    onShow();
    setShown({ ...result, origin: from });
  };

  const run = async (query: string, from: BookOrigin) => {
    const turn = ++latest.current;
    lastQuery.current = query;
    onMessage("");
    const known = done.current.get(keyOf(query, from));
    if (known) {
      setSearching(false);
      show(known, from);
      return;
    }
    setSearching(true);
    const result = await ask(query, from);
    if (turn !== latest.current) return;
    setSearching(false);
    if (result?.ok) {
      show(result, from);
    } else {
      // 다른 쪽에서 찾은 책을 고른 쪽의 결과처럼 남겨 두지 않는다
      setShown(
        (prev) => prev && (prev.origin === from ? prev : { origin: from, items: null, anyOrigin: false }),
      );
      onMessage(result?.message ?? t("error.offline"));
    }
  };

  return {
    origin,
    shown,
    searching,
    search: (query: string) => void run(tidy(query), origin),
    /** 쓰여 있는 말로 곧바로 다시 찾는다. 글자를 지웠으면 마지막에 찾은 말로 찾는다 */
    changeOrigin: (next: BookOrigin, typed: string) => {
      if (next === origin) return;
      setOrigin(next);
      const query = tidy(typed) || lastQuery.current;
      if (query) void run(query, next);
    },
  };
}
