import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { sendInquiry } from "@/features/inquiry/actions";

const now = vi.hoisted(() => ({ viewer: null as { id: string } | null }));
const addInquiry = vi.hoisted(() => vi.fn(async () => true));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/repository", () => ({ getRepository: async () => ({ addInquiry }) }));
vi.mock("@/lib/auth/viewer", () => ({ getViewer: async () => now.viewer }));

const inquiry = () => ({ id: randomUUID(), content: "문의합니다", email: "", trap: "" });

beforeEach(() => {
  now.viewer = null;
  addInquiry.mockClear();
});

test("로그인하지 않으면 문의를 받지 않고, 쓴 글을 지킬 방법을 알린다", async () => {
  const result = await sendInquiry(inquiry());
  expect(result).toMatchObject({ ok: false, message: expect.stringContaining("복사해 두고 다시 로그인") });
  expect(addInquiry).not.toHaveBeenCalled();
});

test("로그인하면 보낸 계정과 함께 남기고, 자동으로 채운 것은 받지 않는다", async () => {
  now.viewer = { id: "me" };
  const sent = inquiry();
  expect(await sendInquiry(sent)).toEqual({ ok: true });
  expect(addInquiry).toHaveBeenCalledWith(
    { id: sent.id, content: "문의합니다", email: null, profileId: "me" },
    expect.anything(),
  );
  expect(await sendInquiry({ ...inquiry(), trap: "x" })).toMatchObject({ ok: false });
  expect(addInquiry).toHaveBeenCalledOnce();
});
