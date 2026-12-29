import { SourceNote } from "./SourceNote";
import styles from "./navigation.module.css";

/** 책 정보의 출처 */
export function PageNote({ demo }: { demo: boolean }) {
  return (
    <footer data-slide="half" className={`beside-rail ${styles.note}`}>
      <SourceNote demo={demo} className="text-[length:inherit] text-inherit leading-[inherit]" />
    </footer>
  );
}
