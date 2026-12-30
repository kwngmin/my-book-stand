import "server-only";
import { cacheLife, io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { providerOf, type LoginProvider } from "@/features/account/provider";
import { DEMO_COOKIE, DEMO_PROVIDER } from "@/features/demo/session";
import { isDemoMode } from "@/lib/demo";
import { isDevelopment } from "@/lib/env";
import { getRepository } from "@/lib/repository";
import type { Profile } from "@/lib/repository/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** 검증된 로그인 계정. 쿠키를 그대로 믿지 않고 서명을 확인한다(getClaims). provider 는 가입한 소셜 로그인이다 */
const getAccount = cache(async (): Promise<{ id: string; provider: unknown } | null> => {
  if (isDemoMode()) {
    const id = (await cookies()).get(DEMO_COOKIE)?.value;
    return id ? { id, provider: DEMO_PROVIDER } : null;
  }
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return data ? { id: data.claims.sub, provider: data.claims.app_metadata?.provider } : null;
});

/** 검증된 로그인 사용자의 인증 id */
export const getAuthUserId = async () => (await getAccount())?.id ?? null;

/** 가입한 간편 로그인. 모르는 곳이면 null */
export const getAuthProvider = async () => providerOf((await getAccount())?.provider);

/** 지금 보고 있는 사람. 로그인하지 않았거나 탈퇴했으면 null */
export const getViewer = cache(async (): Promise<Profile | null> => {
  const id = await getAuthUserId();
  if (!id) return null;
  return (await getRepository()).findProfile(id);
});

/** 화면에 그릴 보는 사람. 가입한 소셜 로그인은 로그인 확인 때 이미 읽은 것이라 더 묻지 않는다. 모르는 곳이면 null */
export type ScreenViewer = Profile & { provider: LoginProvider | null };

async function readViewer(): Promise<ScreenViewer | null> {
  await io();
  const viewer = await getViewer();
  return viewer && { ...viewer, provider: await getAuthProvider() };
}

async function readViewerAhead() {
  "use cache: private";
  cacheLife("screen");
  return readViewer();
}

/** 화면을 그릴 때의 보는 사람. 틀과 화면이 한 요청에서 한 번만 읽는다. 동작과 API 는 늘 getViewer 로 새로 읽는다 */
export const getScreenViewer = isDevelopment ? readViewer : readViewerAhead;

export class NotSignedInError extends Error {}

/**
 * 데이터를 바꾸는 모든 Server Action 의 첫 줄에서 부른다.
 * Prisma 는 RLS 를 우회하므로, 여기서 돌려준 본인 id 로만 기록을 찾고 고친다.
 */
export async function requireOwner(): Promise<Profile> {
  const viewer = await getViewer();
  if (!viewer) throw new NotSignedInError("로그인이 필요합니다");
  return viewer;
}
