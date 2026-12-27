import { expect, test } from "vitest";
import { providerOf } from "@/features/account/provider";

test("아는 소셜 로그인만 돌려주고, 모르는 값이면 없는 것으로 본다", () => {
  for (const name of ["kakao", "naver", "google", "apple"]) expect(providerOf(name)).toBe(name);
  expect(providerOf("custom:naver")).toBe("naver");
  for (const other of ["email", "", "Kakao", "constructor", undefined, null, 7, ["kakao"]])
    expect(providerOf(other)).toBeNull();
});
