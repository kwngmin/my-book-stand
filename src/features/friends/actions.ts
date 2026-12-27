"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createThrottle } from "@/features/bookshelf/throttle";
import type { ActionResult } from "@/features/bookshelf/types";
import { getT } from "@/i18n/server";
import { key } from "@/i18n/translate";
import { asOwner } from "@/lib/auth/as-owner";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";
import { countLetters, isVisible, tidyLine } from "@/lib/text";
import { readCode } from "./code";
import { FRIEND_MEMO_MAX, FRIENDS_MAX } from "./limits";

// 코드를 마구 넣어 보지 못하게 한다. 없는 코드는 저장되지 않아 문의처럼 DB 에서 셀 수 없으므로
// 검색처럼 메모리에서 센다(서버 인스턴스마다 따로 센다)
const codeThrottle = createThrottle({ limit: 20, windowMs: 60_000 });

const codeSchema = z
  .string()
  .max(2000, key("friends.badCode"))
  .transform(readCode)
  .pipe(z.string(key("friends.badCode")));

/** 이웃에게 붙이는 메모. 빈 글이면 null */
const friendMemo = z
  .string()
  .max(200, key("friends.memoMax"))
  .transform(tidyLine)
  .refine((memo) => countLetters(memo) <= FRIEND_MEMO_MAX, key("friends.memoMax"))
  .refine((memo) => !/\p{Cc}/u.test(memo), key("error.badCharacter"))
  .transform((memo) => (isVisible(memo) ? memo : null));

const REFUSALS = {
  missing: "friends.missing",
  self: "friends.self",
  already: "friends.already",
} as const;

const newFriendSchema = z.object({ code: codeSchema, memo: friendMemo });

/** 코드의 주인을 메모와 함께 내 목록에 저장한다. 상대에게는 알리지 않는다 */
export async function addFriend(input: unknown): Promise<ActionResult> {
  return asOwner(newFriendSchema, input, async (owner, { code, memo }) => {
    const t = await getT();
    if (!codeThrottle(owner.id)) return { ok: false, message: t("friends.throttled") };
    const result = await (await getRepository()).addFriend(owner.id, code, memo);
    if (result === "full") return { ok: false, message: t("friends.full", { friendsMax: FRIENDS_MAX }) };
    if (result !== "added") return { ok: false, message: t(REFUSALS[result]) };
    refresh();
    return { ok: true };
  });
}

const publicIdSchema = z.string().refine(isPublicId, key("friends.badCode"));

const memoSchema = z.object({ friend: publicIdSchema, memo: friendMemo });

/** 이웃에게 붙인 메모를 바꾼다. 빈 글이면 지운다 */
export async function saveFriendMemo(input: unknown): Promise<ActionResult> {
  return asOwner(memoSchema, input, async (owner, { friend, memo }) => {
    const done = await (await getRepository()).setFriendMemo(owner.id, friend, memo);
    if (!done) return { ok: false, message: (await getT())("friends.gone") };
    refresh(); // 미리 받아 둔 이웃의 책장에도 새 메모가 나오게 한다
    return { ok: true };
  });
}

/** 목록에서 뺀다. 이미 빠졌어도 결과가 같으므로 성공으로 본다 */
export async function removeFriend(input: unknown): Promise<ActionResult> {
  return asOwner(publicIdSchema, input, async (owner, friend) => {
    await (await getRepository()).removeFriend(owner.id, friend);
    refresh();
    return { ok: true };
  });
}
