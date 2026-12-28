import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { AppBar } from "@/components/AppBar";
import { PageNote } from "@/components/PageNote";
import { Screen } from "@/components/Screen";
import { ScreenBar, ScreenBarProvider } from "@/components/ScreenBar";
import { Toolbar } from "@/components/Toolbar";
import styles from "@/components/toolbar.module.css";
import { nicknameOf } from "@/features/account/nickname";
import { AddBooks } from "@/features/book-search/AddBooks";
import { AddBooksProvider } from "@/features/book-search/AddBooksProvider";
import { loadMyYears } from "@/features/bookshelf/shelf-data";
import { getScreenViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";

/** 독서기록부 · 내 서재 · 어워드 · 고객센터의 공통 틀. 화면을 오가도 앱바와 툴바, 책 꽂기, 출처는 그대로 둔다 */
export default function ScreensLayout({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <div className="relative flex min-h-(--screen-min) flex-1 flex-col">
        <AddBooksProvider>
          <ScreenBarProvider>
            <Suspense fallback={<AppBar />}>
              <Bar />
            </Suspense>
            {children}
          </ScreenBarProvider>
          <Suspense>
            <Fixtures />
          </Suspense>
        </AddBooksProvider>
      </div>
    </Screen>
  );
}

async function Bar() {
  await io(); // 보는 사람은 요청마다 읽는다. 캐시에 담지 않는다
  const viewer = await getScreenViewer();
  return (
    <ScreenBar
      viewer={
        viewer && {
          publicId: viewer.publicId,
          nickname: nicknameOf(viewer),
          provider: viewer.provider,
          joinedAt: viewer.createdAt,
        }
      }
    />
  );
}

async function Fixtures() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  const shelf = await loadMyYears();
  const demo = usesDemoBooks();
  return (
    <>
      <PageNote demo={demo} />
      <div className={styles.dock}>
        <Toolbar viewerShelf={shelf?.viewer.publicId ?? null} />
        {shelf && (
          <AddBooks
            key={shelf.viewer.publicId}
            shelfId={shelf.viewer.publicId}
            years={shelf.years}
            counts={shelf.counts}
            first={shelf.first}
            demo={demo}
          />
        )}
      </div>
    </>
  );
}
