/** 메모의 최대 글자 수. 화면 · 서버 · DB 가 같은 값을 쓴다 */
export const MEMO_MAX = 1000;

/** 줄바꿈을 하나로 맞추고 앞뒤의 빈 자리를 뺀다 */
export const tidyMemo = (value: string) => value.replace(/\r\n?/g, "\n").trim();

/** 글자 수. DB 의 char_length 와 같게 센다(이모지를 둘로 세지 않는다) */
export const memoLength = (value: string) => [...value].length;
