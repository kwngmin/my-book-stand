import "server-only";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { currentYear, MAX_BOOKS_PER_YEAR } from "@/features/bookshelf/limits";
import { demoIsbnFile } from "@/lib/demo";
import { createPublicId } from "@/lib/public-id";
import { planAdding, sortByIds, uniqueBooks } from "@/lib/repository/library";
import type { Entry, NewInquiry, Profile, Repository } from "@/lib/repository/types";
import { DEMO_BOOKS } from "./books";

interface StoredEntry extends Entry {
  profileId: string;
  createdAt: number;
  position: number | null;
}

interface DemoStore {
  profiles: Map<string, Profile>;
  entries: StoredEntry[];
  /** 사용자마다 둔 연도 */
  years: Map<string, Set<number>>;
  inquiries: (NewInquiry & { at: number })[];
  clock: number;
}

export const DEMO_USER_ID = "demo-me";

function seedBooks(): readonly { isbn13: string; itemId: number }[] {
  const file = demoIsbnFile();
  if (!file) return DEMO_BOOKS;
  return JSON.parse(readFileSync(file, "utf8")) as { isbn13: string; itemId: number }[];
}

function seed(): DemoStore {
  const books = seedBooks();
  const store: DemoStore = { profiles: new Map(), entries: [], years: new Map(), inquiries: [], clock: 0 };
  const thisYear = currentYear();

  const fill = (profileId: string, year: number, picks: number[], rate: (i: number) => number | null) => {
    picks.forEach((pick, i) => {
      const book = books[pick % books.length]!;
      const day = new Date(Date.UTC(year, 11, 20) - i * 3 * 86_400_000);
      const finishedOn = day.getUTCFullYear() === year ? day.toISOString().slice(0, 10) : `${year}-01-01`;
      store.entries.push({
        id: randomUUID(),
        profileId,
        isbn13: book.isbn13,
        itemId: book.itemId,
        year,
        finishedOn,
        rating: rate(i),
        memo: null,
        createdAt: ++store.clock,
        position: null,
      });
    });
  };
  const range = (n: number, step = 1, from = 0) => Array.from({ length: n }, (_, i) => from + i * step);

  store.profiles.set(DEMO_USER_ID, {
    id: DEMO_USER_ID,
    publicId: "dem2she2f2",
    displayName: "예시",
    createdAt: new Date(),
  });
  fill(DEMO_USER_ID, thisYear, range(MAX_BOOKS_PER_YEAR), (i) => (i % 3 === 0 ? null : 5 - (i % 4)));
  fill(DEMO_USER_ID, thisYear - 1, range(36, 1, 5), (i) => 3 + (i % 3));
  fill(DEMO_USER_ID, thisYear - 2, range(4, 3, 20), () => 5);

  // 순위를 볼 수 있게 다른 독자들을 둔다. 앞쪽 책일수록 많이 읽는다
  for (let r = 0; r < 24; r++) {
    const id = `demo-reader-${r}`;
    const publicId = r === 0 ? "dem2reader" : createPublicId();
    store.profiles.set(id, { id, publicId, displayName: publicId, createdAt: new Date() });
    for (let back = 0; back < 4; back++) {
      const picks = range(36).filter((i) => (i * 7 + r * 5 + back * 11) % 36 > i * 0.9);
      fill(id, thisYear - back, picks, (i) => ((i + r) % 5 === 0 ? null : 3 + ((i + r) % 3)));
    }
  }
  return store;
}

const globalForDemo = globalThis as typeof globalThis & { demoStore?: DemoStore };
const store = (globalForDemo.demoStore ??= seed());

const years = (entries: StoredEntry[]) => [...new Set(entries.map((e) => e.year))].sort((a, b) => b - a);

const keepYear = (profileId: string, year: number) => {
  store.years.set(profileId, (store.years.get(profileId) ?? new Set()).add(year));
};

const shelfOf = (profileId: string, year: number) =>
  store.entries
    .filter((e) => e.profileId === profileId && e.year === year)
    .sort((a, b) => {
      if (a.position !== b.position) return (a.position ?? -1) - (b.position ?? -1);
      if (a.finishedOn !== b.finishedOn) {
        if (a.finishedOn === null) return -1;
        if (b.finishedOn === null) return 1;
        return a.finishedOn < b.finishedOn ? 1 : -1;
      }
      return b.createdAt - a.createdAt;
    });

