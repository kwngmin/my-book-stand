"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_USER_ID } from "@/features/demo/repository";
import { DEMO_COOKIE } from "@/features/demo/session";
import type { ActionResult } from "@/features/bookshelf/types";
import { getT, issueMessage } from "@/i18n/server";
import { getAuthUserId, getViewer } from "@/lib/auth/viewer";
import { isDemoMode } from "@/lib/demo";
import { siteUrl } from "@/lib/env";
import { getRepository } from "@/lib/repository";
import { nicknameSchema } from "./nickname";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export async function signIn() {
  if (isDemoMode()) {
    const profile = await (await getRepository()).ensureProfile(DEMO_USER_ID);
    (await cookies()).set(DEMO_COOKIE, DEMO_USER_ID, { httpOnly: true, sameSite: "lax", path: "/" });
    redirect(`/s/${profile.publicId}`);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "kakao",
    options: {
      redirectTo: `${siteUrl()}/auth/callback`,
      // 회원번호만 쓰므로 아무 항목도 요청하지 않는다. 이 줄을 지우면 Supabase 가 이메일 · 프로필 사진 · 닉네임을 요청해,
      // 카카오 콘솔에 없는 항목이라며 로그인이 막힌다(KOE205). options.scopes 는 거기에 더하기만 한다.
      // 빈 scope 는 카카오가 콘솔에 정해 둔 항목으로 읽는다(Auth.js 의 카카오 로그인도 이렇게 보낸다). 콘솔에 항목이 없어도 된다
      queryParams: { scope: "" },
    },
  });
  redirect(error || !data.url ? "/login?error=1" : data.url);
}

async function clearSession() {
  if (isDemoMode()) {
    (await cookies()).delete(DEMO_COOKIE);
    return;
  }
  // 이 기기에서만 로그아웃한다
  await (await createSupabaseServerClient()).auth.signOut({ scope: "local" });
}

export async function signOut() {
  await clearSession();
  redirect("/login");
}

const refuse = async (key: "error.signedOut" | "error.failed") => ({
  ok: false as const,
  message: (await getT())(key),
});

/** shelfId 는 창에 보이는 사람의 책장이다. 그사이 다른 탭에서 계정을 바꿨으면 그 계정의 것을 고치지 않는다 */
export async function changeNickname(
  shelfId: string,
  input: unknown,
): Promise<ActionResult<{ nickname: string }>> {
  try {
    const viewer = await getViewer();
    if (viewer?.publicId !== shelfId) return refuse("error.signedOut");
    const parsed = nicknameSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: await issueMessage(parsed.error, "account.nicknameCheck") };
    await (await getRepository()).setDisplayName(viewer.id, parsed.data);
    return { ok: true, nickname: parsed.data };
  } catch (error) {
    console.error(error);
    return refuse("error.failed");
  }
}

/**
 * 책장 기록 → 프로필 → 인증 계정 순서로 지운다. 뒤에서 실패해도 책장은 남지 않고, 다시 시도할 수 있다.
 * shelfId 는 창에 보이는 사람의 책장이다. 그사이 바뀐 다른 계정은 지우지 않는다
 */
export async function deleteAccount(shelfId: string): Promise<{ message: string }> {
  try {
    const id = await getAuthUserId();
    const viewer = await getViewer();
    // 프로필만 지워진 채 다시 시도하는 것은 막지 않는다
    if (!id || (viewer && viewer.publicId !== shelfId)) return { message: (await getT())("error.signedOut") };
    await (await getRepository()).deleteProfile(id);
    if (!isDemoMode()) {
      const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(id);
      if (error) throw error;
    }
    await clearSession();
  } catch (error) {
    console.error(error);
    return { message: (await getT())("account.leaveFailed") };
  }
  redirect("/login?bye=1");
}
