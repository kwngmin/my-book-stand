import "server-only";
import { plateFromIsbn } from "@/features/books/color";
import type { BookInfo, BookSearchItem } from "@/features/books/types";

// 예시 데이터. 제목과 저자는 실제 고전이지만 ISBN · 크기 · 색 · 이미지는 모두 지어낸 값이다.
type Row = readonly [
  title: string,
  author: string,
  w: number,
  h: number,
  t: number,
  color: string,
  ink: string,
];

const ROWS: readonly Row[] = [
  ["데미안", "헤르만 헤세", 128, 188, 14, "#1f3a5f", "#f3e9d2"],
  ["어린 왕자", "생텍쥐페리", 135, 200, 9, "#f2c14e", "#2b2b2b"],
  ["1984", "조지 오웰", 132, 195, 22, "#b3261e", "#ffffff"],
  ["죄와 벌", "도스토옙스키", 140, 210, 38, "#2d2a26", "#d9c7a0"],
  ["노인과 바다", "어니스트 헤밍웨이", 128, 188, 10, "#2a7f9e", "#ffffff"],
  ["이방인", "알베르 카뮈", 128, 188, 12, "#e8e2d4", "#2b2b2b"],
  ["백년의 고독", "가브리엘 가르시아 마르케스", 140, 210, 30, "#3f6b3a", "#f5edd6"],
  ["위대한 개츠비", "F. 스콧 피츠제럴드", 130, 195, 16, "#14213d", "#fca311"],
  ["호밀밭의 파수꾼", "J. D. 샐린저", 128, 188, 17, "#c8553d", "#fff4e0"],
  ["변신", "프란츠 카프카", 120, 180, 8, "#4a4e69", "#f2e9e4"],
  ["오만과 편견", "제인 오스틴", 135, 205, 28, "#d8a7b1", "#3a2a2f"],
  ["안나 카레니나", "레프 톨스토이", 148, 215, 44, "#6b2737", "#f0dfc8"],
  ["파우스트", "요한 볼프강 폰 괴테", 140, 210, 26, "#22333b", "#eae0d5"],
  ["동물농장", "조지 오웰", 125, 185, 9, "#e07a5f", "#ffffff"],
  ["모비 딕", "허먼 멜빌", 150, 220, 42, "#0b3954", "#bfd7ea"],
  ["월든", "헨리 데이비드 소로", 135, 200, 21, "#606c38", "#fefae0"],
  ["햄릿", "윌리엄 셰익스피어", 128, 188, 13, "#3d405b", "#f4f1de"],
  ["돈키호테", "미겔 데 세르반테스", 152, 225, 48, "#9c6644", "#fff1e6"],
  ["멋진 신세계", "올더스 헉슬리", 132, 195, 18, "#5f0f40", "#fcdc4d"],
  ["프랑켄슈타인", "메리 셸리", 130, 190, 15, "#1b4332", "#d8f3dc"],
  ["제인 에어", "샬럿 브론테", 138, 208, 33, "#774936", "#edc4b3"],
  ["수레바퀴 아래서", "헤르만 헤세", 128, 188, 12, "#bc6c25", "#fefae0"],
  ["싯다르타", "헤르만 헤세", 125, 185, 10, "#e9c46a", "#3a2f0b"],
  ["페스트", "알베르 카뮈", 132, 195, 20, "#264653", "#e9f5db"],
  ["레 미제라블", "빅토르 위고", 152, 225, 52, "#003049", "#fdf0d5"],
  ["폭풍의 언덕", "에밀리 브론테", 135, 205, 25, "#463f3a", "#f4f3ee"],
  ["걸리버 여행기", "조너선 스위프트", 140, 210, 24, "#2a9d8f", "#ffffff"],
  ["젊은 베르테르의 슬픔", "요한 볼프강 폰 괴테", 125, 185, 9, "#ffb4a2", "#3d1f1a"],
  ["카라마조프가의 형제들", "도스토옙스키", 150, 220, 50, "#370617", "#ffba08"],
  ["허클베리 핀의 모험", "마크 트웨인", 135, 200, 23, "#e76f51", "#fff8f0"],
  ["보물섬", "로버트 루이스 스티븐슨", 130, 195, 16, "#0a9396", "#e9d8a6"],
  ["두 도시 이야기", "찰스 디킨스", 138, 208, 31, "#343a40", "#f8f9fa"],
  ["신곡", "단테 알리기에리", 148, 218, 40, "#7f1d1d", "#fde68a"],
  ["오디세이아", "호메로스", 145, 215, 34, "#1d3557", "#f1faee"],
  ["고도를 기다리며", "사뮈엘 베케트", 125, 190, 9, "#f5f5f0", "#1a1a1a"],
  ["인간 실격", "다자이 오사무", 120, 185, 11, "#8d99ae", "#1b1b2f"],
];

