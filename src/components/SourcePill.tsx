import { SourceNote } from "./SourceNote";
import styles from "./source-pill.module.css";

/** 목록 위에 떠 있는 출처 알약. 링크만 눌리고 나머지는 뒤의 목록이 받는다. 자리는 둘레에서 정한다 */
export const SourcePill = ({ demo }: { demo: boolean }) => (
  <div className={styles.pill}>
    <SourceNote demo={demo} className="text-[length:inherit] text-inherit leading-[inherit]" />
  </div>
);
