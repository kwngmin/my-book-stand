import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
import { inquiryCutoff } from "@/features/inquiry/limits";
import { PrismaClient } from "@/generated/prisma/client";
import { createPrismaRepository } from "@/lib/repository/prisma";
import type { Repository } from "@/lib/repository/types";

// 메모리에서 도는 실제 Postgres(PGlite)에 마이그레이션을 적용하고, 운영과 같은 Prisma 코드로 접속한다.
// Supabase 자체를 확인하는 시험은 아니다.
let db: PGlite;
let server: PGLiteSocketServer;
let pool: Pool;
let repository: Repository;

const isbn = (i: number) => `978${String(i).padStart(10, "0")}`;
const book = (i: number, year = 2026) => ({ isbn13: isbn(i), itemId: i + 1, year });
const join = async () => (await repository.ensureProfile(randomUUID())).id;

const addOne = async (profileId: string, { year, ...entry }: ReturnType<typeof book>) => {
  const added = await repository.addEntries(profileId, year, [entry]);
  return added.ok ? { ok: true as const, id: added.ids[0]! } : added;
};

const migration = (name: string) => readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8");

const OLD_ID = "00000000-0000-4000-8000-000000000001";
const OLD_RECORDS = `
  INSERT INTO "profiles" ("id", "public_id", "display_name") VALUES ('${OLD_ID}', 'o1dshe1f00', '옛 사용자');
  INSERT INTO "shelf_entries" ("id", "profile_id", "isbn13", "item_id", "year", "created_at")
  SELECT gen_random_uuid(), '${OLD_ID}', '978' || lpad(i::text, 10, '0'), i, 2020, now() - (i % 7) * interval '1 day'
  FROM generate_series(1, 40) AS i;
  INSERT INTO "shelf_entries" ("id", "profile_id", "isbn13", "item_id", "year")
  VALUES (gen_random_uuid(), '${OLD_ID}', '9780000000001', 1, 2018);
`;
// 읽은 날로도 줄을 세우던 이전 앱의 순서
const OLD_ORDER = `WHERE "year" = 2020 ORDER BY "finished_on" DESC NULLS FIRST, "created_at" DESC, "id" ASC`;
let oldOrder: { id: string }[];

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(migration("20261223000000_init"));
  // 새 스키마로 바꾸기 전의 앱이 남긴 기록
  await db.exec(OLD_RECORDS);
  oldOrder = (await db.query<{ id: string }>(`SELECT "id" FROM "shelf_entries" ${OLD_ORDER}`)).rows;
  await db.exec(migration("20261226000000_shelf_years_and_order"));
  await db.exec(migration("20261227000000_shelf_entry_memo"));
  before = await snapshot();
  server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  pool = new Pool({ connectionString: `postgres://postgres@${server.getServerConn()}/postgres`, max: 5 });
  repository = createPrismaRepository(new PrismaClient({ adapter: new PrismaPg(pool) }));
  // 탈퇴한 수를 세는 표를 아직 만들지 않은 DB
  const count = { kind: "reason", value: "unused" } as const;
  uncounted = await repository.addLeaveCount("2027-01", count).then(
    () => false,
    () => true,
  );
  // 문의 표를 아직 만들지 않은 DB 에서 새 앱이 먼저 뜬 때
  withoutInquiries = await useEverything();
  await db.exec(migration("20261228000000_inquiries"));
  await db.exec(migration("20261229000000_friends_and_notices"));
  // 읽은 날 열을 아직 없애지 않은 DB 에서 새 앱이 먼저 뜬 때
  withFinishedOn = await useEverything();
  oldOrderWithFinishedOn = (await repository.listEntries(OLD_ID, 2020)).map(({ id }) => ({ id }));
  const first = `WHERE "id" = '${oldOrder[0]!.id}'`;
  await db.exec(`UPDATE "shelf_entries" SET "finished_on" = '2020-03-01' ${first}`);
  dropRefused = await db.exec(migration("20261230000000_drop_finished_on")).then(
    () => "",
    (error: Error) => error.message,
  );
  const days = `SELECT "finished_on"::text AS "day" FROM "shelf_entries" WHERE "finished_on" IS NOT NULL`;
  afterRefusal = { days: (await db.query(days)).rows, checks: await finishedOnChecks() };
  await db.exec(`UPDATE "shelf_entries" SET "finished_on" = NULL ${first}`);
  await db.exec(migration("20261230000000_drop_finished_on"));
  // 이웃 표를 아직 없애지 않은 DB 에서 새 앱이 먼저 뜬 때. 옛 앱이 남긴 줄이 있어도 탈퇴할 수 있다
  withFriends = await useEverything();
  const [gone, saver, other] = [await join(), await join(), await join()];
  await db.exec(`INSERT INTO "friends" ("profile_id", "friend_id", "memo")
    VALUES ('${gone}', '${other}', '메모'), ('${saver}', '${gone}', NULL), ('${saver}', '${other}', NULL)`);
  await repository.deleteProfile(gone);
  friendsLeft = (await db.query(`SELECT "profile_id", "friend_id" FROM "friends"`)).rows;
  expectedFriends = [{ profile_id: saver, friend_id: other }];
  const kept = await snapshot();
  await db.exec(migration("20261231000000_drop_friends"));
  await db.exec(migration("20270101000000_leave_counts"));
  droppedFriendsOnly = JSON.stringify(await snapshot()) === JSON.stringify(kept);
});

