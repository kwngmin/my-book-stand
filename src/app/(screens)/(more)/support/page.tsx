import type { Metadata } from "next";
import styles from "@/features/more/more.module.css";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("nav.more"),
});

/** 더 보기의 첫 화면. 목록은 틀(layout.tsx)에 있고, 두 열이면 고르기 전의 옆 열에 안내만 둔다 */
export default function SupportPage() {
  return (
    <p className={styles.unchosen}>
      <T k="support.choose" />
    </p>
  );
}
