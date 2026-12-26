"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_USER_ID } from "@/features/demo/repository";
import { DEMO_COOKIE } from "@/features/demo/session";
import type { ActionResult } from "@/features/bookshelf/types";
import { getAuthUserId, getViewer } from "@/lib/auth/viewer";
import { isDemoMode } from "@/lib/demo";
import { siteUrl } from "@/lib/env";
import { getRepository } from "@/lib/repository";
import { nicknameOf, nicknameSchema } from "./nickname";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export async function signIn() {
  if (isDemoMode()) {
    const profile = await (await getRepository()).ensureProfile(DEMO_USER_ID, "예시");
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

const SIGNED_OUT = { ok: false, message: "로그인이 풀렸습니다. 다시 로그인해 주세요" } as const;
const FAILED = { ok: false, message: "잠시 문제가 생겼습니다. 다시 시도해 주세요" } as const;

/** 내 정보. 본인에게만 돌려준다. 닉네임이 없으면 null */
export async function getMyInfo(): Promise<ActionResult<{ nickname: string | null; joinedOn: string }>> {
  try {
    const viewer = await getViewer();
    if (!viewer) return SIGNED_OUT;
    const joinedOn = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "long" }).format(
      viewer.createdAt,
    );
    return { ok: true, nickname: nicknameOf(viewer), joinedOn };
  } catch (error) {
    console.error(error);
    return FAILED;
  }
}

export async function changeNickname(input: unknown): Promise<ActionResult<{ nickname: string }>> {
  try {
    const viewer = await getViewer();
    if (!viewer) return SIGNED_OUT;
    const parsed = nicknameSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0]?.message ?? "닉네임을 확인해 주세요" };
    await (await getRepository()).setDisplayName(viewer.id, parsed.data);
    return { ok: true, nickname: parsed.data };
  } catch (error) {
    console.error(error);
    return FAILED;
  }
}

/** 책장 기록 → 프로필 → 인증 계정 순서로 지운다. 뒤에서 실패해도 공개된 책장은 남지 않고, 다시 시도할 수 있다 */
export async function deleteAccount(): Promise<{ message: string }> {
  try {
    const id = await getAuthUserId();
    if (!id) return { message: "로그인이 풀렸습니다. 다시 로그인해 주세요" };
    await (await getRepository()).deleteProfile(id);
    if (!isDemoMode()) {
      const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(id);
      if (error) throw error;
    }
    await clearSession();
  } catch (error) {
    console.error(error);
    return { message: "탈퇴를 마치지 못했습니다. 잠시 뒤 다시 시도해 주세요" };
  }
  redirect("/login?bye=1");
}
