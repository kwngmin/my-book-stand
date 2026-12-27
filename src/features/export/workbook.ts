import type { ExportRecords } from "./types";
import type { Sheet } from "./xlsx";

export interface ExportLabels {
  library: string;
  book: string;
  rating: string;
  memo: string;
}

/** 첫 탭은 내 서재, 그다음은 책이 있는 해마다 한 탭. 이름을 받지 못한 책은 ISBN 으로 적는다 */
export function toSheets(
  { library, years }: ExportRecords,
  names: ReadonlyMap<string, string>,
  labels: ExportLabels,
): Sheet[] {
  const nameOf = (isbn13: string) => names.get(isbn13) ?? isbn13;
  const book = { title: labels.book, width: 36 };
  return [
    { name: labels.library, columns: [book], rows: library.map((isbn13) => [nameOf(isbn13)]) },
    ...years.map(({ year, books }) => ({
      name: String(year),
      // ★ 다섯 개가 메모에 가려지지 않는 너비
      columns: [book, { title: labels.rating, width: 11 }, { title: labels.memo, width: 60 }],
      rows: books
        // 별점이 같으면 기록부의 순서가 남는다
        .toSorted((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .map(({ isbn13, rating, memo }) => [nameOf(isbn13), "★".repeat(rating ?? 0), memo ?? ""]),
    })),
  ];
}

/** 서비스 이름과 그 기기의 오늘 날짜. 누구의 것인지는 적지 않는다 */
export function fileNameOf(service: string, now = new Date()) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${service} ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.xlsx`;
}
