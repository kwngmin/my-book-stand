import type { InquiryLimits } from "@/lib/repository/types";

/** 문의의 최대 글자 수. 화면 · 서버 · DB 가 같은 값을 쓴다 */
export const INQUIRY_MAX = 1000;

/** 도배 막기. 최근 한 시간에 받는 건수 */
export const INQUIRY_LIMITS: InquiryLimits = { windowMs: 60 * 60 * 1000, total: 60, perProfile: 5 };

/** 로그인하지 않고 보낸 문의는 1년 동안 둔다(개인정보처리방침). 이보다 먼저 온 것을 지운다 */
export function inquiryCutoff(now: Date): Date {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  return cutoff;
}
