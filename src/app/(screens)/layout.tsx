import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { PageNote } from "@/components/PageNote";
import { Screen } from "@/components/Screen";
import { Toolbar } from "@/components/Toolbar";
import styles from "@/components/toolbar.module.css";
import { AddBooks } from "@/features/book-search/AddBooks";
import { AddBooksProvider } from "@/features/book-search/AddBooksProvider";
import { loadShelfYears } from "@/features/bookshelf/shelf-data";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";

/** 한해책장 · 모든책장 · 둘러보기 · 어워드 · 고객센터의 공통 틀. 화면을 오가도 툴바와 책 꽂기, 출처는 그대로 둔다 */
export default function ScreensLayout({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <div className="relative flex min-h-(--screen-min) flex-1 flex-col">
        <AddBooksProvider>
          {children}
          <Suspense>
            <Fixtures />
          </Suspense>
        </AddBooksProvider>
      </div>
    </Screen>
  );
}

async function Fixtures() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  const viewer = await getViewer();
  const demo = usesDemoBooks();
  return (
    <>
      <PageNote demo={demo} />
      <div className={styles.dock}>
        <Toolbar viewerShelf={viewer?.publicId ?? null} />
        {viewer && (
          <AddBooks
            key={viewer.publicId}
            shelfId={viewer.publicId}
            years={(await loadShelfYears(viewer, true)).years}
            demo={demo}
          />
        )}
      </div>
    </>
  );
}
