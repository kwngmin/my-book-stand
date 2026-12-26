// 한 줄짜리 글(닉네임 · 친구 메모)을 다듬고 센다. 화면과 서버가 같이 쓴다

/** 앞뒤의 빈 자리를 빼고 이어진 빈칸을 하나로 */
export const tidyLine = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");

/** 글자 수. DB 의 char_length 와 같게 센다(이모지를 둘로 세지 않는다) */
export const countLetters = (value: string) => [...value].length;

/** 눈에 보이는 글자가 하나라도 있는지 */
export const isVisible = (value: string) => /[^\p{C}\p{Z}\p{M}\u115F\u1160\u3164\uFFA0]/u.test(value);
