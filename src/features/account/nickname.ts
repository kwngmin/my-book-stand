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

/** 정해 둔 닉네임. 없으면(무작위 책장 ID 나 예전 이름이 대신 들어 있으면) null */
export const nicknameOf = ({ displayName, publicId }: { displayName: string; publicId: string }) =>
  displayName === RESERVED_NAME || displayName === publicId ? null : displayName;
