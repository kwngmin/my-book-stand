import { randomUUID } from "node:crypto";
import { expect, test, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";
import { nicknameOf } from "@/features/account/nickname";
import { demoRepository as repository } from "@/features/demo/repository";

const login = vi.hoisted(() => ({ userId: "" }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/lib/repository", () => ({ getRepository: async () => repository }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      // 카카오는 로그인할 때마다 이름을 함께 준다
      exchangeCodeForSession: async () => ({
        data: { user: { id: login.userId, user_metadata: { name: "홍길동", full_name: "홍길동" } } },
        error: null,
      }),
    },
  }),
}));

/** 카카오에서 돌아온 뒤의 프로필. 제 책장으로 가는지도 본다 */
async function comeBack(userId: string) {
  login.userId = userId;
  const answer = await GET(new Request("http://localhost/auth/callback?code=x")).catch((e: Error) => e);
  const profile = await repository.findProfile(userId);
  if (!profile) throw new Error("프로필이 없다");
  expect(answer).toMatchObject({ message: `redirect /s/${profile.publicId}` });
  return profile;
}

test("새 가입자는 카카오 이름 없이 시작하고, 다시 로그인해도 이름이 채워지지 않는다", async () => {
  const id = randomUUID();
  const first = await comeBack(id);
  expect(nicknameOf(first)).toBeNull();
  expect(JSON.stringify(first)).not.toContain("홍길동");
  expect(await comeBack(id)).toEqual(first);
});

test("예전에 이름을 받지 못한 사람도 다시 로그인할 때 이름이 채워지지 않는다", async () => {
  const id = randomUUID();
  await comeBack(id);
  await repository.setDisplayName(id, "독자");
  expect(nicknameOf(await comeBack(id))).toBeNull();
});

test("닉네임이 있는 사람은 다시 로그인해도 그대로다", async () => {
  const id = randomUUID();
  await comeBack(id);
  await repository.setDisplayName(id, "책벌레");
  expect(nicknameOf(await comeBack(id))).toBe("책벌레");
});
