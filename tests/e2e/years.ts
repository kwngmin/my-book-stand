/** 한국 시간으로 올해. 예시 책도 올해부터 거꾸로 꽂혀 있어, 해가 바뀌면 시험의 해도 함께 바뀌어야 한다 */
export const currentYear = Number(
  new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(new Date()),
);
/** 책이 없어도 늘 고를 수 있는 해. 올해부터 2024년까지다 */
export const LISTED_YEARS = Array.from({ length: currentYear - 2023 }, (_, i) => currentYear - i);
/** 예시 독자(demo-reader-*)의 목록에서 맨 끝의 해. 책은 3년 전까지 있고, 그 뒤의 해도 2024년까지는 나온다 */
export const OLDEST = Math.min(2024, currentYear - 3);
/** 예시 독자가 고를 수 있는 해 */
export const EVERY_YEAR = Array.from({ length: currentYear - OLDEST + 1 }, (_, i) => currentYear - i);
