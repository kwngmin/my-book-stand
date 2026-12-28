/** 한 사람이 한 연도에 꽂을 수 있는 최대 권수. 화면과 서버가 같은 값을 쓴다. */
export const MAX_BOOKS_PER_YEAR = 100;

export const MIN_YEAR = 1950;

/** 한국 시간 기준 올해. 날짜를 주면 그날의 연도 */
export const currentYear = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(now));

/** 책을 추가할 수 있는 연도 모두. 책이 없는 해도 있고, 올해부터 거꾸로다. 서버도 같은 범위만 받는다 */
export const openYears = (thisYear: number) =>
  Array.from({ length: thisYear - MIN_YEAR + 1 }, (_, i) => thisYear - i);
