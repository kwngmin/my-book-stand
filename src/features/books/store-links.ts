/** 알라딘 상품 주소. API 를 쓰지 않고 ISBN 으로 바로 연결한다 */
export const aladinLink = (isbn13: string) =>
  `https://www.aladin.co.kr/shop/wproduct.aspx?${new URLSearchParams({ ISBN: isbn13 })}`;

/** 예시 책은 ISBN 이 가짜라 제목 검색으로 연결한다 */
export const aladinSearchLink = (title: string) =>
  `https://www.aladin.co.kr/search/wsearchresult.aspx?${new URLSearchParams({ SearchTarget: "Book", SearchWord: title })}`;