const finishedOnChecks = async () =>
  (await db.query("SELECT 1 FROM pg_constraint WHERE conname = 'shelf_entries_finished_on_check'")).rows
    .length;

const snapshot = async () => {
  const tables = ["profiles", "shelf_entries", "shelf_years"];
  const read = (table: string) => db.query<Record<string, unknown>>(`SELECT * FROM "${table}" ORDER BY 1, 2`);
  const rows = await Promise.all(tables.map(async (table) => (await read(table)).rows));
  // 없앤 열(모두 비어 있다)은 견주지 않는다
  for (const row of rows.flat()) delete row.finished_on;
  return rows;
};
let uncounted: boolean;
let before: unknown[][];
let withoutInquiries: Awaited<ReturnType<typeof useEverything>>;
let withFinishedOn: Awaited<ReturnType<typeof useEverything>>;
let oldOrderWithFinishedOn: { id: string }[];
let dropRefused: string;
let withFriends: Awaited<ReturnType<typeof useEverything>>;
let friendsLeft: unknown[];
let expectedFriends: unknown[];
let droppedFriendsOnly: boolean;
let afterRefusal: { days: unknown[]; checks: number };

/** 문의 말고 화면이 부르는 것을 모두 한 번씩 부른 뒤 흔적을 지운다 */
async function useEverything() {
  const me = await repository.ensureProfile(randomUUID());
  const added = await repository.addEntries(me.id, 2024, [book(1, 2024), book(2, 2024)]);
  if (!added.ok) throw new Error();
  const [first, second] = added.ids as [string, string];
  const done = [
    await repository.setDisplayName(me.id, "새 이름"),
    await repository.setRating(me.id, first, 5),
    await repository.setRating(me.id, second, 4),
    await repository.setMemo(me.id, first, "메모"),
    (await repository.reorderEntries(me.id, 2024, [second, first]))?.length === 2,
    (await repository.listEntries(me.id, 2024)).length === 2,
    (await repository.listLibrary(me.id)).length === 2,
    (await repository.listYears(me.id)).length === 1,
    (await repository.rankBooks(2024, 5)).length === 2,
    (await repository.listRankingYears()).includes(2024),
    await repository.removeEntry(me.id, first),
  ];
  const refused = await repository.addInquiry(inquiry(me.id), LIMITS).then(
    () => false,
    () => true,
  );
  await repository.deleteProfile(me.id);
  return { done, refused, gone: (await repository.findProfile(me.id)) === null };
}

