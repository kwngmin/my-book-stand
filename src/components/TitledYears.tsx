import type { ReactNode } from "react";
import styles from "./titled-years.module.css";

/** 앱바 아래 줄의 왼쪽. 화면 이름과 바로 옆의 연도 버튼. 독서기록부와 어워드가 함께 써서 자리와 크기가 같다 */
export function TitledYears({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </div>
  );
}
