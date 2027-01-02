import type { LeaveCount } from "@/features/account/leave-counts";

export interface Profile {
  id: string;
  publicId: string;
  /** 본인에게만 보인다. 남에게 보내는 응답에 담지 않는다 */
  displayName: string;
  createdAt: Date;
}

export interface Entry {
  id: string;
  isbn13: string;
  itemId: number;
  year: number;
  rating: number | null;
  /** 본인에게만 보인다. 남에게 보내는 응답에 담지 않는다 */
  memo: string | null;
}

/** 내 서재의 한 권. 여러 해에 꽂은 책도 한 번만 나온다 */
export interface LibraryEntry {
  /** 가장 최근 연도에 꽂은 기록 */
  id: string;
  isbn13: string;
  itemId: number;
  year: number;
  /** 꽂은 연도 모두. 최근 연도부터 */
  years: number[];
  rating: number | null;
  /** 이 책에 별점을 준 연도. rating 은 가장 최근 연도의 것이라, 앞선 해에만 준 별점은 여기에만 있다 */
  ratedYears: number[];
}

/** 책장에 있는 연도와 꽂은 권수 */
export interface StoredYear {
  year: number;
  count: number;
}

export interface NewEntry {
  isbn13: string;
  itemId: number;
}

export type AddEntriesResult =
  /** ids 는 새로 꽂은 책만, 넘긴 순서대로 */
  | { ok: true; ids: string[] }
  /** 자리가 모자라 한 권도 꽂지 않았다. room 은 더 꽂을 수 있는 권수 */
  | { ok: false; room: number };

export interface NewInquiry {
  /** 보내는 쪽에서 정한다. 같은 id 로 다시 보내도 한 번만 저장한다 */
  id: string;
  content: string;
  email: string | null;
  profileId: string;
}

export interface InquiryLimits {
  windowMs: number;
  /** 그동안 받는 전체 건수 */
  total: number;
  /** 그동안 한 사람이 보낼 수 있는 건수 */
  perProfile: number;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
}

export interface RankedBook {
  isbn13: string;
  itemId: number;
  readers: number;
  averageRating: number;
}

/** 저장소. 실제(Prisma)와 예시 데이터(메모리)가 같은 규칙을 따른다. */
export interface Repository {
  findProfile(id: string): Promise<Profile | null>;
  /**
   * 로그인한 사용자의 프로필. 없으면 닉네임이 정해지지 않은 채로 만든다(그 자리에 publicId 를 넣는다).
   * 있으면 닉네임도 publicId 도 바꾸지 않는다.
   */
  ensureProfile(id: string): Promise<Profile>;
  setDisplayName(id: string, displayName: string): Promise<boolean>;
  /** 책장 기록과 보낸 문의까지 함께 지운다 */
  deleteProfile(id: string): Promise<void>;
  /** 탈퇴한 이유나 로그인 방식을 그 달의 개수에 하나 더한다. 누구인지는 받지 않는다 */
  addLeaveCount(month: string, count: LeaveCount): Promise<void>;

  /** 책이 있거나 꽂은 적이 있는 연도. 최근 연도부터 */
  listYears(profileId: string): Promise<StoredYear[]>;
  /** 직접 정한 순서대로. 정하지 않은 책은 그 앞에 나중에 꽂은 것부터 */
  listEntries(profileId: string, year: number): Promise<Entry[]>;
  /** 연도 구분 없이 모든 책. 나중에 꽂은 책부터 */
  listLibrary(profileId: string): Promise<LibraryEntry[]>;
  /**
   * 한꺼번에 꽂는다. 넘긴 순서대로 앞에서부터 놓이고, 이미 그 연도에 있는 책은 건너뛴다.
   * 책장에 없는 연도면 연도도 함께 추가한다.
   */
  addEntries(profileId: string, year: number, entries: readonly NewEntry[]): Promise<AddEntriesResult>;
  /** 본인 기록이 아니면 false */
  setRating(profileId: string, entryId: string, rating: number | null): Promise<boolean>;
  /** null 이면 메모를 지운다. 본인 기록이 아니면 false */
  setMemo(profileId: string, entryId: string, memo: string | null): Promise<boolean>;
  /** 마지막 책을 빼도 연도는 남는다 */
  removeEntry(profileId: string, entryId: string): Promise<boolean>;
  /**
   * 그 연도의 순서를 바꾸고, 저장된 순서를 돌려준다. 본인의 그 연도 책이 하나도 없으면 null.
   * 그사이 빠진 책과 남의 책은 무시하고, 그사이 들어온 책은 맨 앞에 둔다.
   */
  reorderEntries(profileId: string, year: number, ids: readonly string[]): Promise<string[] | null>;

  /** 문의를 남긴다. 상한에 걸려 받지 않았으면 false. 읽는 길은 두지 않는다 */
  addInquiry(inquiry: NewInquiry, limits: InquiryLimits): Promise<boolean>;
  /** before 보다 먼저 온 문의를 모두 지운다 */
  deleteOldInquiries(before: Date): Promise<void>;

  /** 공개한 공지만. 최근 글부터 */
  listNotices(): Promise<Omit<Notice, "body">[]>;
  /** 공개하지 않은 글은 없는 글과 같다(null) */
  findNotice(id: string): Promise<Notice | null>;

  /** 별점을 준 책이 있는 연도 */
  listRankingYears(): Promise<number[]>;
  /** 별점을 준 책만 센다. 별점이 없는 책은 아직 읽을 책이다 */
  rankBooks(year: number, limit: number): Promise<RankedBook[]>;
}
