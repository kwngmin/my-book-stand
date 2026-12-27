/** 내려받을 기록. 책 이름은 따로 묻는다. 본인에게만 보낸다 */
export interface ExportRecords {
  /** 내 서재의 기본 순서대로, 책마다 한 번 */
  library: string[];
  /** 책이 있는 해만, 최근 해부터. 책은 기록부의 순서대로 */
  years: { year: number; books: { isbn13: string; rating: number | null; memo: string | null }[] }[];
}

/** 물은 책 가운데 이번에 답한 것. 시간이 모자라 답하지 못한 책은 어디에도 없으므로 다시 묻는다 */
export interface TitleAnswer {
  titles: Record<string, string>;
  /** 예스24에 없는 책 */
  missing: string[];
  /** 예스24가 답하지 않은 책 */
  failed: string[];
}

/** 한 번에 이름을 물을 수 있는 권수 */
export const MAX_TITLES = 200;
/** 이만큼 잇달아 실패하고 하나도 받지 못하면 그만 묻는다 */
export const GIVE_UP_AFTER = 3;