const COUNT = 120;

function demoIsbn(i: number) {
  const body = `9790000${String(i).padStart(5, "0")}`;
  const sum = [...body].reduce((acc, ch, k) => acc + Number(ch) * (k % 2 ? 3 : 1), 0);
  return body + String((10 - (sum % 10)) % 10);
}

export interface DemoBook extends BookInfo {
  /** 예시 이미지를 그릴 때 쓰는 색(표지 디자인용) */
  plate: { color: string; ink: string };
}

/** 실제로 섞여 들어올 경우를 고루 만든다: 책등 없음 · 표지 없음 · 깨진 이미지 · 늦은 이미지 */
export const DEMO_BOOKS: readonly DemoBook[] = Array.from({ length: COUNT }, (_, i) => {
  const [title, author, w, h, t, color, ink] = ROWS[i % ROWS.length]!;
  const volume = Math.floor(i / ROWS.length);
  const isbn13 = demoIsbn(i);
  const noImages = i % 13 === 7;
  const plate = volume === 0 ? { color, ink } : plateFromIsbn(isbn13);
  const name = volume === 0 ? title : `${title} ${volume + 1}`;
  return {
    isbn13,
    itemId: 900_000 + i,
    title: name,
    author,
    publisher: "예시 출판사",
    link: `https://www.yes24.com/Product/Search?${new URLSearchParams({ domain: "BOOK", query: title })}`,
    coverUrl: noImages ? null : `/demo-image/cover/${isbn13}/L`,
    spineUrl: noImages || i % 4 === 2 ? null : `/demo-image/spine/${isbn13}/L`,
    widthMm: w,
    heightMm: h,
    thicknessMm: t + volume * 2,
    ...(noImages ? plateFromIsbn(isbn13) : plate),
    status: "ready",
    plate,
  };
});

const byIsbn = new Map(DEMO_BOOKS.map((book) => [book.isbn13, book]));

export const demoBook = (isbn13: string) => byIsbn.get(isbn13) ?? null;

export const demoBookIndex = (isbn13: string) => DEMO_BOOKS.findIndex((book) => book.isbn13 === isbn13);

export function findDemoBook(isbn13: string): BookInfo | null {
  const book = demoBook(isbn13);
  if (!book) return null;
  const { plate, ...info } = book;
  void plate;
  return info;
}

export function searchDemoBooks(query: string): BookSearchItem[] {
  const q = query.replace(/\s/g, "").toLowerCase();
  return DEMO_BOOKS.filter(
    (book) => book.isbn13 === q || `${book.title}${book.author}`.replace(/\s/g, "").toLowerCase().includes(q),
  )
    .slice(0, 20)
    .map(({ isbn13, itemId, title, author, publisher, coverUrl, link }) => ({
      isbn13,
      itemId,
      title,
      author,
      publisher,
      publishedOn: "",
      coverUrl: coverUrl ?? "",
      link,
    }));
}
