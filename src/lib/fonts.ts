/** 오래 캐시한다. 글꼴을 바꾸면 폴더 이름의 숫자를 올린다 */
export const TITLE_FONT_CSS = "/fonts/title-1/title.css";

/** 제목 글꼴에 그려져 있는 글자. 한자, é 같은 악센트 글자, 〈 〉 는 없다 */
const DRAWN =
  /^[ -~¢-¥©«¬®°-³¶·¹»-¾×÷‘’“”†-‣‥…‰′″※€₩℃№™Ⅰ-Ⅹⅰ-ⅹ←-↙①-⓴■□▲△▶▷▼▽◀◁◆◇○◎●★☆♠♡♣♥♪♬\u3000-〃《-】〓-〜ㄱ-ㆎ가-힣！-｝]*$/;

/** 책 제목의 글꼴. 없는 글자가 하나라도 있으면 다른 글꼴이 섞이지 않게 제목 전체를 본문(기기) 글꼴로 쓴다 */
export const titleFont = (title: string) => (DRAWN.test(title) ? "font-title" : undefined);

/** 이 제목을 그릴 글꼴 조각을 미리 받는다. 이미 받은 조각은 다시 받지 않는다 */
export function loadTitleFont(titles: readonly string[]) {
  const text = titles.filter(titleFont).join("");
  // 받지 못하면 기기 글꼴로 보인다
  if (text) document.fonts.load('1em "MBS Title"', text).catch(() => {});
}
