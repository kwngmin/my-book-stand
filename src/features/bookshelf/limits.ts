/** 한 사람이 한 연도에 꽂을 수 있는 최대 권수. 화면과 서버가 같은 값을 쓴다. */
export const MAX_BOOKS_PER_YEAR = 100;

export const MIN_YEAR = 1950;

/** 한국 시간 기준 올해 */
export const currentYear = (now = new Date()) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(now));

/** 한국 시간 기준 오늘(YYYY-MM-DD) */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short" }).format(now);
