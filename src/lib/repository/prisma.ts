import "server-only";
import { MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { createPublicId } from "@/lib/public-id";
import { sortByIds, uniqueBooks } from "./library";
import type { Profile, RankedBook, Repository } from "./types";

const profileSelect = { id: true, publicId: true, displayName: true, createdAt: true } as const;

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

type Tx = Prisma.TransactionClient;

/** 같은 사람의 추가 · 순서 바꾸기를 한 줄로 세운다 */
const lockProfile = (tx: Tx, profileId: string) =>
  tx.$queryRaw`SELECT 1 FROM "profiles" WHERE "id" = ${profileId}::uuid FOR UPDATE`;

const keepYear = (tx: Tx, profileId: string, year: number) =>
  tx.shelfYear.createMany({ data: { profileId, year }, skipDuplicates: true });

const shelfOrder = [
  { position: { sort: "asc", nulls: "first" } },
  { finishedOn: { sort: "desc", nulls: "first" } },
  { createdAt: "desc" },
  { id: "asc" },
] satisfies Prisma.ShelfEntryOrderByWithRelationInput[];

export function createPrismaRepository(prisma: PrismaClient): Repository {
  const findProfile = (id: string): Promise<Profile | null> =>
    prisma.profile.findUnique({ where: { id }, select: profileSelect });

  return {
    findProfile,
    findProfileByPublicId: (publicId) =>
      prisma.profile.findUnique({ where: { publicId }, select: profileSelect }),

    async ensureProfile(id, nickname) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await findProfile(id);
        if (existing) return existing;
        try {
          const publicId = createPublicId();
          return await prisma.profile.create({
            data: { id, publicId, displayName: nickname ?? publicId },
            select: profileSelect,
          });
        } catch (error) {
          // 동시에 두 번 로그인했거나 무작위 ID 가 겹쳤다. 다시 읽거나 새 ID 로 만든다
          if (!isUniqueViolation(error)) throw error;
        }
      }
      throw new Error("프로필을 만들지 못했습니다");
    },

    async setDisplayName(id, displayName) {
      const { count } = await prisma.profile.updateMany({ where: { id }, data: { displayName } });
      return count > 0;
    },

    async deleteProfile(id) {
      await prisma.profile.deleteMany({ where: { id } });
    },

    async listYears(profileId) {
      const where = { profileId };
      const [added, filled] = await Promise.all([
        prisma.shelfYear.findMany({ where, select: { year: true } }),
        prisma.shelfEntry.findMany({ where, distinct: ["year"], select: { year: true } }),
      ]);
      const withBooks = new Set(filled.map((row) => row.year));
      return [...new Set([...withBooks, ...added.map((row) => row.year)])]
        .sort((a, b) => b - a)
        .map((year) => ({ year, hasBooks: withBooks.has(year) }));
    },

    async addYear(profileId, year) {
      await keepYear(prisma, profileId, year);
    },

    async listEntries(profileId, year) {
      const rows = await prisma.shelfEntry.findMany({
        where: { profileId, year },
        orderBy: shelfOrder,
        take: MAX_BOOKS_PER_YEAR,
        select: { id: true, isbn13: true, itemId: true, year: true, finishedOn: true, rating: true },
      });
      return rows.map((row) => ({ ...row, finishedOn: row.finishedOn?.toISOString().slice(0, 10) ?? null }));
    },

    async listLibrary(profileId) {
      const rows = await prisma.shelfEntry.findMany({
        where: { profileId },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: { id: true, isbn13: true, itemId: true, year: true },
      });
      return uniqueBooks(rows);
    },

    async addEntry(profileId, entry) {
      try {
        return await prisma.$transaction(async (tx) => {
          // 동시에 여러 권을 넣어도 최대 권수를 넘지 못한다
          await lockProfile(tx, profileId);
          const count = await tx.shelfEntry.count({ where: { profileId, year: entry.year } });
          if (count >= MAX_BOOKS_PER_YEAR) return { ok: false, reason: "full" } as const;
          const { id } = await tx.shelfEntry.create({
            data: { ...entry, profileId, finishedOn: entry.finishedOn ? new Date(entry.finishedOn) : null },
            select: { id: true },
          });
          await keepYear(tx, profileId, entry.year);
          return { ok: true, id } as const;
        });
      } catch (error) {
        if (isUniqueViolation(error)) return { ok: false, reason: "duplicate" };
        throw error;
      }
    },

    async setRating(profileId, entryId, rating) {
      const { count } = await prisma.shelfEntry.updateMany({
        where: { id: entryId, profileId },
        data: { rating },
      });
      return count > 0;
    },

    async removeEntry(profileId, entryId) {
      return prisma.$transaction(async (tx) => {
        const where = { id: entryId, profileId };
        const entry = await tx.shelfEntry.findFirst({ where, select: { year: true } });
        if (!entry) return false;
        await keepYear(tx, profileId, entry.year);
        return (await tx.shelfEntry.deleteMany({ where })).count > 0;
      });
    },

    async reorderEntries(profileId, year, ids) {
      return prisma.$transaction(async (tx) => {
        await lockProfile(tx, profileId);
        const rows = await tx.shelfEntry.findMany({
          where: { profileId, year },
          orderBy: shelfOrder,
          select: { id: true },
        });
        const asked = new Set(ids);
        if (!rows.some((row) => asked.has(row.id))) return null;
        const order = sortByIds(rows, ids).map((row) => row.id);
        await tx.$executeRaw`
          UPDATE "shelf_entries" AS e
          SET "position" = v."position"
          FROM unnest(${order}::uuid[]) WITH ORDINALITY AS v("id", "position")
          WHERE e."id" = v."id" AND e."profile_id" = ${profileId}::uuid AND e."year" = ${year}
        `;
        return order;
      });
    },

    async listRankingYears() {
      const rows = await prisma.shelfEntry.findMany({
        distinct: ["year"],
        orderBy: { year: "desc" },
        select: { year: true },
      });
      return rows.map((row) => row.year);
    },

    // (사용자, 연도, ISBN) 이 유일하므로 줄 수가 곧 사람 수다
    rankBooks: (year, limit) => prisma.$queryRaw<RankedBook[]>`
      SELECT "isbn13",
             MAX("item_id")::int AS "itemId",
             COUNT(*)::int AS "readers",
             AVG("rating")::float8 AS "averageRating"
      FROM "shelf_entries"
      WHERE "year" = ${year}
      GROUP BY "isbn13"
      ORDER BY COUNT(*) DESC, AVG("rating") DESC NULLS LAST, "isbn13" ASC
      LIMIT ${limit}
    `,
  };
}
