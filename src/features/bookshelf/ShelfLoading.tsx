"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LoadingIndicator } from "@/components/Loading";
import { myShelf } from "@/components/my-shelf";
import { TitledYears } from "@/components/TitledYears";
import { YearBarSkeleton } from "@/components/YearBar";
import { useT } from "@/i18n/client";
import { barTitle } from "./bar-button";
import styles from "./bookshelf.module.css";
import { LibrarySkeleton } from "./LibrarySkeleton";

/** 책이 설 자리의 가운데 */
export const shelfIndicator = "pointer-events-none grid place-items-center min-[840px]:[--indicator:64px]";

/**
 * 책장을 기다리는 화면. 화면 이름이 책장이 뜬 뒤와 같은 자리에 먼저 선다.
 * 다른 화면에서 눌러 왔으면 주소를 바로 읽고, 주소로 곧장 열었으면 서버가 이름을 알려 준다(children)
 */
export function ShelfLoading({ children }: { children: ReactNode }) {
  const [direct] = useState(() => myShelf() === undefined);
  return direct ? <Frame head={children} /> : <Known />;
}

function Known() {
  const library = useSearchParams().get("view") === "library";
  return <Frame head={<ShelfTitle library={library} />} library={library} />;
}

export function ShelfTitle({ library }: { library: boolean }) {
  const t = useT();
  if (library) return <h1 className={barTitle}>{t("nav.library")}</h1>;
  return <TitledYears title={t("nav.stand")} />;
}

function Frame({ head, library = false }: { head: ReactNode; library?: boolean }) {
  const t = useT();
  return (
    <main className="relative flex-1 overflow-hidden" aria-busy>
      <div data-slide="full" className={styles.bar}>
        {head}
      </div>
      {library ? (
        <div className={styles.underBar}>
          <p className="sr-only">{t("library.loading")}</p>
          <div data-slide="half" className="mx-auto max-w-4xl px-4">
            <LibrarySkeleton />
          </div>
        </div>
      ) : (
        <>
          <div data-slide="half" className={`${styles.stage} ${shelfIndicator}`}>
            <LoadingIndicator label={t("shelf.loading")} />
          </div>
          <YearBarSkeleton />
        </>
      )}
    </main>
  );
}
