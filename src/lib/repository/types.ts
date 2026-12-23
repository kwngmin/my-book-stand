export interface Profile {
  id: string;
  publicId: string;
  displayName: string;
}

export interface Entry {
  id: string;
  isbn13: string;
  itemId: number;
  year: number;
  /** YYYY-MM-DD */
  finishedOn: string | null;
  rating: number | null;
}

export interface NewEntry {
  isbn13: string;
  itemId: number;
  year: number;
  finishedOn: string | null;
}

export type AddEntryResult = { ok: true; id: string } | { ok: false; reason: "full" | "duplicate" };

export interface RankedBook {
  isbn13: string;
  itemId: number;
  readers: number;
  /** 평점을 준 사람이 없으면 null */
  averageRating: number | null;
}

/** 저장소. 실제(Prisma)와 예시 데이터(메모리)가 같은 규칙을 따른다. */
export interface Repository {
  findProfile(id: string): Promise<Profile | null>;
  findProfileByPublicId(publicId: string): Promise<Profile | null>;
  /** 처음 로그인한 사용자의 프로필을 만든다. 이미 있으면 그대로 돌려준다(publicId 는 바뀌지 않는다). */
  ensureProfile(id: string, displayName: string): Promise<Profile>;
  /** 책장 기록까지 함께 지운다 */
  deleteProfile(id: string): Promise<void>;

  listYears(profileId: string): Promise<number[]>;
  /** 최근에 읽은 책부터 */
  listEntries(profileId: string, year: number): Promise<Entry[]>;
  addEntry(profileId: string, entry: NewEntry): Promise<AddEntryResult>;
  /** 본인 기록이 아니면 false */
  setRating(profileId: string, entryId: string, rating: number | null): Promise<boolean>;
  removeEntry(profileId: string, entryId: string): Promise<boolean>;

  listRankingYears(): Promise<number[]>;
  rankBooks(year: number, limit: number): Promise<RankedBook[]>;
}
