import { SourceNote } from "./SourceNote";
import styles from "./toolbar.module.css";

/** 이용자가 의견을 보낼 곳. 누구에게나 보인다 */
const CONTACT_EMAIL = "kwngmink@gmail.com";

/** 책 정보의 출처와 문의하기 */
export function PageNote({ demo }: { demo: boolean }) {
  return (
    <footer className={styles.note}>
      <SourceNote demo={demo} className="text-[length:inherit] leading-[inherit]" />
      <a href={`mailto:${CONTACT_EMAIL}`}>문의하기</a>
    </footer>
  );
}
