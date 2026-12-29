"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { SourceNote } from "./SourceNote";
import styles from "./navigation.module.css";

/**
 * 책 정보의 출처. 더 보기에 딸린 화면((screens)/(more))에는 책 정보가 없어 두지 않는다.
 * 떠난 화면은 가려진 채 DOM 에 남으므로 DOM 이 아니라 지금 고른 화면으로 정한다. 화면과 같은 커밋에서 나타나고 사라진다
 */
export function PageNote({ demo }: { demo: boolean }) {
  if (useSelectedLayoutSegment() === "(more)") return null;
  return (
    <footer data-slide="half" className={`beside-rail ${styles.note}`}>
      <SourceNote demo={demo} className="text-[length:inherit] text-inherit leading-[inherit]" />
    </footer>
  );
}
