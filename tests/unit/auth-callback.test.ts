import { randomUUID } from "node:crypto";
import { expect, test, vi } from "vitest";
import { GET } from "@/app/auth/callback/route";
import { nicknameOf } from "@/features/account/nickname";
import { demoRepository as repository } from "@/features/demo/repository";

const login = vi.hoisted(() => ({ userId: "", name: undefined as unknown }));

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
        data: { user: { id: login.userId, user_metadata: { name: login.name } } },
        error: null,
      }),
    },
  }),
}));

/** 카카오에서 돌아온 뒤의 프로필. 제 책장으로 가는지도 본다 */
async function comeBack(userId: string, name: unknown) {
  Object.assign(login, { userId, name });
  const answer = await GET(new Request("http://localhost/auth/callback?code=x")).catch((e: Error) => e);
  const profile = await repository.findProfile(userId);
  if (!profile) throw new Error("프로필이 없다");
  expect(answer).toMatchObject({ message: `redirect /s/${profile.publicId}` });
  return profile;
}

test("새 가입자는 카카오 닉네임으로 시작하고, 카카오에서 이름을 바꿔도 처음 것이 남는다", async () => {
  const id = randomUUID();
  const first = await comeBack(id, " 홍  길동 ");
  expect(nicknameOf(first)).toBe("홍 길동");
  expect(await comeBack(id, "임꺽정")).toEqual(first);
});

test("닉네임이 오지 않거나 쓸 수 없으면 없는 채로 시작하고, 다음 로그인 때 온 닉네임으로 채운다", async () => {
  for (const bad of [undefined, "", "\u200b", 7, "독자"]) {
    const id = randomUUID();
    const first = await comeBack(id, bad);
    expect(nicknameOf(first)).toBeNull();
    expect(await comeBack(id, "홍길동")).toEqual({ ...first, displayName: "홍길동" });
  }
});

test("예전에 이름을 받지 못한 사람도 다음 로그인 때 채운다", async () => {
  const id = randomUUID();
  await comeBack(id, undefined);
  await repository.setDisplayName(id, "독자");
  expect(nicknameOf(await comeBack(id, "홍길동"))).toBe("홍길동");
});

test("직접 바꾼 닉네임은 다시 로그인해도 그대로다", async () => {
  const id = randomUUID();
  await comeBack(id, "홍길동");
  await repository.setDisplayName(id, "책벌레");
  expect(nicknameOf(await comeBack(id, "홍길동"))).toBe("책벌레");
});
