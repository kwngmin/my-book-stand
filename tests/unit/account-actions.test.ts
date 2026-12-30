import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { changeNickname, deleteAccount, signIn } from "@/features/account/actions";
import { demoRepository as repository } from "@/features/demo/repository";

const now = vi.hoisted(() => ({
  userId: null as string | null,
  provider: "kakao" as string | null,
  /** 인증 계정을 지우는 것이 실패하는지 */
  stuck: false,
}));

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
  getAuthProvider: async () => now.provider,
  getViewer: async () => now.userId && repository.findProfile(now.userId),
}));
vi.mock("@/lib/supabase/server", () => ({
  // 주소만 만든다. 어디에도 묻지 않는다
  createSupabaseServerClient: async () =>
    createClient("https://auth.example", "key", { auth: { flowType: "pkce", persistSession: false } }),
  createSupabaseAdminClient: () => ({
    auth: { admin: { deleteUser: async () => ({ error: now.stuck ? new Error("지우지 못함") : null }) } },
  }),
}));

beforeEach(() => {
  Object.assign(now, { userId: null, provider: "kakao", stuck: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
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
  expect((await deleteAccount(a.publicId, "unused")).message).not.toBe("");
  expect(await repository.findProfile(a.id)).toEqual(a);
  expect(await repository.findProfile(b.id)).toEqual(b);
  expect(await changeNickname(b.publicId, "책벌레")).toEqual({ ok: true, nickname: "책벌레" });
  now.userId = null;
  expect(await changeNickname(b.publicId, "도토리")).toMatchObject({ ok: false });
});

/** 새로 가입한 사람이 탈퇴한다. 끝나면 옮겨 간 주소, 아니면 창에 보일 글 */
const join = async () => {
  const profile = await repository.ensureProfile(randomUUID());
  now.userId = profile.id;
  const leave = (reason: unknown) =>
    deleteAccount(profile.publicId, reason).then(
      ({ message }) => message,
      (error: Error) => error.message,
    );
  return { leave, gone: async () => (await repository.findProfile(profile.id)) === null };
};

test("탈퇴하면 한국 시간의 달에 이유와 로그인 방식을 따로 세고, 누구인지는 넘기지 않는다", async () => {
  const count = vi.spyOn(repository, "addLeaveCount");
  vi.useFakeTimers({ now: new Date("2026-12-31T15:00:00Z"), toFake: ["Date"] });
  const me = await join();
  expect(await me.leave("book")).toBe("redirect /login?bye=1");
  expect(await me.gone()).toBe(true);
  expect(count.mock.calls).toEqual([
    ["2027-01", { kind: "reason", value: "book" }],
    ["2027-01", { kind: "provider", value: "kakao" }],
  ]);
  now.provider = null; // 모르는 방식
  vi.setSystemTime(new Date("2027-01-31T14:59:59Z"));
  await (await join()).leave("unsaid");
  expect(count.mock.lastCall).toEqual(["2027-01", { kind: "provider", value: "other" }]);
});

test("정해지지 않은 이유로는 탈퇴되지 않는다", async () => {
  const count = vi.spyOn(repository, "addLeaveCount");
  const me = await join();
  for (const reason of [null, undefined, "", "그냥", { toString: () => "book" }, ["book"]])
    expect(await me.leave(reason)).toBe("입력을 확인해 주세요");
  expect(await me.gone()).toBe(false);
  expect(count).not.toHaveBeenCalled();
});

test("세지 못해도(표가 없는 DB) 탈퇴는 되고, 기록에 세려던 값이 남지 않는다", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(repository, "addLeaveCount").mockRejectedValue(new Error("no table: inconvenient"));
  const me = await join();
  expect(await me.leave("inconvenient")).toBe("redirect /login?bye=1");
  expect(await me.gone()).toBe(true);
  expect(log).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(log.mock.calls)).not.toContain("inconvenient");
});

test("탈퇴가 실패하면 세지 않고, 다시 해서 되면 한 번만 센다", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const count = vi.spyOn(repository, "addLeaveCount");
  const me = await join();
  now.stuck = true;
  expect(await me.leave("unused")).toContain("탈퇴를 마치지 못했습니다");
  expect(count).not.toHaveBeenCalled();
  now.stuck = false;
  expect(await me.leave("unused")).toBe("redirect /login?bye=1");
  expect(count).toHaveBeenCalledTimes(2);
});
