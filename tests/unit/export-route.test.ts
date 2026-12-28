import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET, POST } from "@/app/api/export/[shelfId]/route";
import { DEMO_COOKIE } from "@/features/demo/session";
import { fillNames } from "@/features/export/download";
import type { ExportRecords, TitleAnswer } from "@/features/export/types";

const seen = vi.hoisted(() => ({ user: null as string | null, demoBooks: true }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === DEMO_COOKIE && seen.user ? { value: seen.user } : undefined),
  }),
}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/lib/env", () => ({ yes24ApiKey: () => "test", isDevelopment: false }));
vi.mock("@/lib/demo", async (original) => ({
  ...(await original<typeof import("@/lib/demo")>()),
  usesDemoBooks: () => seen.demoBooks,
}));

const MINE = "dem2nanum2"; // demo-reader-1
const ask = (shelfId: string, body?: unknown, signal?: AbortSignal | null) => {
  const context = { params: Promise.resolve({ shelfId }) };
  const url = `http://localhost/api/export/${shelfId}`;
  return body === undefined
    ? GET(new Request(url), context)
    : POST(new Request(url, { method: "POST", body: JSON.stringify(body), signal }), context);
};
const recordsOf = async () => (await (await ask(MINE)).json()) as ExportRecords;

beforeEach(() => {
  vi.stubEnv("MBS_DEMO", "1");
  Object.assign(seen, { user: "demo-reader-1", demoBooks: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("로그인하지 않았거나 남의 주소면 기록도 이름도 주지 않는다", async () => {
  const isbns = (await recordsOf()).library.slice(0, 2);
  for (const user of [null, "demo-reader-0", "ghost"]) {
    seen.user = user;
    for (const response of [await ask(MINE), await ask(MINE, { isbns })]) {
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(Object.keys((await response.json()) as object)).toEqual(["message"]);
    }
  }
});

test("본인에게는 제 기록만, 저장되지 않게 준다", async () => {
  const response = await ask(MINE);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const text = await response.text();
  expect(text).not.toMatch(/demo-reader|책 읽는 고양이|dem2/);
  const { library, years } = JSON.parse(text) as ExportRecords;
  expect(new Set(library).size).toBe(library.length);
  expect(years.map(({ year }) => year)).toEqual(years.map(({ year }) => year).toSorted((a, b) => b - a));
  expect(new Set(years.flatMap(({ books }) => books.map(({ isbn13 }) => isbn13)))).toEqual(new Set(library));
});

test("내 기록에 없는 책의 이름은 묻지 않고, 잘못된 요청은 받지 않는다", async () => {
  const [first] = (await recordsOf()).library;
  // 예시 데이터에는 있지만 이 사람의 기록에는 없는 책
  seen.user = "demo-me";
  const theirs = (await (await ask("dem2she2f2")).json()) as ExportRecords;
  seen.user = "demo-reader-1";
  const mine = new Set((await recordsOf()).library);
  const other = theirs.library.find((isbn13) => !mine.has(isbn13))!;
  const response = await ask(MINE, { isbns: [first, other] });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const answer = (await response.json()) as TitleAnswer;
  expect(Object.keys(answer.titles)).toEqual([first]);
  expect(answer).toMatchObject({ missing: [other], failed: [] });
  for (const bad of [{}, { isbns: [] }, { isbns: ["x"] }, { isbns: Array(201).fill(first) }])
    expect((await ask(MINE, bad)).status).toBe(404);
});

/** 예스24를 흉내 낸다. 화면의 요청은 실제 route 로 보낸다 */
function pretendYes24(answer: (isbn13: string) => Response | Promise<Response>) {
  seen.demoBooks = false;
  const calls: number[] = [];
  const answers: number[] = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/export/")) {
      const from = Date.now();
      const response = await ask(MINE, JSON.parse(init!.body as string), init!.signal);
      answers.push(Date.now() - from);
      init!.signal!.throwIfAborted(); // 진짜 fetch 는 멈추면 던진다
      return response;
    }
    calls.push(Date.now());
    return answer(new URL(url).searchParams.get("query")!);
  });
  return { calls, answers };
}
const found = (isbn13: string) =>
  Response.json({ success: true, data: { items: [{ itemId: 1, title: `책 ${isbn13}`, isbn13 }] } });

test("캐시에 없는 책도 예스24의 간격을 지키며 책마다 한 번만 묻고, 한 요청은 몇 초 안에 끝난다", async () => {
  const { library } = await recordsOf();
  vi.useFakeTimers();
  const { calls, answers } = pretendYes24(async (isbn13) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return found(isbn13);
  });
  const names = new Map<string, string>();
  const progress: number[] = [];
  const from = Date.now();
  const filling = fillNames(MINE, library, names, new AbortController().signal, () =>
    progress.push(names.size),
  );
  await vi.runAllTimersAsync();
  await filling;
  const took = Date.now() - from;
  expect([...names.keys()].toSorted()).toEqual(library.toSorted());
  expect(names.get(library[0]!)).toBe(`책 ${library[0]}`);
  expect(calls).toHaveLength(library.length);
  for (const [i, at] of calls.entries()) if (i) expect(at - calls[i - 1]!).toBeGreaterThanOrEqual(250);
  expect(Math.max(...answers)).toBeLessThan(5000);
  expect(progress).toEqual(progress.toSorted((a, b) => a - b));
  expect(took / library.length).toBeLessThan(400);
});

test("예스24가 답하지 않으면 몇 번 만에 그만 묻고, 없는 책은 건너뛰고 나머지를 받는다", async () => {
  const { library } = await recordsOf();
  vi.useFakeTimers();
  const run = async () => {
    const names = new Map<string, string>();
    const filling = fillNames(MINE, library, names, new AbortController().signal, () => {});
    await vi.runAllTimersAsync();
    await filling;
    return names.size;
  };
  const down = pretendYes24(() => new Response("{}", { status: 503 }));
  expect(await run()).toBe(0);
  expect(down.calls.length).toBeLessThan(12);
  const gone = library[1]!;
  pretendYes24((isbn13) =>
    isbn13 === gone ? Response.json({ success: false, errorCode: "GOODS_001" }) : found(isbn13),
  );
  expect(await run()).toBe(library.length - 1);
});

test("창을 닫으면 남은 책을 더 묻지 않는다", async () => {
  const { library } = await recordsOf();
  vi.useFakeTimers();
  const { calls } = pretendYes24(found);
  const closing = new AbortController();
  const filling = fillNames(MINE, library, new Map(), closing.signal, () => {}).catch(() => {});
  await vi.advanceTimersByTimeAsync(600);
  closing.abort();
  await vi.runAllTimersAsync();
  await filling;
  // 이미 줄을 선 여섯 권까지만 나간다
  expect(calls.length).toBeLessThanOrEqual(9);
  expect(calls.length).toBeLessThan(library.length);
});
