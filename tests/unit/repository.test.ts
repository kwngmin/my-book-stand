import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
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
const book = (i: number, year = 2026) => ({ isbn13: isbn(i), itemId: i + 1, year, finishedOn: null });
const join = async () => (await repository.ensureProfile(randomUUID(), "독자")).id;

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(readFileSync("prisma/migrations/20261223000000_init/migration.sql", "utf8"));
  server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  pool = new Pool({ connectionString: `postgres://postgres@${server.getServerConn()}/postgres`, max: 5 });
  repository = createPrismaRepository(new PrismaClient({ adapter: new PrismaPg(pool) }));
});

afterAll(async () => {
  await pool.end();
  await server.stop();
  await db.close();
});

test("다시 로그인해도 책장 주소가 바뀌지 않는다", async () => {
  const id = randomUUID();
  const [a, b] = await Promise.all([repository.ensureProfile(id, "가"), repository.ensureProfile(id, "나")]);
  expect(a).toEqual(b);
  expect(await repository.findProfileByPublicId(a.publicId)).toEqual(a);
});

test("닉네임을 못 받으면 책장 ID 를 쓰고, 바꾼 닉네임은 다시 로그인해도 남는다", async () => {
  const id = randomUUID();
  const first = await repository.ensureProfile(id, null);
  expect(first.displayName).toBe(first.publicId);
  expect(first.createdAt).toBeInstanceOf(Date);
  expect(await repository.setDisplayName(id, "책벌레")).toBe(true);
  expect(await repository.ensureProfile(id, "카카오 이름")).toMatchObject({ displayName: "책벌레" });
  expect(await repository.setDisplayName(randomUUID(), "없는 사람")).toBe(false);
});

test("라이브러리에는 같은 책이 한 번만, 가장 최근 연도의 기록으로 나온다", async () => {
  const [me, other] = [await join(), await join()];
  const add = async (i: number, year: number) => {
    const added = await repository.addEntry(me, book(i, year));
    if (!added.ok) throw new Error();
    return added.id;
  };
  const latest = await add(1, 2026);
  const two = await add(2, 2025);
  await add(1, 2023);
  await repository.addEntry(other, book(9));
  expect(await repository.listLibrary(me)).toEqual([
    { id: latest, isbn13: isbn(1), itemId: 2, year: 2026 },
    { id: two, isbn13: isbn(2), itemId: 3, year: 2025 },
  ]);
});

test(`동시에 넣어도 한 연도에 ${MAX_BOOKS_PER_YEAR}권을 넘지 못한다`, async () => {
  const me = await join();
  for (let i = 0; i < MAX_BOOKS_PER_YEAR - 3; i++) await repository.addEntry(me, book(i));
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) => repository.addEntry(me, book(500 + i))),
  );
  expect(results.filter((r) => r.ok)).toHaveLength(3);
  expect(results.filter((r) => !r.ok && r.reason === "full")).toHaveLength(5);
  expect(await repository.listEntries(me, 2026)).toHaveLength(MAX_BOOKS_PER_YEAR);
  expect(await repository.addEntry(me, book(1, 2025))).toMatchObject({ ok: true });
  expect(await repository.listYears(me)).toEqual([2026, 2025]);
});

test("같은 해에는 한 번, 다른 해에는 다시 꽂을 수 있다", async () => {
  const me = await join();
  expect(await repository.addEntry(me, book(1))).toMatchObject({ ok: true });
  expect(await repository.addEntry(me, book(1))).toEqual({ ok: false, reason: "duplicate" });
  expect(await repository.addEntry(me, book(1, 2024))).toMatchObject({ ok: true });
});

test("남의 기록은 고치거나 지울 수 없다", async () => {
  const [me, other] = [await join(), await join()];
  const added = await repository.addEntry(me, book(1));
  if (!added.ok) throw new Error();
  expect(await repository.setRating(other, added.id, 1)).toBe(false);
  expect(await repository.removeEntry(other, added.id)).toBe(false);
  expect(await repository.setRating(me, added.id, 4)).toBe(true);
  expect(await repository.listEntries(me, 2026)).toMatchObject([{ rating: 4 }]);
  expect(await repository.removeEntry(me, added.id)).toBe(true);
});

test("최근에 읽은 책이 앞에 오고, 날짜 없는 책은 나중에 꽂은 것부터 그 앞에 이어진다", async () => {
  const me = await join();
  await repository.addEntry(me, { ...book(1), finishedOn: "2026-03-01" });
  await repository.addEntry(me, { ...book(2), finishedOn: "2026-09-10" });
  await repository.addEntry(me, book(3));
  await repository.addEntry(me, book(4));
  const entries = await repository.listEntries(me, 2026);
  expect(entries.map((e) => [e.itemId, e.finishedOn])).toEqual([
    [5, null],
    [4, null],
    [3, "2026-09-10"],
    [2, "2026-03-01"],
  ]);
});

test("순위: 사람 수, 같으면 평균 평점", async () => {
  const readers = await Promise.all([join(), join(), join()]);
  const add = async (reader: string, i: number, rating: number | null) => {
    const added = await repository.addEntry(reader, book(i, 1999));
    if (added.ok && rating) await repository.setRating(reader, added.id, rating);
  };
  for (const reader of readers) await add(reader, 10, 2);
  for (const reader of readers.slice(0, 2)) await add(reader, 11, 3);
  for (const reader of readers.slice(1)) await add(reader, 12, 5);
  await add(readers[0]!, 13, null);
  expect(await repository.rankBooks(1999, 3)).toEqual([
    { isbn13: isbn(10), itemId: 11, readers: 3, averageRating: 2 },
    { isbn13: isbn(12), itemId: 13, readers: 2, averageRating: 5 },
    { isbn13: isbn(11), itemId: 12, readers: 2, averageRating: 3 },
  ]);
  expect(await repository.rankBooks(1999, 10)).toHaveLength(4);
  expect(await repository.listRankingYears()).toContain(1999);
});

test("탈퇴하면 기록이 함께 지워진다", async () => {
  const me = await join();
  await repository.addEntry(me, book(1));
  await repository.deleteProfile(me);
  expect(await repository.findProfile(me)).toBeNull();
  expect(await repository.listEntries(me, 2026)).toEqual([]);
});

test("모든 테이블에 RLS 가 켜져 있고 정책은 없다", async () => {
  const { rows } = await db.query(
    "SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('profiles','shelf_entries')",
  );
  expect(rows).toHaveLength(2);
  expect(rows.every((r) => (r as { relrowsecurity: boolean }).relrowsecurity)).toBe(true);
  expect((await db.query("SELECT 1 FROM pg_policies")).rows).toHaveLength(0);
});
