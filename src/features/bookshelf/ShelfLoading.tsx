"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LoadingIndicator } from "@/components/Loading";
import { myShelf } from "@/components/my-shelf";
import { TitledYears } from "@/components/TitledYears";
import { useT } from "@/i18n/client";
import { barTitle } from "./bar-button";
import styles from "./bookshelf.module.css";
import { LibrarySkeleton } from "./LibrarySkeleton";

/** 책이 설 자리의 가운데 */
export const shelfIndicator = "pointer-events-none grid place-items-center min-[840px]:[--indicator:64px]";

/**
 * 책장을 기다리는 화면. 화면 이름이 책장이 뜬 뒤와 같은 자리에 먼저 선다.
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
    <Frame head={<ShelfTitle isOwner={pathname === `/s/${mine}`} library={library} />} library={library} />
  );
}

/** 남의 책장은 서재를 볼 때도 화면 이름이 "공개 독서기록부"다(StandScreen.tsx) */
export function ShelfTitle({ isOwner, library }: { isOwner: boolean; library: boolean }) {
  const t = useT();
  if (!library) return <TitledYears title={t(isOwner ? "nav.stand" : "shelf.public")} />;
  if (isOwner) return <h1 className={barTitle}>{t("nav.library")}</h1>;
  return (
    <>
      <h1 className="sr-only">{t("shelf.public")}</h1>
      <h2 className={barTitle}>{t("nav.libraryPublic")}</h2>
    </>
  );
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
