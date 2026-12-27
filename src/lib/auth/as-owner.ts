import "server-only";
import type { z } from "zod";
import type { ActionResult } from "@/features/bookshelf/types";
import { getT, issueMessage } from "@/i18n/server";
import type { Profile } from "@/lib/repository/types";
import { NotSignedInError, requireOwner } from "./viewer";

/**
 * 내 기록(책장 · 이웃 목록)을 바꾸는 모든 동작이 지나는 문. 본인인지 확인하고 입력을 검사한 뒤에만 handler 를 부른다.
 * 안쪽 오류의 내용은 화면으로 내보내지 않는다.
 */
export async function asOwner<I, T extends object>(
  schema: z.ZodType<I>,
  input: unknown,
  handler: (owner: Profile, input: I) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const t = await getT();
  try {
    const owner = await requireOwner();
    const parsed = schema.safeParse(input);
    if (!parsed.success) return { ok: false, message: await issueMessage(parsed.error) };
    return await handler(owner, parsed.data);
  } catch (error) {
    if (error instanceof NotSignedInError) return { ok: false, message: t("error.signedOut") };
    console.error(error);
    return { ok: false, message: t("error.failed") };
  }
}
