"use server";

import { z } from "zod";
import { getBookNow, searchBooks } from "@/features/books/book-info";
import type { BookSearchItem } from "@/features/books/types";
import { isIsbn13 } from "@/features/books/yes24-schema";
import { getT, issueMessage } from "@/i18n/server";
import { key, type Translate } from "@/i18n/translate";
import { NotSignedInError, requireOwner } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import { planAdding } from "@/lib/repository/library";
import type { Profile } from "@/lib/repository/types";
import { currentYear, MAX_BOOKS_PER_YEAR, MIN_YEAR } from "./limits";
import { loadShelfYear } from "./shelf-data";
import { createThrottle } from "./throttle";
import { tidyMemo, memoLength, MEMO_MAX } from "./memo";
import type { ActionResult, ShelfYear } from "./types";

/**
 * 책장을 바꾸는 모든 동작이 지나는 문. 본인인지 확인하고 입력을 검사한 뒤에만 handler 를 부른다.
 * 안쪽 오류의 내용은 화면으로 내보내지 않는다.
 */
async function asOwner<I, T extends object>(
  schema: z.ZodType<I>,
  input: unknown,
  handler: (owner: Profile, input: I) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const t = await getT();
  try {
    const owner = await requireOwner();
    const parsed = schema.safeParse(input);
    if (!parsed.success) return { ok: false, message: await issueMessage(parsed.error) };
    return await handler(owner, parsed.data);
  } catch (error) {
    if (error instanceof NotSignedInError) return { ok: false, message: t("error.signedOut") };
    console.error(error);
    return { ok: false, message: t("error.failed") };
  }
}

const yearSchema = z
  .int(key("add.badYear"))
  .min(MIN_YEAR, key("add.tooOld"))
  .refine((year) => year <= currentYear(), key("add.future"));

const newBooksSchema = z.object({
  isbn13s: z
    .array(z.string().refine(isIsbn13, key("add.badIsbn")))
    .min(1, key("add.pickBook"))
    .max(MAX_BOOKS_PER_YEAR, key("add.tooMany"))
    .transform((isbn13s) => [...new Set(isbn13s)]),
  year: yearSchema,
});

export interface AddedBooks {
  /** 새로 꽂은 기록. 고른 순서대로 */
  entryIds: string[];
  /** 이미 있거나 꽂을 수 없어 건너뛴 권수 */
  skipped: number;
  shelf: ShelfYear;
}

const noRoom = (t: Translate, year: number, room: number) => ({
  ok: false as const,
  message:
    room === 0
      ? t("add.full", { year, max: MAX_BOOKS_PER_YEAR })
      : t("add.room", { year, count: room, max: MAX_BOOKS_PER_YEAR }),
});

/** 고른 책을 한 연도에 한꺼번에 꽂는다. 자리가 모자라면 한 권도 꽂지 않는다 */
export async function addBooks(input: unknown): Promise<ActionResult<AddedBooks>> {
  return asOwner<z.infer<typeof newBooksSchema>, AddedBooks>(
    newBooksSchema,
    input,
    async (owner, { isbn13s, year }) => {
      const [t, repository] = await Promise.all([getT(), getRepository()]);
      // 이미 꽂은 책과 자리부터 본다. 꽂지 않을 책까지 예스24에 묻지 않는다
      const asked = isbn13s.map((isbn13) => ({ isbn13 }));
      const { fresh, room } = planAdding(await repository.listEntries(owner.id, year), asked);
      if (fresh.length === 0) return { ok: false, message: t("add.already", { year }) };
      if (fresh.length > room) return noRoom(t, year, room);
      // 상품 번호는 브라우저가 보낸 값을 믿지 않고 예스24에서 다시 확인한 값을 쓴다.
      // 여기서 받은 정보는 캐시에 남아, 아래에서 책장을 읽을 때 다시 묻지 않는다
      const books = await Promise.all(fresh.map(({ isbn13 }) => getBookNow(isbn13)));
      const entries = books.flatMap((book) =>
        book ? [{ isbn13: book.isbn13, itemId: book.itemId, finishedOn: null }] : [],
      );
      if (entries.length === 0) return { ok: false, message: t("add.unavailable") };
      const added = await repository.addEntries(owner.id, year, entries);
      if (!added.ok) return noRoom(t, year, added.room);
      if (added.ids.length === 0) return { ok: false, message: t("add.already", { year }) };
      return {
        ok: true,
        entryIds: added.ids,
        skipped: isbn13s.length - added.ids.length,
        shelf: await loadShelfYear(owner.id, year, true),
      };
    },
  );
}

