import { z } from "zod";

export const NICKNAME_MAX = 20;

/** 예전에 닉네임을 받지 못한 사람에게 똑같이 붙이던 이름. 본인이 고른 이름과 섞이지 않게 새로 쓰지 못하게 한다 */
const LEGACY_NAME = "독자";

const tidy = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");
const length = (value: string) => [...value].length;
/** 눈에 보이는 글자가 하나라도 있는지 */
const isVisible = (value: string) => /[^\p{C}\p{Z}\p{M}\u115F\u1160\u3164\uFFA0]/u.test(value);

export const nicknameSchema = z
  .string()
  .max(200, "닉네임이 너무 깁니다")
  .transform(tidy)
  .refine(isVisible, "닉네임을 입력해 주세요")
  .refine((value) => length(value) <= NICKNAME_MAX, `닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있습니다`)
  .refine((value) => !/\p{Cc}/u.test(value), "쓸 수 없는 글자가 있습니다")
  .refine((value) => value !== LEGACY_NAME, `'${LEGACY_NAME}'는 쓸 수 없는 닉네임입니다`);

/** 카카오가 알려 준 닉네임. 없거나 빈 값이면 null */
export function kakaoNickname(metadata: Record<string, unknown>): string | null {
  const { name } = metadata;
  if (typeof name !== "string") return null;
  const short = [...tidy(name)].slice(0, NICKNAME_MAX).join("");
  return isVisible(short) && short !== LEGACY_NAME ? short : null;
}

/** 화면에 보일 닉네임. 예전 이름이 남아 있으면 책장 ID 로 대신한다 */
export const nicknameOf = ({ displayName, publicId }: { displayName: string; publicId: string }) =>
  displayName === LEGACY_NAME ? publicId : displayName;

export const hasLegacyName = ({ displayName }: { displayName: string }) => displayName === LEGACY_NAME;
