"use server";

import { z } from "zod";
import { getBookNow, searchBooks } from "@/features/books/book-info";
import type { BookSearchItem } from "@/features/books/types";
import { isIsbn13 } from "@/features/books/yes24-schema";
import { NotSignedInError, requireOwner } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import type { Profile } from "@/lib/repository/types";
import { currentYear, MAX_BOOKS_PER_YEAR, MIN_YEAR, today } from "./limits";
import { loadShelfYear } from "./shelf-data";
import { createThrottle } from "./throttle";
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
  try {
    const owner = await requireOwner();
    const parsed = schema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0]?.message ?? "입력을 확인해 주세요" };
    return await handler(owner, parsed.data);
  } catch (error) {
    if (error instanceof NotSignedInError)
      return { ok: false, message: "로그인이 풀렸습니다. 다시 로그인해 주세요" };
    console.error(error);
    return { ok: false, message: "잠시 문제가 생겼습니다. 다시 시도해 주세요" };
  }
}

const newBookSchema = z
  .object({
    isbn13: z.string().refine(isIsbn13, "ISBN 을 확인해 주세요"),
    year: z
      .int()
      .min(MIN_YEAR)
      .refine((year) => year <= currentYear(), "아직 오지 않은 연도입니다"),
    finishedOn: z.iso.date("날짜를 확인해 주세요").nullable(),
  })
  .refine(
    (v) => v.finishedOn === null || v.finishedOn.startsWith(`${v.year}-`),
    "다 읽은 날이 고른 연도와 다릅니다",
  )
  .refine((v) => v.finishedOn === null || v.finishedOn <= today(), "다 읽은 날이 오늘보다 뒤입니다");

export async function addBook(input: unknown): Promise<ActionResult<{ entryId: string; shelf: ShelfYear }>> {
  return asOwner<z.infer<typeof newBookSchema>, { entryId: string; shelf: ShelfYear }>(
    newBookSchema,
    input,
    async (owner, { isbn13, year, finishedOn }) => {
      // 상품 번호는 브라우저가 보낸 값을 믿지 않고 예스24에서 다시 확인한 값을 쓴다
      const book = await getBookNow(isbn13);
      if (!book) return { ok: false, message: "꽂을 수 없는 책입니다" };
      const repository = await getRepository();
      const added = await repository.addEntry(owner.id, { isbn13, itemId: book.itemId, year, finishedOn });
      if (!added.ok) {
        return {
          ok: false,
          message:
            added.reason === "full"
              ? `${year}년 책장이 가득 찼습니다(최대 ${MAX_BOOKS_PER_YEAR}권)`
              : `이미 ${year}년에 꽂은 책입니다`,
        };
      }
      return { ok: true, entryId: added.id, shelf: await loadShelfYear(owner.id, year, true) };
    },
  );
}

const ratingSchema = z.object({ entryId: z.uuid(), rating: z.int().min(1).max(5).nullable() });

export async function rateBook(input: unknown): Promise<ActionResult> {
  return asOwner(ratingSchema, input, async (owner, { entryId, rating }) => {
    const done = await (await getRepository()).setRating(owner.id, entryId, rating);
    return done ? { ok: true } : { ok: false, message: "책장에 없는 책입니다" };
  });
}

export async function removeBook(input: unknown): Promise<ActionResult> {
  return asOwner(z.object({ entryId: z.uuid() }), input, async (owner, { entryId }) => {
    // 이미 지운 책이면 결과가 같으므로 성공으로 본다
    await (await getRepository()).removeEntry(owner.id, entryId);
    return { ok: true };
  });
}

// 한 사람이 검색으로 예스24 하루 한도를 다 써 버리지 않게 한다(서버 인스턴스마다 따로 센다)
const searchThrottle = createThrottle({ limit: 20, windowMs: 60_000 });

const searchSchema = z.object({
  query: z.string().trim().min(1, "검색어를 입력해 주세요").max(100, "검색어가 너무 깁니다"),
});

export async function searchForBooks(input: unknown): Promise<ActionResult<{ items: BookSearchItem[] }>> {
  return asOwner<z.infer<typeof searchSchema>, { items: BookSearchItem[] }>(
    searchSchema,
    input,
    async (owner, { query }) => {
      if (!searchThrottle(owner.id))
        return { ok: false, message: "검색이 너무 잦습니다. 1분 뒤에 다시 해 주세요" };
      // ISBN 은 978-89-… 처럼 줄을 넣어 붙여넣는 일이 많다
      const compact = query.replace(/[\s-]/g, "");
      const normalized = isIsbn13(compact) ? compact : query.replace(/\s+/g, " ");
      return { ok: true, items: await searchBooks(normalized) };
    },
  );
}