const LIMITS = { windowMs: 3_600_000, total: 1000, perProfile: 5 };
const inquiry = (profileId: string, content = "문의합니다") => ({
  id: randomUUID(),
  content,
  email: null as string | null,
  profileId,
});
/** 로그인하지 않고도 보낼 수 있던 때의 문의 */
const oldInquiry = (content: string, createdAt = new Date()) =>
  db.query(`INSERT INTO "inquiries" ("id", "content", "created_at") VALUES (gen_random_uuid(), $1, $2)`, [
    content,
    createdAt,
  ]);

afterAll(async () => {
  await pool.end();
  await server.stop();
  await db.close();
});

test("다시 로그인해도 책장 주소가 바뀌지 않는다", async () => {
  const id = randomUUID();
  const [a, b] = await Promise.all([repository.ensureProfile(id), repository.ensureProfile(id)]);
  expect(a).toEqual(b);
  expect(await repository.findProfile(id)).toEqual(a);
});

test("새 가입자는 닉네임 없이 시작하고, 다시 로그인해도 닉네임을 채우거나 바꾸지 않는다", async () => {
  const id = randomUUID();
  const first = await repository.ensureProfile(id);
  expect(first.displayName).toBe(first.publicId);
  expect(first.createdAt).toBeInstanceOf(Date);
  expect(await repository.ensureProfile(id)).toEqual(first);
  expect(await repository.setDisplayName(id, "책벌레")).toBe(true);
  expect(await repository.ensureProfile(id)).toEqual({ ...first, displayName: "책벌레" });
  expect(await repository.setDisplayName(randomUUID(), "없는 사람")).toBe(false);
});

test("내 서재에는 같은 책이 한 번만, 가장 최근 연도의 기록으로 나온다", async () => {
  const [me, other] = [await join(), await join()];
  const add = async (i: number, year: number) => {
    const added = await addOne(me, book(i, year));
    if (!added.ok) throw new Error();
    return added.id;
  };
  const latest = await add(1, 2026);
  const two = await add(2, 2025);
  const older = await add(1, 2023);
  await addOne(other, book(9));
  // 별점도 그 기록의 것이다
  await repository.setRating(me, older, 1);
  await repository.setRating(me, two, 4);
  expect(await repository.listLibrary(me)).toEqual([
    {
      id: latest,
      isbn13: isbn(1),
      itemId: 2,
      year: 2026,
      years: [2026, 2023],
      rating: null,
      ratedYears: [2023],
    },
    { id: two, isbn13: isbn(2), itemId: 3, year: 2025, years: [2025], rating: 4, ratedYears: [2025] },
  ]);
});

test(`동시에 넣어도 한 연도에 ${MAX_BOOKS_PER_YEAR}권을 넘지 못한다`, async () => {
  const me = await join();
  for (let i = 0; i < MAX_BOOKS_PER_YEAR - 3; i++) await addOne(me, book(i));
  const results = await Promise.all(Array.from({ length: 8 }, (_, i) => addOne(me, book(500 + i))));
  expect(results.filter((r) => r.ok)).toHaveLength(3);
  expect(results.filter((r) => !r.ok && r.room === 0)).toHaveLength(5);
  expect(await repository.listEntries(me, 2026)).toHaveLength(MAX_BOOKS_PER_YEAR);
  expect(await addOne(me, book(1, 2025))).toMatchObject({ ok: true });
  expect(await repository.listYears(me)).toEqual([
    { year: 2026, count: MAX_BOOKS_PER_YEAR },
    { year: 2025, count: 1 },
  ]);
});

test("같은 해에는 한 번, 다른 해에는 다시 꽂을 수 있다", async () => {
  const me = await join();
  expect(await addOne(me, book(1))).toMatchObject({ ok: true });
  expect(await addOne(me, book(1))).toEqual({ ok: true, id: undefined });
  expect(await addOne(me, book(1, 2024))).toMatchObject({ ok: true });
});

