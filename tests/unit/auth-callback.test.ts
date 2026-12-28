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

/** 카카오가 이름을 주지 않으면 Supabase 의 답에도 name 이 없다. 예전에 받은 이름은 계속 함께 온다 */
const GIVEN = [undefined, "홍길동"];

test("새 가입자는 카카오가 이름을 주든 안 주든 익명으로 시작하고, 다시 로그인해도 채우지 않는다", async () => {
  for (const name of GIVEN) {
    const id = randomUUID();
    const first = await comeBack(id, name);
    expect(nicknameOf(first)).toBeNull();
    for (const again of GIVEN) expect(await comeBack(id, again)).toEqual(first);
  }
});

test("이미 저장된 닉네임은 다시 로그인해도 그대로다", async () => {
  const id = randomUUID();
  const first = await comeBack(id, undefined);
  await repository.setDisplayName(id, "책벌레");
  for (const name of GIVEN) expect(await comeBack(id, name)).toEqual({ ...first, displayName: "책벌레" });
});

test("다른 계정으로 로그인하면 그 계정의 책장으로 가고, 앞사람의 닉네임은 섞이지 않는다", async () => {
  const [a, b] = [randomUUID(), randomUUID()];
  await comeBack(a, undefined);
  await repository.setDisplayName(a, "책벌레");
  expect(nicknameOf(await comeBack(b, undefined))).toBeNull();
  expect(nicknameOf(await comeBack(a, undefined))).toBe("책벌레");
});
