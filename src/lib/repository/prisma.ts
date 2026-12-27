import "server-only";
import { randomUUID } from "node:crypto";
import { MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
import { FRIENDS_MAX } from "@/features/friends/limits";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { createPublicId } from "@/lib/public-id";
import { planAdding, sortByIds, uniqueBooks } from "./library";
import type { Profile, RankedBook, Repository } from "./types";

const profileSelect = { id: true, publicId: true, displayName: true, createdAt: true } as const;

const hasCode = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
const isUniqueViolation = (error: unknown) => hasCode(error, "P2002");
const isMissingReference = (error: unknown) => hasCode(error, "P2003");

const friendSelect = { memo: true, friend: { select: { publicId: true, displayName: true } } } as const;
const noticeOrder = [{ createdAt: "desc" }, { id: "asc" }] satisfies Prisma.NoticeOrderByWithRelationInput[];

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

    async ensureProfile(id) {
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await findProfile(id);
        if (existing) return existing;
        try {
          const publicId = createPublicId();
          return await prisma.profile.create({
            data: { id, publicId, displayName: publicId },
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
        prisma.shelfEntry.groupBy({ by: ["year"], where, _count: true }),
      ]);
      const counts = new Map(filled.map((row) => [row.year, row._count]));
      return [...new Set([...counts.keys(), ...added.map((row) => row.year)])]
        .sort((a, b) => b - a)
        .map((year) => ({ year, count: counts.get(year) ?? 0 }));
    },

    async listEntries(profileId, year) {
      const rows = await prisma.shelfEntry.findMany({
        where: { profileId, year },
        orderBy: shelfOrder,
        take: MAX_BOOKS_PER_YEAR,
        select: {
          id: true,
          isbn13: true,
          itemId: true,
          year: true,
          finishedOn: true,
          rating: true,
          memo: true,
        },
      });
      return rows.map((row) => ({ ...row, finishedOn: row.finishedOn?.toISOString().slice(0, 10) ?? null }));
    },

    async listLibrary(profileId) {
      const rows = await prisma.shelfEntry.findMany({
        where: { profileId },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: { id: true, isbn13: true, itemId: true, year: true, rating: true },
      });
      return uniqueBooks(rows);
    },

    addEntries(profileId, year, entries) {
      return prisma.$transaction(async (tx) => {
        // 동시에 넣어도 최대 권수를 넘거나 같은 책이 두 번 들어가지 않는다
        await lockProfile(tx, profileId);
        const shelf = await tx.shelfEntry.findMany({
          where: { profileId, year },
          select: { isbn13: true, createdAt: true },
        });
        const { fresh, room } = planAdding(shelf, entries);
        if (fresh.length > room) return { ok: false, room } as const;
        // 나중에 꽂은 책이 앞에 오므로, 앞에 둘 책일수록 1ms 씩 늦은 때를 적는다. 모두 이미 있던 책보다는 늦다
        const newest = Math.max(0, ...shelf.map(({ createdAt }) => createdAt.getTime()));
        const latest = Math.max(Date.now(), newest + fresh.length);
        const data = fresh.map(({ isbn13, itemId, finishedOn }, i) => ({
          id: randomUUID(),
          profileId,
          year,
          isbn13,
          itemId,
          finishedOn: finishedOn ? new Date(finishedOn) : null,
          createdAt: new Date(latest - i),
        }));
        await tx.shelfEntry.createMany({ data });
        await keepYear(tx, profileId, year);
        return { ok: true, ids: data.map(({ id }) => id) } as const;
      });
    },

    async setRating(profileId, entryId, rating) {
      const { count } = await prisma.shelfEntry.updateMany({
        where: { id: entryId, profileId },
        data: { rating },
      });
      return count > 0;
    },

    async setMemo(profileId, entryId, memo) {
      const { count } = await prisma.shelfEntry.updateMany({
        where: { id: entryId, profileId },
        data: { memo },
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

    addInquiry({ id, ...inquiry }, { windowMs, total, perProfile }) {
      return prisma.$transaction(async (tx) => {
        // 한꺼번에 와도 상한을 넘지 않게 한 줄로 세운다
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('inquiries'))`;
        if (await tx.inquiry.findUnique({ where: { id }, select: { id: true } })) return true;
        const createdAt = { gt: new Date(Date.now() - windowMs) };
        const { profileId } = inquiry;
        if ((await tx.inquiry.count({ where: { createdAt } })) >= total) return false;
        if (profileId && (await tx.inquiry.count({ where: { createdAt, profileId } })) >= perProfile)
          return false;
        await tx.inquiry.create({ data: { id, ...inquiry }, select: { id: true } });
        return true;
      });
    },

    async deleteOldInquiries(before) {
      await prisma.inquiry.deleteMany({ where: { createdAt: { lt: before } } });
    },

    async listFriends(profileId) {
      const rows = await prisma.friend.findMany({
        where: { profileId },
        orderBy: [{ createdAt: "desc" }, { friendId: "asc" }],
        select: friendSelect,
      });
      return rows.map(({ memo, friend }) => ({ ...friend, memo }));
    },

    async findFriend(profileId, friendId) {
      const row = await prisma.friend.findUnique({
        where: { profileId_friendId: { profileId, friendId } },
        select: friendSelect,
      });
      return row && { ...row.friend, memo: row.memo };
    },

    async addFriend(profileId, publicId, memo = null) {
      const friend = await prisma.profile.findUnique({ where: { publicId }, select: { id: true } });
      if (!friend) return "missing";
      const friendId = friend.id;
      if (friendId === profileId) return "self";
      try {
        return await prisma.$transaction(async (tx) => {
          // 동시에 넣어도 상한을 넘지 않게 한 줄로 세운다. 두 사람이 서로를 동시에 추가해도 맞물려 멈추지 않게,
          // 외래 키가 상대 프로필에 거는 잠금(KEY SHARE)과 부딪치지 않는 것을 쓴다
          await tx.$queryRaw`SELECT 1 FROM "profiles" WHERE "id" = ${profileId}::uuid FOR NO KEY UPDATE`;
          const mine = { profileId_friendId: { profileId, friendId } };
          if (await tx.friend.findUnique({ where: mine, select: { friendId: true } })) return "already";
          if ((await tx.friend.count({ where: { profileId } })) >= FRIENDS_MAX) return "full";
          await tx.friend.create({ data: { profileId, friendId, memo }, select: { friendId: true } });
          return "added";
        });
      } catch (error) {
        // 그사이 상대가 탈퇴했다
        if (isMissingReference(error)) return "missing";
        throw error;
      }
    },

    async setFriendMemo(profileId, publicId, memo) {
      const { count } = await prisma.friend.updateMany({
        where: { profileId, friend: { publicId } },
        data: { memo },
      });
      return count > 0;
    },

    async removeFriend(profileId, publicId) {
      await prisma.friend.deleteMany({ where: { profileId, friend: { publicId } } });
    },

    listNotices: () =>
      prisma.notice.findMany({
        where: { published: true },
        orderBy: noticeOrder,
        select: { id: true, title: true, createdAt: true },
      }),

    findNotice: (id) =>
      prisma.notice.findFirst({
        where: { id, published: true },
        select: { id: true, title: true, body: true, createdAt: true },
      }),

    // Prisma 의 distinct 는 모든 줄을 가져와 앱에서 거르므로, DB 가 묶게 한다
    async listRankingYears() {
      const rows = await prisma.shelfEntry.groupBy({
        by: ["year"],
        where: { rating: { not: null } },
        orderBy: { year: "desc" },
      });
      return rows.map((row) => row.year);
    },

    // 별점이 없으면 읽을 책이라 세지 않는다. (사용자, 연도, ISBN) 이 유일하므로 줄 수가 곧 사람 수다
    rankBooks: (year, limit) => prisma.$queryRaw<RankedBook[]>`
      SELECT "isbn13",
             MAX("item_id")::int AS "itemId",
             COUNT(*)::int AS "readers",
             AVG("rating")::float8 AS "averageRating"
      FROM "shelf_entries"
      WHERE "year" = ${year} AND "rating" IS NOT NULL
      GROUP BY "isbn13"
      ORDER BY COUNT(*) DESC, AVG("rating") DESC, "isbn13" ASC
      LIMIT ${limit}
    `,
  };
}