test("한꺼번에 꽂으면 고른 순서대로 맨 앞에 오고, 이미 있는 책은 건너뛴다", async () => {
  const { me, ids } = await shelfWith(2);
  const before = await ids();
  await repository.reorderEntries(me, 2026, before.toReversed());
  const added = await repository.addEntries(me, 2026, [book(7), book(0), book(5), book(6)]);
  if (!added.ok) throw new Error();
  const entries = await repository.listEntries(me, 2026);
  expect(entries.slice(0, 3).map(({ id }) => id)).toEqual(added.ids);
  expect(entries.map(({ isbn13 }) => isbn13)).toEqual([7, 5, 6, 0, 1].map(isbn));
  // 곧바로 또 꽂아도 앞에 온다
  await repository.addEntries(me, 2026, [book(8), book(9)]);
  expect((await repository.listEntries(me, 2026)).slice(0, 3).map(({ isbn13 }) => isbn13)).toEqual(
    [8, 9, 7].map(isbn),
  );
});

test("자리가 모자라면 한 권도 꽂지 않고, 몇 권까지 되는지 알린다. 겹치는 책은 세지 않는다", async () => {
  const me = await join();
  const many = (from: number, count: number) => Array.from({ length: count }, (_, i) => book(from + i));
  await repository.addEntries(me, 2026, many(0, MAX_BOOKS_PER_YEAR - 3));
  expect(await repository.addEntries(me, 2026, many(200, 4))).toEqual({ ok: false, room: 3 });
  expect(await repository.listEntries(me, 2026)).toHaveLength(MAX_BOOKS_PER_YEAR - 3);
  // 동시에 와도 한쪽만 들어간다
  const both = await Promise.all([
    repository.addEntries(me, 2026, [book(0), ...many(200, 2)]),
    repository.addEntries(me, 2026, [book(1), ...many(300, 2)]),
  ]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(both.filter((r) => !r.ok)).toEqual([{ ok: false, room: 1 }]);
  expect(await repository.listEntries(me, 2026)).toHaveLength(MAX_BOOKS_PER_YEAR - 1);
});

test("남의 기록은 고치거나 지울 수 없다", async () => {
  const [me, other] = [await join(), await join()];
  const added = await addOne(me, book(1));
  if (!added.ok) throw new Error();
  expect(await repository.setRating(other, added.id, 1)).toBe(false);
  expect(await repository.removeEntry(other, added.id)).toBe(false);
  expect(await repository.setRating(me, added.id, 4)).toBe(true);
  expect(await repository.listEntries(me, 2026)).toMatchObject([{ rating: 4 }]);
  expect(await repository.removeEntry(me, added.id)).toBe(true);
});

test("메모는 본인만 쓰고 지우며, 책을 빼면 함께 사라진다. 1000자까지고 이모지도 한 글자로 센다", async () => {
  const [me, other] = [await join(), await join()];
  const added = await addOne(me, book(1));
  if (!added.ok) throw new Error();
  const memo = "📚".repeat(999) + "\n";
  expect(await repository.setMemo(other, added.id, "남의 메모")).toBe(false);
  expect(await repository.setMemo(me, added.id, memo)).toBe(true);
  expect(await repository.listEntries(me, 2026)).toMatchObject([{ memo }]);
  await expect(repository.setMemo(me, added.id, "가".repeat(1001))).rejects.toThrow();
  expect(await repository.setMemo(me, added.id, null)).toBe(true);
  expect(await repository.listEntries(me, 2026)).toMatchObject([{ memo: null }]);
  await repository.setMemo(me, added.id, "다시");
  // 내 서재에는 담지 않는다
  expect(Object.keys((await repository.listLibrary(me))[0]!)).not.toContain("memo");
  await repository.removeEntry(me, added.id);
  await addOne(me, book(1));
  expect(await repository.listEntries(me, 2026)).toMatchObject([{ memo: null }]);
});

test("읽은 날 열이 있는 DB 에서도 없앤 DB 에서도 똑같이 되고, 순서를 정하지 않은 책은 나중에 꽂은 것부터다", async () => {
  expect(withFinishedOn.done).not.toContain(false);
  expect(withFinishedOn).toMatchObject({ refused: false, gone: true });
  expect(await useEverything()).toEqual(withFinishedOn);
  expect(oldOrderWithFinishedOn).toEqual(oldOrder);
});

test("날짜가 적힌 줄이 하나라도 있으면 읽은 날 열을 없애지 않고, 비어 있으면 열과 제약만 없앤다", async () => {
  expect(dropRefused).toContain("shelf_entries.finished_on");
  // 막혔을 때는 날짜도 제약도 그대로다
  expect(afterRefusal).toEqual({ days: [{ day: "2020-03-01" }], checks: 1 });
  const { rows } = await db.query(
    "SELECT 1 FROM information_schema.columns WHERE table_name = 'shelf_entries' AND column_name = 'finished_on'",
  );
  expect(rows).toHaveLength(0);
  expect(await finishedOnChecks()).toBe(0);
});

test("문의 표가 없어도 다른 것은 그대로 되고, 표를 더하고 읽은 날 열을 없애도 옛 기록은 한 글자도 바뀌지 않는다", async () => {
  expect(withoutInquiries.done).not.toContain(false);
  expect(withoutInquiries).toMatchObject({ refused: true, gone: true });
  const after = await snapshot();
  const mine = (rows: unknown[]) => rows.filter((row) => JSON.stringify(row).includes(OLD_ID));
  // 다른 시험이 더한 기록은 빼고, 옛 앱이 새 표를 모른 채 넣는 시험보다 먼저 견준다
  expect(after.map((rows) => mine(rows).length)).toEqual(before.map((rows) => rows.length));
  expect(after.map(mine)).toEqual(before);
});

test("같은 문의를 다시 보내도 한 번만, 탈퇴하면 그 사람 것만 지워진다", async () => {
  const [me, other] = [await join(), await join()];
  const stored = async () =>
    (await db.query<{ content: string }>(`SELECT * FROM "inquiries" ORDER BY "content"`)).rows;
  const mine = { ...inquiry(me, "가".repeat(999) + "📚"), email: "reader@example.com" };
  const results = await Promise.all([1, 2, 3].map(() => repository.addInquiry(mine, LIMITS)));
  expect(results).toEqual([true, true, true]);
  await repository.addInquiry(inquiry(other, "나"), LIMITS);
  await oldInquiry("다");
  expect(await stored()).toMatchObject([
    { id: mine.id, content: mine.content, email: mine.email, profile_id: me },
    { content: "나", email: null, profile_id: other },
    { content: "다", email: null, profile_id: null },
  ]);
  await expect(repository.addInquiry(inquiry(me, "가".repeat(1001)), LIMITS)).rejects.toThrow();
  await expect(repository.addInquiry(inquiry(me, ""), LIMITS)).rejects.toThrow();
  await repository.deleteProfile(me);
  expect((await stored()).map(({ content }) => content)).toEqual(["나", "다"]);
  await db.exec(`DELETE FROM "inquiries"`);
});

test("오래된 문의를 지울 때 로그인 여부와 상관없이 1년이 지난 것만 지워진다", async () => {
  const me = await join();
  const now = Date.now();
  const cutoff = inquiryCutoff(new Date(now));
  const at = async (profileId: string, content: string, createdAt: Date) => {
    const sent = inquiry(profileId, content);
    await repository.addInquiry(sent, LIMITS);
    await db.query(`UPDATE "inquiries" SET "created_at" = $1 WHERE "id" = $2`, [createdAt, sent.id]);
  };
  await oldInquiry("1년 넘음", new Date(cutoff.getTime() - 1));
  await oldInquiry("꼭 1년", cutoff);
  await oldInquiry("방금", new Date(now));
  await at(me, "로그인, 1년 넘음", new Date(cutoff.getTime() - 1));
  await at(me, "로그인, 꼭 1년", cutoff);
  const left = async () =>
    (await db.query<{ content: string }>(`SELECT "content" FROM "inquiries"`)).rows
      .map(({ content }) => content)
      .sort();
  for (let i = 0; i < 2; i++) {
    await repository.deleteOldInquiries(cutoff);
    expect(await left()).toEqual(["꼭 1년", "로그인, 꼭 1년", "방금"]);
  }
  await db.exec(`DELETE FROM "inquiries"`);
});

test("문의는 한꺼번에 와도 한 시간의 상한을 넘지 않고, 시간이 지나면 다시 받는다", async () => {
  const [me, ...others] = [await join(), await join(), await join()] as const;
  const limits = { ...LIMITS, total: 8, perProfile: 5 };
  const send = (profileId: string) => repository.addInquiry(inquiry(profileId), limits);
  const mine = await Promise.all(Array.from({ length: 7 }, () => send(me)));
  expect(mine.filter(Boolean)).toHaveLength(5);
  const all = await Promise.all([0, 1, 0, 1, 0].map((i) => send(others[i]!)));
  expect(all.filter(Boolean)).toHaveLength(3);
  await db.exec(`UPDATE "inquiries" SET "created_at" = now() - interval '61 minutes'`);
  expect(await send(me)).toBe(true);
  await db.exec(`DELETE FROM "inquiries"`);
});

test("새 스키마로 옮겨도 옛 기록의 순서와 연도가 그대로다", async () => {
  expect((await repository.listEntries(OLD_ID, 2020)).map(({ id }) => ({ id }))).toEqual(oldOrder);
  expect((await repository.listYears(OLD_ID)).map(({ year }) => year)).toEqual([2020, 2018]);
  expect((await repository.listEntries(OLD_ID, 2020)).every(({ memo }) => memo === null)).toBe(true);
  // 이전 버전의 앱은 새 열을 모른 채 넣는다
  await db.exec(`INSERT INTO "shelf_entries" ("id", "profile_id", "isbn13", "item_id", "year")
    VALUES (gen_random_uuid(), '${OLD_ID}', '9780000000099', 99, 2017)`);
  expect((await repository.listYears(OLD_ID)).map(({ year }) => year)).toEqual([2020, 2018, 2017]);
});

const shelfWith = async (count: number, year = 2026) => {
  const me = await join();
  for (let i = 0; i < count; i++) await addOne(me, book(i, year));
  const ids = async () => (await repository.listEntries(me, year)).map((entry) => entry.id);
  return { me, ids };
};

test("바꾼 순서가 남고, 나중에 꽂은 책은 맨 앞에 온다", async () => {
  const { me, ids } = await shelfWith(4);
  const [a, b, c, d] = await ids();
  expect(await repository.reorderEntries(me, 2026, [c!, a!, d!, b!])).toEqual([c, a, d, b]);
  expect(await ids()).toEqual([c, a, d, b]);
  const added = await addOne(me, book(9));
  if (!added.ok) throw new Error();
  expect(await ids()).toEqual([added.id, c, a, d, b]);
});

test("순서를 바꾸는 사이 책이 들어오거나 빠져도 기록이 사라지거나 겹치지 않는다", async () => {
  const { me, ids } = await shelfWith(5);
  const seen = await ids();
  const added = await addOne(me, book(9));
  if (!added.ok) throw new Error();
  await repository.removeEntry(me, seen[1]!);
  const order = await repository.reorderEntries(me, 2026, seen.toReversed());
  const expected = [added.id, seen[4], seen[3], seen[2], seen[0]];
  expect(order).toEqual(expected);
  expect(await ids()).toEqual(expected);
  // 한꺼번에 와도 마지막 상태는 온전한 순서 하나다
  await Promise.all([
    repository.reorderEntries(me, 2026, expected as string[]),
    repository.reorderEntries(me, 2026, expected.toReversed() as string[]),
    addOne(me, book(10)),
  ]);
  const last = await ids();
  expect(last).toHaveLength(6);
  expect(new Set(last).size).toBe(6);
});

test("남의 책이나 다른 연도의 책은 옮기지 못한다", async () => {
  const mine = await shelfWith(3);
  const other = await shelfWith(3);
  const [before, theirs] = [await mine.ids(), await other.ids()];
  expect(await repository.reorderEntries(mine.me, 2026, theirs.toReversed())).toBeNull();
  expect(await repository.reorderEntries(mine.me, 2025, before)).toBeNull();
  const mixed = [theirs[2]!, before[2]!, before[0]!, before[1]!];
  expect(await repository.reorderEntries(mine.me, 2026, mixed)).toEqual([before[2], before[0], before[1]]);
  expect(await other.ids()).toEqual(theirs);
});

test("전에 추가해 둔 빈 연도도, 마지막 책을 뺀 연도도 남는다", async () => {
  const me = await join();
  await db.exec(`INSERT INTO "shelf_years" ("profile_id", "year") VALUES ('${me}', 2011)`);
  const added = await addOne(me, book(1, 2013));
  if (!added.ok) throw new Error();
  await repository.removeEntry(me, added.id);
  expect(await repository.listYears(me)).toEqual([
    { year: 2013, count: 0 },
    { year: 2011, count: 0 },
  ]);
  await repository.deleteProfile(me);
  expect(await repository.listYears(me)).toEqual([]);
});

test("순위: 별점을 준 사람 수, 같으면 평균 별점. 별점이 없는 책은 읽을 책이라 세지 않는다", async () => {
  const readers = await Promise.all([join(), join(), join()]);
  const add = async (reader: string, i: number, rating: number | null) => {
    const added = await addOne(reader, book(i, 1999));
    if (added.ok && rating) await repository.setRating(reader, added.id, rating);
  };
  for (const reader of readers) await add(reader, 10, 2);
  for (const reader of readers.slice(0, 2)) await add(reader, 11, 3);
  for (const reader of readers.slice(1)) await add(reader, 12, 5);
  await add(readers[0]!, 13, 1);
  // 꽂은 사람은 많아도 별점을 준 사람만 센다
  for (const reader of readers.slice(1)) await add(reader, 13, null);
  for (const reader of readers) await add(reader, 14, null);
  expect(await repository.rankBooks(1999, 3)).toEqual([
    { isbn13: isbn(10), itemId: 11, readers: 3, averageRating: 2 },
    { isbn13: isbn(12), itemId: 13, readers: 2, averageRating: 5 },
    { isbn13: isbn(11), itemId: 12, readers: 2, averageRating: 3 },
  ]);
  const all = await repository.rankBooks(1999, 10);
  expect(all).toHaveLength(4);
  expect(all[3]).toEqual({ isbn13: isbn(13), itemId: 14, readers: 1, averageRating: 1 });
  expect(await repository.listRankingYears()).toContain(1999);

  // 별점을 주면 들어오고, 지우면 빠진다. 별점이 하나도 없는 해는 순위에 없다
  const me = readers[0]!;
  const added = await addOne(me, book(15, 1998));
  if (!added.ok) throw new Error();
  expect(await repository.rankBooks(1998, 10)).toEqual([]);
  expect(await repository.listRankingYears()).not.toContain(1998);
  await repository.setRating(me, added.id, 4);
  expect(await repository.rankBooks(1998, 10)).toEqual([
    { isbn13: isbn(15), itemId: 16, readers: 1, averageRating: 4 },
  ]);
  expect(await repository.listRankingYears()).toContain(1998);
  await repository.setRating(me, added.id, null);
  expect(await repository.rankBooks(1998, 10)).toEqual([]);
  expect(await repository.listRankingYears()).not.toContain(1998);
});

test("탈퇴하면 기록이 함께 지워진다", async () => {
  const me = await join();
  await addOne(me, book(1));
  await repository.deleteProfile(me);
  expect(await repository.findProfile(me)).toBeNull();
  expect(await repository.listEntries(me, 2026)).toEqual([]);
});

test("이웃 표가 있는 DB 에서도 없앤 DB 에서도 탈퇴까지 똑같이 되고, 표를 없애도 다른 기록은 그대로다", async () => {
  expect(withFriends.done).not.toContain(false);
  expect(withFriends).toMatchObject({ refused: false, gone: true });
  expect(friendsLeft).toEqual(expectedFriends);
  expect(droppedFriendsOnly).toBe(true);
  expect((await db.query("SELECT 1 FROM pg_class WHERE relname LIKE 'friends%'")).rows).toHaveLength(0);
  expect(await useEverything()).toEqual(withFriends);
});

test("공지는 제목 · 본문만 적어도 만들어지고, 공개한 글만 최근 것부터 나온다", async () => {
  expect(await repository.listNotices()).toEqual([]);
  await db.exec(`INSERT INTO "notices" ("title", "body") VALUES ('쓰다 만 글', '아직')`);
  await db.exec(`INSERT INTO "notices" ("title", "body", "published", "created_at")
    VALUES ('옛 글', '가', true, now() - interval '1 day')`);
  await db.exec(`INSERT INTO "notices" ("title", "body", "published") VALUES ('새 글', '나', true)`);
  const listed = await repository.listNotices();
  expect(listed.map(({ title }) => title)).toEqual(["새 글", "옛 글"]);
  expect(await repository.findNotice(listed[0]!.id)).toMatchObject({ title: "새 글", body: "나" });
  const { rows } = await db.query<{ id: string }>(`SELECT "id" FROM "notices" WHERE NOT "published"`);
  expect(rows).toHaveLength(1);
  expect(await repository.findNotice(rows[0]!.id)).toBeNull();
});

test("탈퇴한 수는 이유와 로그인 방식을 따로, 달마다 개수만 더한다. 표가 없으면 세지 못할 뿐이다", async () => {
  expect(uncounted).toBe(true);
  const add = repository.addLeaveCount;
  await Promise.all([1, 2, 3].map(() => add("2027-01", { kind: "reason", value: "unused" })));
  await add("2027-01", { kind: "provider", value: "kakao" });
  await add("2027-02", { kind: "reason", value: "unused" });
  // 줄에 있는 것은 이 네 칸이 전부다
  expect((await db.query(`SELECT * FROM "leave_counts" ORDER BY 1, 2, 3`)).rows).toEqual([
    { month: "2027-01", kind: "provider", value: "kakao", count: 1 },
    { month: "2027-01", kind: "reason", value: "unused", count: 3 },
    { month: "2027-02", kind: "reason", value: "unused", count: 1 },
  ]);
  await expect(add("2027-13", { kind: "reason", value: "unused" })).rejects.toThrow();
  await db.exec(`DELETE FROM "leave_counts"`);
});

test("모든 테이블에 RLS 가 켜져 있고 정책은 없다", async () => {
  const { rows } = await db.query(
    "SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('profiles','shelf_entries','shelf_years','inquiries','notices','leave_counts')",
  );
  expect(rows).toHaveLength(6);
  expect(rows.every((r) => (r as { relrowsecurity: boolean }).relrowsecurity)).toBe(true);
  expect((await db.query("SELECT 1 FROM pg_policies")).rows).toHaveLength(0);
});

// 모든 기록을 지우므로 맨 끝에 둔다
test("순위의 연도: 겹치지 않게 최근부터, 기록이 없으면 비어 있다. 거르는 일은 DB 가 한다", async () => {
  await db.exec(`DELETE FROM "shelf_entries"`);
  expect(await repository.listRankingYears()).toEqual([]);
  const [me, other] = [await join(), await join()];
  await repository.addEntries(me, 2024, [book(1, 2024), book(2, 2024)]);
  await repository.addEntries(me, 2026, [book(1), book(3)]);
  await repository.addEntries(other, 2025, [book(1, 2025)]);
  await repository.addEntries(other, 2024, [book(1, 2024)]);
  for (const id of [me, other])
    for (const year of [2024, 2025, 2026])
      for (const entry of await repository.listEntries(id, year)) await repository.setRating(id, entry.id, 3);
  const query = vi.spyOn(pool, "query");
  expect(await repository.listRankingYears()).toEqual([2026, 2025, 2024]);
  expect(JSON.stringify(query.mock.calls)).toMatch(/GROUP BY/);
  query.mockRestore();
});
