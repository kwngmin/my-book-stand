"use server";

import { z } from "zod";
import { memoLength, tidyMemo } from "@/features/bookshelf/memo";
import type { ActionResult } from "@/features/bookshelf/types";
import { getViewer } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import { EMAIL_INVALID, INQUIRY_LIMITS, INQUIRY_MAX } from "./limits";

const inquirySchema = z.object({
  id: z.uuid(),
  content: z
    .string()
    .max(INQUIRY_MAX * 4, "내용이 너무 깁니다")
    .transform(tidyMemo)
    .refine((content) => content !== "", "내용을 적어 주세요")
    .refine((content) => memoLength(content) <= INQUIRY_MAX, `내용은 ${INQUIRY_MAX}자까지 쓸 수 있습니다`)
    .refine((content) => !content.includes("\0"), "쓸 수 없는 글자가 있습니다"),
  email: z
    .string()
    .trim()
    .max(254, EMAIL_INVALID)
    .transform((email) => email || null)
    .pipe(z.email(EMAIL_INVALID).nullable()),
  /** 사람에게는 보이지 않는 칸. 채워져 오면 자동으로 보낸 것이다 */
  trap: z.string().max(1000),
});

const FAILED = { ok: false, message: "문의를 보내지 못했습니다. 잠시 뒤 다시 보내 주세요" } as const;

/** 문의를 저장한다. 로그인하지 않아도 보낼 수 있다 */
export async function sendInquiry(input: unknown): Promise<ActionResult> {
  try {
    const parsed = inquirySchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0]?.message ?? "입력을 확인해 주세요" };
    const { trap, ...inquiry } = parsed.data;
    if (trap) return FAILED;
    const profileId = (await getViewer())?.id ?? null;
    const saved = await (await getRepository()).addInquiry({ ...inquiry, profileId }, INQUIRY_LIMITS);
    return saved
      ? { ok: true }
      : { ok: false, message: "지금은 문의가 많아 받지 못했습니다. 잠시 뒤 다시 보내 주세요" };
  } catch (error) {
    // DB 오류의 글에는 저장하려던 내용과 이메일이 들어 있을 수 있어 종류만 남긴다
    const { name, code } = error as { name?: string; code?: string };
    console.error("문의를 저장하지 못했습니다", name, code);
    return FAILED;
  }
}
