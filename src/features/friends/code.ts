import { isPublicId } from "@/lib/public-id";

/** 읽고 받아 적기 쉽게 다섯 자리씩 끊는다 */
export const formatCode = (publicId: string) => `${publicId.slice(0, 5)}-${publicId.slice(5)}`;

/**
 * 붙여 넣은 글에서 초대코드(책장의 publicId)를 찾는다. 대문자 · 빈칸 · 하이픈은 고치고, 책장 주소에서는 코드만 꺼낸다.
 * 알아들을 수 없으면 null
 */
export function readCode(input: string): string | null {
  const text = input.normalize("NFKC").toLowerCase();
  const inAddress = /\/s\/([a-z0-9]+)/.exec(text)?.[1];
  const code = inAddress ?? text.replace(/[\s\p{Dash}\p{Cf}]/gu, "");
  return isPublicId(code) ? code : null;
}
