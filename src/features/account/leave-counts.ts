import { z } from "zod";
import type { LoginProvider } from "./provider";

/** 탈퇴한 이유. 화면에 이 순서로 보이고, DB 에는 이 값이 그대로 들어간다 */
export const LEAVE_REASONS = ["unused", "inconvenient", "feature", "book", "privacy", "unsaid"] as const;
export type LeaveReason = (typeof LEAVE_REASONS)[number];

export const leaveReasonSchema = z.enum(LEAVE_REASONS);

/** 탈퇴한 사람을 세는 두 가지. 이유와 로그인 방식은 서로 엮지 않고 따로 센다. 모르는 방식은 other 다 */
export type LeaveCount =
  { kind: "reason"; value: LeaveReason } | { kind: "provider"; value: LoginProvider | "other" };

/** 한국 시간의 연 · 월(2027-01). 한국은 늘 UTC 보다 9시간 빠르다 */
export const leaveMonth = (now: Date) =>
  new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);
