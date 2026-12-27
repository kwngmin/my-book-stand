"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_USER_ID } from "@/features/demo/repository";
import { DEMO_COOKIE } from "@/features/demo/session";
import type { ActionResult } from "@/features/bookshelf/types";
import { getLocale, getT, issueMessage } from "@/i18n/server";
import { getAuthUserId, getLoginProvider, getViewer } from "@/lib/auth/viewer";
import { isDemoMode } from "@/lib/demo";
import { siteUrl } from "@/lib/env";
import { getRepository } from "@/lib/repository";
import { nicknameOf, nicknameSchema } from "./nickname";
import type { LoginProvider } from "./provider";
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
      // Supabase 는 이메일과 프로필 사진까지 요청하는데, 쓰지 않고 카카오 동의 항목에도 없어 KOE205 로 막힌다.
      // options.scopes 는 기본 항목에 더하기만 하므로, scope 를 직접 넘겨 닉네임만 남긴다
      queryParams: { scope: "profile_nickname" },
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

export interface MyInfo {
  /** 닉네임이 없으면 null */
  nickname: string | null;
  /** 가입한 간편 로그인. 모르는 곳이면 null */
  provider: LoginProvider | null;
  joinedOn: string;
}

/** 내 정보. 본인에게만 돌려준다 */
export async function getMyInfo(): Promise<ActionResult<MyInfo>> {
  try {
    const viewer = await getViewer();
    if (!viewer) return refuse("error.signedOut");
    const joinedOn = new Intl.DateTimeFormat(await getLocale(), {
      timeZone: "Asia/Seoul",
      dateStyle: "long",
    }).format(viewer.createdAt);
    return { ok: true, nickname: nicknameOf(viewer), provider: await getLoginProvider(), joinedOn };
  } catch (error) {
    console.error(error);
    return refuse("error.failed");
  }
}

export async function changeNickname(input: unknown): Promise<ActionResult<{ nickname: string }>> {
  try {
    const viewer = await getViewer();
    if (!viewer) return refuse("error.signedOut");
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

/** 책장 기록 → 프로필 → 인증 계정 순서로 지운다. 뒤에서 실패해도 책장은 남지 않고, 다시 시도할 수 있다 */
export async function deleteAccount(): Promise<{ message: string }> {
  try {
    const id = await getAuthUserId();
    if (!id) return { message: (await getT())("error.signedOut") };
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
