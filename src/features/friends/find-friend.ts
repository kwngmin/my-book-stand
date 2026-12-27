import "server-only";
import { nicknameOf } from "@/features/account/nickname";
import { getRepository } from "@/lib/repository";

/** 이웃의 이름과 내가 붙인 메모. 저장한 사람의 응답에만 담는다. 닉네임이 없으면 null */
export interface SavedFriend {
  nickname: string | null;
  memo: string | null;
}

/** 보는 사람이 저장한 이웃인지. 읽지 못해도 책장은 보여야 하므로 없는 것으로 본다 */
export async function findSavedFriend(viewerId: string, ownerId: string): Promise<SavedFriend | null> {
  try {
    const friend = await (await getRepository()).findFriend(viewerId, ownerId);
    return friend && { nickname: nicknameOf(friend), memo: friend.memo };
  } catch (error) {
    console.error(error);
    return null;
  }
}
