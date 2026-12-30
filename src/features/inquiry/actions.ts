"use server";

import { z } from "zod";
import { memoLength, tidyMemo } from "@/features/bookshelf/memo";
import type { ActionResult } from "@/features/bookshelf/types";
import { getT, issueMessage } from "@/i18n/server";
import { key } from "@/i18n/translate";
import { getViewer } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import { INQUIRY_LIMITS, INQUIRY_MAX } from "./limits";

const inquirySchema = z.object({
  id: z.uuid(),
  content: z
    .string()
    .max(INQUIRY_MAX * 4, key("inquiry.long"))
    .transform(tidyMemo)
    .refine((content) => content !== "", key("inquiry.placeholder"))
    .refine((content) => memoLength(content) <= INQUIRY_MAX, key("inquiry.max"))
    .refine((content) => !content.includes("\0"), key("error.badCharacter")),
  email: z
    .string()
    .trim()
    .max(254, key("inquiry.badEmail"))
    .transform((email) => email || null)
    .pipe(z.email(key("inquiry.badEmail")).nullable()),
  /** 사람에게는 보이지 않는 칸. 채워져 오면 자동으로 보낸 것이다 */
  trap: z.string().max(1000),
});

/** 문의를 저장한다. 로그인한 사람만 보낼 수 있다 */
export async function sendInquiry(input: unknown): Promise<ActionResult> {
  const t = await getT();
  const failed = { ok: false, message: t("inquiry.failed") } as const;
  try {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, message: t("inquiry.signedOut") };
    const parsed = inquirySchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: await issueMessage(parsed.error) };
    const { trap, ...inquiry } = parsed.data;
    if (trap) return failed;
    const saved = await (
      await getRepository()
    ).addInquiry({ ...inquiry, profileId: viewer.id }, INQUIRY_LIMITS);
    return saved ? { ok: true } : { ok: false, message: t("inquiry.busy") };
  } catch (error) {
    // DB 오류의 글에는 저장하려던 내용과 이메일이 들어 있을 수 있어 종류만 남긴다
    const { name, code } = error as { name?: string; code?: string };
    console.error("문의를 저장하지 못했습니다", name, code);
    return failed;
  }
}
