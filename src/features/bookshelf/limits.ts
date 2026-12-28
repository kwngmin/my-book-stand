/** 한 사람이 한 연도에 꽂을 수 있는 최대 권수. 화면과 서버가 같은 값을 쓴다. */
export const MAX_BOOKS_PER_YEAR = 100;

/** 주소로 열고 저장할 수 있는 가장 먼 해. 서버가 받는 범위다 */
export const MIN_YEAR = 1950;
/** 연도를 고르는 곳에 책이 없어도 늘 나오는 가장 먼 해 */
export const FIRST_LISTED_YEAR = 2024;

/** 한국 시간 기준 올해. 날짜를 주면 그날의 연도 */
export const currentYear = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(now));

/**
 * 고를 수 있는 연도. 올해부터 거꾸로다. 그보다 앞선 해는 책이 있을 때만(counts 는 연도마다 꽂은 권수) 나온다.
 * kept 는 책이 없어도 두는 해다. 주소로 연 앞선 해를 보고 있을 때 그 해가 목록에서 빠지지 않게 한다
 */
export function openYears(
  thisYear: number,
  counts: Readonly<Record<number, number>> = {},
  ...kept: readonly number[]
) {
  const listed = Array.from({ length: thisYear - FIRST_LISTED_YEAR + 1 }, (_, i) => thisYear - i);
  const recorded = Object.keys(counts)
    .map(Number)
    .filter((year) => counts[year]! > 0);
  return [...new Set([...listed, ...recorded, ...kept])].sort((a, b) => b - a);
}
