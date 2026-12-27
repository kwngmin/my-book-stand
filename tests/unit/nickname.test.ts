import { expect, test } from "vitest";
import { nicknameFrom, nicknameOf, nicknameSchema } from "@/features/account/nickname";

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

test("카카오 닉네임은 우리 규칙에 맞게 다듬고, 다듬어도 쓸 수 없으면 없는 것으로 본다", () => {
  expect(nicknameFrom("홍길동")).toBe("홍길동");
  expect(nicknameFrom("  책\u0000  읽는\n사람\ud800 ")).toBe("책 읽는 사람");
  expect(nicknameFrom("가".repeat(500))).toBe("가".repeat(20));
  // 잘린 자리에 빈칸이 남거나 이모지가 반만 남지 않는다
  expect(nicknameFrom("가".repeat(19) + " 나")).toBe("가".repeat(19));
  expect(nicknameFrom("가".repeat(17) + "👨‍👩‍👧")).toBe("가".repeat(17));
  expect(nicknameFrom("가".repeat(15) + "👨‍👩‍👧")).toBe("가".repeat(15) + "👨‍👩‍👧");
  for (const bad of ["", "   ", "\u200b", "\u3164", "\u0000", "독자", undefined, null, 7, { name: "홍길동" }])
    expect(nicknameFrom(bad)).toBeNull();
  for (const given of ["a" + "\u0301".repeat(50), "\u202e" + "가".repeat(30), "\ud83d", "가 ".repeat(30)]) {
    const name = nicknameFrom(given);
    expect(name === null || parse(name).data === name, JSON.stringify(given)).toBe(true);
  }
});
