"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BackFromShelf } from "@/components/BackFromShelf";
import { myShelf } from "@/components/leave-shelf";
import { LoadingIndicator } from "@/components/Loading";
import { TitledYears } from "@/components/TitledYears";
import { useT } from "@/i18n/client";
import { barTitle } from "./bar-button";
import styles from "./bookshelf.module.css";
import { LibrarySkeleton } from "./LibrarySkeleton";

/** 책이 설 자리의 가운데 */
export const shelfIndicator = "pointer-events-none grid place-items-center min-[840px]:[--indicator:64px]";

/**
 * 책장을 기다리는 화면. 내 책장이면 화면 이름이, 이웃의 책장이면 뒤로 가기가 책장이 뜬 뒤와 같은 자리에 먼저 선다.
 * 다른 화면에서 눌러 왔으면 누구의 책장인지 이미 알고, 주소로 곧장 열었으면 서버가 알려 준다(children)
 */
export function ShelfLoading({ children }: { children: ReactNode }) {
  const [mine] = useState(myShelf);
  if (mine === undefined) return <Frame head={children} />;
  return <Known mine={mine} />;
}

function Known({ mine }: { mine: string | null }) {
  const pathname = usePathname();
  const library = useSearchParams().get("view") === "library";
  return (
    <Frame
      head={
        pathname === `/s/${mine}` ? (
          <MyShelfTitle library={library} />
        ) : (
          <div className={styles.lead}>
            <BackFromShelf signedIn={mine !== null} />
          </div>
        )
      }
      library={library}
    />
  );
}

export function MyShelfTitle({ library }: { library: boolean }) {
  const t = useT();
  if (library) return <h1 className={barTitle}>{t("nav.library")}</h1>;
  return <TitledYears title={t("nav.stand")} />;
}

function Frame({ head, library = false }: { head: ReactNode; library?: boolean }) {
  const t = useT();
  return (
    <main className="relative flex-1 overflow-hidden" aria-busy>
      <div className={styles.bar}>{head}</div>
      {library ? (
        <div className={styles.underBar}>
          <p className="sr-only">{t("library.loading")}</p>
          <div className="mx-auto max-w-4xl px-4">
            <LibrarySkeleton />
          </div>
        </div>
      ) : (
        <div className={`${styles.stage} ${shelfIndicator}`}>
          <LoadingIndicator label={t("shelf.loading")} />
        </div>
      )}
    </main>
  );
}
