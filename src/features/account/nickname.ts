import { z } from "zod";
import { key } from "@/i18n/translate";
import { countLetters, isVisible, tidyLine } from "@/lib/text";

export const NICKNAME_MAX = 20;

/** 예전에 닉네임을 받지 못한 사람에게 똑같이 붙이던 이름. 본인이 고른 이름과 섞이지 않게 새로 쓰지 못하게 한다 */
export const RESERVED_NAME = "독자";

export const nicknameSchema = z
  .string()
  .max(200, key("account.nicknameLong"))
  .transform(tidyLine)
  .refine(isVisible, key("account.nicknameEmpty"))
  .refine((value) => countLetters(value) <= NICKNAME_MAX, key("account.nicknameMax"))
  .refine((value) => !/\p{Cc}/u.test(value), key("error.badCharacter"))
  .refine((value) => value !== RESERVED_NAME, key("account.nicknameReserved"));

const graphemes = new Intl.Segmenter("ko", { granularity: "grapheme" });

/**
 * 카카오가 준 닉네임을 우리 규칙에 맞게 다듬는다. 쓸 수 없는 글자를 빼고 길면 앞에서부터 남긴다(이모지를 중간에서 자르지 않는다).
 * 다듬어도 쓸 수 없으면 null
 */
export function nicknameFrom(given: unknown): string | null {
  if (typeof given !== "string") return null;
  let name = "";
  // 저장할 수 없는 글자(제어 문자, 짝이 없는 서로게이트)
  for (const { segment } of graphemes.segment(tidyLine(given).replace(/[\p{Cc}\p{Cs}]/gu, ""))) {
    if (countLetters(name + segment) > NICKNAME_MAX) break;
    name += segment;
  }
  return nicknameSchema.safeParse(name).data ?? null;
}

/** 정해 둔 닉네임. 없으면(무작위 책장 ID 나 예전 이름이 대신 들어 있으면) null */
export const nicknameOf = ({ displayName, publicId }: { displayName: string; publicId: string }) =>
  displayName === RESERVED_NAME || displayName === publicId ? null : displayName;
