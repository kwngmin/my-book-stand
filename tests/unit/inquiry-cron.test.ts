import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/cron/inquiries/route";
import { inquiryCutoff } from "@/features/inquiry/limits";

const deleteOldInquiries = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/repository", () => ({ getRepository: async () => ({ deleteOldInquiries }) }));

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/cron/inquiries", { headers: authorization ? { authorization } : {} }),
  );

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-12-28T18:00:00Z") });
  deleteOldInquiries.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("비밀 값이 없으면 누가 불러도 1년이 지난 것만 지우고, 아무것도 알려 주지 않는다", async () => {
  vi.stubEnv("CRON_SECRET", undefined);
  const response = await call();
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
  expect(deleteOldInquiries.mock.calls).toEqual([[new Date("2026-12-28T18:00:00Z")]]);
});

test("비밀 값이 있으면 맞게 보낸 것만 받는다", async () => {
  vi.stubEnv("CRON_SECRET", "test-value");
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  expect(deleteOldInquiries).not.toHaveBeenCalled();
  expect((await call("Bearer test-value")).status).toBe(204);
  expect(deleteOldInquiries).toHaveBeenCalledOnce();
});

test("지우지 못하면 실패로 답하되 오류의 내용은 응답에도 기록에도 남기지 않는다", async () => {
  vi.stubEnv("CRON_SECRET", undefined);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  deleteOldInquiries.mockRejectedValueOnce(new Error("reader@example.com"));
  const response = await call();
  expect(response.status).toBe(500);
  expect(await response.text()).toBe("");
  expect(JSON.stringify(log.mock.calls)).not.toContain("reader@");
});

test("윤일에도 1년을 채우지 않은 것은 지우지 않는다", () => {
  expect(inquiryCutoff(new Date("2028-02-28T12:00:00Z"))).toEqual(new Date("2027-02-28T12:00:00Z"));
  expect(inquiryCutoff(new Date("2028-02-29T12:00:00Z")).getTime()).toBeLessThanOrEqual(
    new Date("2027-03-01T12:00:00Z").getTime(),
  );
});
