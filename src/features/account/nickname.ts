import { z } from "zod";
import { key } from "@/i18n/translate";

export const NICKNAME_MAX = 20;

/** 예전에 닉네임을 받지 못한 사람에게 똑같이 붙이던 이름. 본인이 고른 이름과 섞이지 않게 새로 쓰지 못하게 한다 */
export const RESERVED_NAME = "독자";

const tidy = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");
const length = (value: string) => [...value].length;
/** 눈에 보이는 글자가 하나라도 있는지 */
const isVisible = (value: string) => /[^\p{C}\p{Z}\p{M}\u115F\u1160\u3164\uFFA0]/u.test(value);

export const nicknameSchema = z
  .string()
  .max(200, key("account.nicknameLong"))
  .transform(tidy)
  .refine(isVisible, key("account.nicknameEmpty"))
  .refine((value) => length(value) <= NICKNAME_MAX, key("account.nicknameMax"))
  .refine((value) => !/\p{Cc}/u.test(value), key("error.badCharacter"))
  .refine((value) => value !== RESERVED_NAME, key("account.nicknameReserved"));

/** 카카오가 알려 준 닉네임. 없거나 빈 값이면 null */
export function kakaoNickname(metadata: Record<string, unknown>): string | null {
  const { name } = metadata;
  if (typeof name !== "string") return null;
  const short = [...tidy(name)].slice(0, NICKNAME_MAX).join("");
  return isVisible(short) && short !== RESERVED_NAME ? short : null;
}

/** 받아 왔거나 직접 정한 닉네임. 없으면(무작위 책장 ID 나 예전 이름이 대신 들어 있으면) null */
export const nicknameOf = ({ displayName, publicId }: { displayName: string; publicId: string }) =>
  displayName === RESERVED_NAME || displayName === publicId ? null : displayName;
