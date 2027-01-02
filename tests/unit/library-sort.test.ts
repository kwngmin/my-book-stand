import { expect, test } from "vitest";
import { sortLibrary, type LibrarySort } from "@/features/bookshelf/library-sort";
import type { LibraryBook } from "@/features/bookshelf/types";

const book = (id: string, over: Partial<LibraryBook> = {}): LibraryBook => ({
  id,
  isbn13: id,
  year: 2026,
  years: [2026],
  rating: null,
  ratedYears: [],
  title: id,
  author: "",
  publisher: "",
  coverUrl: null,
  color: "#000",
  ink: "#fff",
  status: "ready",
  ...over,
});
const ids = (books: LibraryBook[], sort: LibrarySort) => sortLibrary(books, sort).map(({ id }) => id);

test("최근 추가순은 받은 순서 그대로다", () => {
  const books = [book("나"), book("가"), book("다")];
  expect(sortLibrary(books, "recent")).toBe(books);
});

test("제목은 한국어 순서로, 숫자는 크기로 견주고, 원래 목록은 건드리지 않는다", () => {
  const books = ["토지 10", "Zorba", "토지 2", "가재", "하루", "1984", "까치"].map((id) => book(id));
  expect(ids(books, "title")).toEqual(["1984", "가재", "까치", "토지 2", "토지 10", "하루", "Zorba"]);
  expect(books[0]!.id).toBe("토지 10");
});

test("제목이 같으면 최근 추가순이고, 정보를 못 불러온 책은 안내글과 상관없이 맨 뒤다", () => {
  const books = [
    book("받는 중", { title: "불러오는 중", status: "pending" }),
    book("없음", { title: "가", status: "missing" }),
    book("새것", { title: "하루" }),
    book("옛것", { title: "하루" }),
    book("앞", { title: "나무" }),
  ];
  expect(ids(books, "title")).toEqual(["앞", "새것", "옛것", "받는 중", "없음"]);
});

test("저자순에서는 저자를 모르는 책이 맨 뒤다", () => {
  const books = [
    book("저자 없음"),
    book("받는 중", { status: "pending" }),
    book("ㄴ1", { author: "나" }),
    book("ㄱ", { author: "가" }),
    book("ㄴ2", { author: "나" }),
  ];
  expect(ids(books, "author")).toEqual(["ㄱ", "ㄴ1", "ㄴ2", "저자 없음", "받는 중"]);
});

test("별점은 높은 것부터, 같으면 최근 추가순, 없으면 맨 뒤다", () => {
  const books = [
    book("없음1"),
    book("3점", { rating: 3 }),
    book("5점 새것", { rating: 5 }),
    book("없음2"),
    book("5점 옛것", { rating: 5 }),
    book("1점", { rating: 1 }),
  ];
  expect(ids(books, "rating")).toEqual(["5점 새것", "5점 옛것", "3점", "1점", "없음1", "없음2"]);
});
