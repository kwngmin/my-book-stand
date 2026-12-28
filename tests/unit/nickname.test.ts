import { expect, test } from "vitest";
import { nicknameOf, nicknameSchema } from "@/features/account/nickname";
import { LOCALES } from "@/i18n/locales";
import { NICKNAME_EXAMPLES } from "@/i18n/messages/nickname-examples";

const parse = (value: unknown) => nicknameSchema.safeParse(value);

test("닉네임은 다듬어 받고, 빈 값과 긴 값은 거절한다", () => {
  expect(parse("  책  읽는\n사람 ").data).toBe("책 읽는 사람");
  expect(parse("👨‍👩‍👧 가족").success).toBe(true);
  expect(parse("가".repeat(20)).success).toBe(true);
  for (const bad of [
    "",
    "   ",
    "\u200b\u200b",
    "\u3164",
    "가".repeat(21),
    "a\u0000b",
    "독자",
    null,
    { a: 1 },
  ])
    expect(parse(bad).success).toBe(false);
});

test("책장 ID 나 예전 이름이 대신 들어 있으면 닉네임이 없는 것으로 본다", () => {
  expect(nicknameOf({ displayName: "독자", publicId: "abcdefgh23" })).toBeNull();
  expect(nicknameOf({ displayName: "abcdefgh23", publicId: "abcdefgh23" })).toBeNull();
  expect(nicknameOf({ displayName: "홍길동", publicId: "abcdefgh23" })).toBe("홍길동");
});

test("다섯 언어의 예시 닉네임은 짧고 겹치지 않으며, 그대로 저장할 수 있다", () => {
  for (const { value } of LOCALES) {
    const examples = NICKNAME_EXAMPLES[value];
    expect(new Set(examples).size, value).toBe(8);
    for (const example of examples) {
      expect(parse(example).data).toBe(example);
      expect(example.length).toBeLessThanOrEqual(12);
    }
  }
});