const ratingSchema = z.object({ entryId: z.uuid(), rating: z.int().min(1).max(5).nullable() });

export async function rateBook(input: unknown): Promise<ActionResult> {
  return asOwner(ratingSchema, input, async (owner, { entryId, rating }) => {
    const done = await (await getRepository()).setRating(owner.id, entryId, rating);
    return done ? { ok: true } : { ok: false, message: (await getT())("shelf.noBook") };
  });
}

const memoSchema = z.object({
  entryId: z.uuid(),
  memo: z
    .string()
    .max(MEMO_MAX * 4, key("memo.tooLong"))
    .transform(tidyMemo)
    .refine((memo) => memoLength(memo) <= MEMO_MAX, key("memo.max"))
    .refine((memo) => !memo.includes("\0"), key("error.badCharacter")),
});

/** 메모를 저장한다. 빈 글이면 지운다. 실제로 저장된 글을 돌려준다 */
export async function saveMemo(input: unknown): Promise<ActionResult<{ memo: string | null }>> {
  return asOwner<z.infer<typeof memoSchema>, { memo: string | null }>(
    memoSchema,
    input,
    async (owner, { entryId, memo }) => {
      const saved = memo || null;
      const done = await (await getRepository()).setMemo(owner.id, entryId, saved);
      return done ? { ok: true, memo: saved } : { ok: false, message: (await getT())("shelf.noBook") };
    },
  );
}

export async function removeBook(input: unknown): Promise<ActionResult> {
  return asOwner(z.object({ entryId: z.uuid() }), input, async (owner, { entryId }) => {
    // 이미 지운 책이면 결과가 같으므로 성공으로 본다
    await (await getRepository()).removeEntry(owner.id, entryId);
    return { ok: true };
  });
}

const orderSchema = z.object({
  year: yearSchema,
  order: z
    .array(z.uuid())
    .min(1)
    .max(MAX_BOOKS_PER_YEAR)
    .refine((ids) => new Set(ids).size === ids.length, key("list.duplicated")),
});

/** 한 연도의 책 순서를 바꾼다. 실제로 저장된 순서를 돌려준다 */
export async function reorderBooks(input: unknown): Promise<ActionResult<{ order: string[] }>> {
  return asOwner<z.infer<typeof orderSchema>, { order: string[] }>(
    orderSchema,
    input,
    async (owner, { year, order }) => {
      const saved = await (await getRepository()).reorderEntries(owner.id, year, order);
      return saved ? { ok: true, order: saved } : { ok: false, message: (await getT())("shelf.noBook") };
    },
  );
}

// 한 사람이 검색으로 예스24 하루 한도를 다 써 버리지 않게 한다(서버 인스턴스마다 따로 센다)
const searchThrottle = createThrottle({ limit: 20, windowMs: 60_000 });

const searchSchema = z.object({
  query: z.string().trim().min(1, key("add.queryEmpty")).max(100, key("add.queryLong")),
});

export async function searchForBooks(input: unknown): Promise<ActionResult<{ items: BookSearchItem[] }>> {
  return asOwner<z.infer<typeof searchSchema>, { items: BookSearchItem[] }>(
    searchSchema,
    input,
    async (owner, { query }) => {
      if (!searchThrottle(owner.id)) return { ok: false, message: (await getT())("add.throttled") };
      // ISBN 은 978-89-… 처럼 줄을 넣어 붙여넣는 일이 많다
      const compact = query.replace(/[\s-]/g, "");
      const normalized = isIsbn13(compact) ? compact : query.replace(/\s+/g, " ");
      return { ok: true, items: await searchBooks(normalized) };
    },
  );
}
