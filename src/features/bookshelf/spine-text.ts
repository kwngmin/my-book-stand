import type { CSSProperties } from "react";

/** 세로로 쓴 글자가 차지하는 길이(글자 크기에 대한 비율). 글꼴마다 다르므로 넉넉한 쪽으로 어림한다 */
const lengthOf = (text: string) => {
  let length = 0;
  for (const char of text) {
    if (/[㐀-鿿豈-﫿぀-ヿ]/.test(char)) length += 1.36;
    else if (/[ㄱ-ㆎ가-힣]/.test(char)) length += 1.25;
    else if (char === " ") length += 0.46;
    else length += /[!-@[-~]/.test(char) && !/[mw%@]/.test(char) ? 0.71 : 1.1;
  }
  return length;
};

/** 책등의 글자가 12px 로 다 들어가는지 스타일이 셈할 값. height 는 책등이 보이는 높이 */
export const spineTextStyle = (height: string, title: string, author = "") =>
  ({
    "--spine": height,
    "--title": lengthOf(title).toFixed(2),
    "--author": lengthOf(author).toFixed(2),
  }) as CSSProperties;
