import type { InquiryLimits } from "@/lib/repository/types";

/** 문의의 최대 글자 수. 화면 · 서버 · DB 가 같은 값을 쓴다 */
export const INQUIRY_MAX = 1000;

/** 도배 막기. 최근 한 시간에 받는 건수 */
export const INQUIRY_LIMITS: InquiryLimits = { windowMs: 60 * 60 * 1000, total: 60, perProfile: 5 };
