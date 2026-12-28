import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";
import { changeNickname, deleteAccount, signIn } from "@/features/account/actions";
import { demoRepository as repository } from "@/features/demo/repository";

const now = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/demo", () => ({ isDemoMode: () => false, demoIsbnFile: () => undefined }));
vi.mock("@/lib/env", () => ({ siteUrl: () => "https://site.example", isDevelopment: false }));
vi.mock("@/lib/repository", () => ({ getRepository: async () => repository }));
vi.mock("@/lib/auth/viewer", () => ({
  getAuthUserId: async () => now.userId,
  getViewer: async () => now.userId && repository.findProfile(now.userId),
}));
vi.mock("@/lib/supabase/server", () => ({
  // 주소만 만든다. 어디에도 묻지 않는다
  createSupabaseServerClient: async () =>
    createClient("https://auth.example", "key", { auth: { flowType: "pkce", persistSession: false } }),
  createSupabaseAdminClient: () => {
    throw new Error("부르지 않는다");
  },
}));

beforeEach(() => {
  now.userId = null;
});

test("카카오에 아무 항목도 요청하지 않는다. 빈 scope 를 꼭 보내 Supabase 의 기본 항목을 지운다", async () => {
  const sent = await signIn().catch((error: Error) => error.message);
  const url = new URL(String(sent).replace("redirect ", ""));
  expect(url.origin + url.pathname).toBe("https://auth.example/auth/v1/authorize");
  expect(url.searchParams.get("provider")).toBe("kakao");
  // 없으면(null) 이메일 · 프로필 사진 · 닉네임을 요청하게 된다
  expect(url.searchParams.getAll("scope")).toEqual([""]);
  expect(url.searchParams.has("scopes")).toBe(false);
});

test("창을 연 뒤 다른 계정으로 바뀌었으면 그 계정의 닉네임을 바꾸거나 탈퇴시키지 않는다", async () => {
  const [a, b] = [await repository.ensureProfile(randomUUID()), await repository.ensureProfile(randomUUID())];
  now.userId = b.id;
  expect(await changeNickname(a.publicId, "책벌레")).toMatchObject({ ok: false });
  expect((await deleteAccount(a.publicId)).message).not.toBe("");
  expect(await repository.findProfile(a.id)).toEqual(a);
  expect(await repository.findProfile(b.id)).toEqual(b);
  expect(await changeNickname(b.publicId, "책벌레")).toEqual({ ok: true, nickname: "책벌레" });
  now.userId = null;
  expect(await changeNickname(b.publicId, "도토리")).toMatchObject({ ok: false });
});
