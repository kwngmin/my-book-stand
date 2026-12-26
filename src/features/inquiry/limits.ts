import type { InquiryLimits } from "@/lib/repository/types";

/** 문의의 최대 글자 수. 화면 · 서버 · DB 가 같은 값을 쓴다 */
export const INQUIRY_MAX = 1000;

/** 이메일 칸이 틀렸다는 답. 화면은 이 답을 받으면 그 칸을 오류로 표시한다 */
export const EMAIL_INVALID = "이메일 주소를 확인해 주세요";

/** 도배 막기. 최근 한 시간에 받는 건수 */
export const INQUIRY_LIMITS: InquiryLimits = { windowMs: 60 * 60 * 1000, total: 60, perProfile: 5 };
