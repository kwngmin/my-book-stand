"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BackFromShelf } from "@/components/BackFromShelf";
import { myShelf } from "@/components/leave-shelf";
import { useT } from "@/i18n/client";
import styles from "./bookshelf.module.css";

/**
 * 책장을 기다리는 화면. 이웃의 책장이면 뒤로 가기가 책장이 뜬 뒤와 같은 자리에 먼저 서고, 바로 눌린다.
 * 다른 화면에서 눌러 왔으면 누구의 책장인지 이미 알고, 주소로 곧장 열었으면 서버가 알려 준다(children)
 */
export function ShelfLoading({ children }: { children: ReactNode }) {
  const t = useT();
  const pathname = usePathname();
  const [mine] = useState(myShelf);
  const asked = mine === undefined;
  return (
    <main className="relative flex-1" aria-busy>
      <p className="sr-only">{t("shelf.loading")}</p>
      <div className={styles.bar}>
        <div className={styles.lead}>
          {asked ? children : pathname !== `/s/${mine}` && <BackFromShelf signedIn={mine !== null} />}
        </div>
      </div>
    </main>
  );
}