/** 메모리에만 있는 예시 저장소. 서버를 끄면 처음으로 돌아간다. 실제 연동을 확인하는 데 쓰지 않는다. */
export const demoRepository: Repository = {
  findProfile: async (id) => store.profiles.get(id) ?? null,
  findProfileByPublicId: async (publicId) =>
    [...store.profiles.values()].find((p) => p.publicId === publicId) ?? null,

  async ensureProfile(id, nickname) {
    const existing = store.profiles.get(id);
    if (existing) return existing;
    const publicId = createPublicId();
    const profile = { id, publicId, displayName: nickname ?? publicId, createdAt: new Date() };
    store.profiles.set(id, profile);
    return profile;
  },

  async setDisplayName(id, displayName) {
    const profile = store.profiles.get(id);
    if (profile) store.profiles.set(id, { ...profile, displayName });
    return profile !== undefined;
  },

  async deleteProfile(id) {
    store.profiles.delete(id);
    store.years.delete(id);
    store.entries = store.entries.filter((e) => e.profileId !== id);
    store.inquiries = store.inquiries.filter((q) => q.profileId !== id);
  },

  async listYears(profileId) {
    const mine = store.entries.filter((e) => e.profileId === profileId);
    return [...new Set([...years(mine), ...(store.years.get(profileId) ?? [])])]
      .sort((a, b) => b - a)
      .map((year) => ({ year, count: mine.filter((e) => e.year === year).length }));
  },

  listEntries: async (profileId, year) =>
    shelfOf(profileId, year).map(({ id, isbn13, itemId, finishedOn, rating, memo }) => ({
      id,
      isbn13,
      itemId,
      year,
      finishedOn,
      rating,
      memo,
    })),

  listLibrary: async (profileId) =>
    uniqueBooks(
      store.entries
        .filter((e) => e.profileId === profileId)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(({ id, isbn13, itemId, year, rating }) => ({ id, isbn13, itemId, year, rating })),
    ),

  async addEntries(profileId, year, entries) {
    const { fresh, room } = planAdding(shelfOf(profileId, year), entries);
    if (fresh.length > room) return { ok: false, room };
    const added = fresh.map((entry) => ({
      ...entry,
      id: randomUUID(),
      profileId,
      year,
      rating: null,
      memo: null,
    }));
    // 나중에 꽂은 책이 앞에 온다
    for (const entry of added.toReversed())
      store.entries.push({ ...entry, createdAt: ++store.clock, position: null });
    keepYear(profileId, year);
    return { ok: true, ids: added.map(({ id }) => id) };
  },

  async setRating(profileId, entryId, rating) {
    const entry = store.entries.find((e) => e.id === entryId && e.profileId === profileId);
    if (entry) entry.rating = rating;
    return entry !== undefined;
  },

  async setMemo(profileId, entryId, memo) {
    const entry = store.entries.find((e) => e.id === entryId && e.profileId === profileId);
    if (entry) entry.memo = memo;
    return entry !== undefined;
  },

  async removeEntry(profileId, entryId) {
    const entry = store.entries.find((e) => e.id === entryId && e.profileId === profileId);
    if (!entry) return false;
    keepYear(profileId, entry.year);
    store.entries = store.entries.filter((e) => e !== entry);
    return true;
  },

  async reorderEntries(profileId, year, ids) {
    const shelf = shelfOf(profileId, year);
    if (!shelf.some((e) => ids.includes(e.id))) return null;
    const sorted = sortByIds(shelf, ids);
    sorted.forEach((entry, i) => (entry.position = i + 1));
    return sorted.map((e) => e.id);
  },

  async addInquiry(inquiry, { windowMs, total, perProfile }) {
    if (store.inquiries.some((q) => q.id === inquiry.id)) return true;
    const recent = store.inquiries.filter((q) => q.at > Date.now() - windowMs);
    const mine = recent.filter((q) => q.profileId === inquiry.profileId);
    if (recent.length >= total || (inquiry.profileId && mine.length >= perProfile)) return false;
    store.inquiries.push({ ...inquiry, at: Date.now() });
    return true;
  },

  listRankingYears: async () => years(store.entries),

  async rankBooks(year, limit) {
    const groups = new Map<string, StoredEntry[]>();
    for (const e of store.entries) {
      if (e.year === year) groups.set(e.isbn13, [...(groups.get(e.isbn13) ?? []), e]);
    }
    return [...groups.entries()]
      .map(([isbn13, group]) => {
        const rated = group.flatMap((e) => (e.rating === null ? [] : [e.rating]));
        return {
          isbn13,
          itemId: group[0]!.itemId,
          readers: group.length,
          averageRating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
        };
      })
      .sort(
        (a, b) =>
          b.readers - a.readers ||
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          a.isbn13.localeCompare(b.isbn13),
      )
      .slice(0, limit);
  },
};
