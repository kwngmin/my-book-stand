/** 화면에 보이는 책 정보. 예스24 응답에서 화면에 필요한 값만 추린 것이다(임시 캐시에만 둔다). */
export interface BookInfo {
  isbn13: string;
  itemId: number;
  title: string;
  author: string;
  publisher: string;
  /** 예스24 상품 상세 주소 */
  link: string;
  /** 등록된 이미지가 없으면 null — 대체 이미지는 서버에서 걸러낸다 */
  coverUrl: string | null;
  spineUrl: string | null;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  /** 이미지가 없을 때 · 아직 오지 않았을 때의 바탕색과 글자색 */
  color: string;
  ink: string;
  /** ready: 정상 · pending: 아직 받는 중 · missing: 예스24에서 찾지 못함 */
  status: "ready" | "pending" | "missing";
}

/** 검색 결과 한 줄 */
export interface BookSearchItem {
  isbn13: string;
  itemId: number;
  title: string;
  author: string;
  publisher: string;
  publishedOn: string;
  coverUrl: string;
  link: string;
}

/** 어디에서 나온 책을 찾을지. 예스24의 국내도서와 외국도서 */
export type BookOrigin = "BOOK" | "FOREIGN";

export interface BookSearchResult {
  items: BookSearchItem[];
  /** ISBN 으로 찾아, 국내와 외국 어느 쪽을 골랐든 같은 결과인지 */
  anyOrigin: boolean;
}
