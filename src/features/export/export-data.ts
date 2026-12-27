import "server-only";
import { getTitles } from "@/features/books/book-info";
import { getRepository } from "@/lib/repository";
import { GIVE_UP_AFTER, type ExportRecords, type TitleAnswer } from "./types";

export async function loadExportRecords(profileId: string): Promise<ExportRecords> {
  const repository = await getRepository();
  const [library, stored] = await Promise.all([
    repository.listLibrary(profileId),
    repository.listYears(profileId),
  ]);
  const years = await Promise.all(
    stored
      .filter(({ count }) => count > 0)
      .map(async ({ year }) => ({
        year,
        books: (await repository.listEntries(profileId, year)).map(({ isbn13, rating, memo }) => ({
          isbn13,
          rating,
          memo,
        })),
      })),
  );
  return { library: library.map(({ isbn13 }) => isbn13), years };
}

/** 내 기록에 있는 책의 이름만 알려 준다. 남의 책이나 아무 ISBN 으로 예스24를 부르게 할 수 없다 */
export async function loadExportTitles(
  profileId: string,
  asked: readonly string[],
  signal: AbortSignal,
): Promise<TitleAnswer> {
  const mine = new Set((await (await getRepository()).listLibrary(profileId)).map(({ isbn13 }) => isbn13));
  const unique = [...new Set(asked)];
  const answer = await getTitles(
    unique.filter((isbn13) => mine.has(isbn13)),
    signal,
    GIVE_UP_AFTER,
  );
  return { ...answer, missing: [...answer.missing, ...unique.filter((isbn13) => !mine.has(isbn13))] };
}
