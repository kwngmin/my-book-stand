import "server-only";
import { nicknameOf } from "@/features/account/nickname";
import styles from "@/features/bookshelf/bookshelf.module.css";
import { getRepository } from "@/lib/repository";
import type { Friend } from "@/lib/repository/types";
import { FriendName } from "./FriendName";

/** 보는 사람이 저장한 이웃인지. 읽지 못해도 책장은 보여야 하므로 없는 것으로 본다 */
export const findFriendOf = async (viewerId: string, ownerId: string): Promise<Friend | null> => {
  try {
    return await (await getRepository()).findFriend(viewerId, ownerId);
  } catch (error) {
    console.error(error);
    return null;
  }
};

/** 이웃의 책장에서 뒤로 가기 버튼 안에 나오는 이름과 메모. 저장한 사람의 화면에만 그린다. 책은 이것을 기다리지 않는다 */
export async function FriendTag({ friend }: { friend: Promise<Friend | null> }) {
  const found = await friend;
  if (!found) return null;
  return (
    <span data-friend className={styles.friend}>
      <FriendName nickname={nicknameOf(found)} memo={found.memo} />
    </span>
  );
}
