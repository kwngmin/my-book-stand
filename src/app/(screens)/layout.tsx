import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { AppBar } from "@/components/AppBar";
import { Navigation } from "@/components/Navigation";
import { PageNote } from "@/components/PageNote";
import { Screen } from "@/components/Screen";
import { ScreenBar, ScreenBarProvider } from "@/components/ScreenBar";
import styles from "@/components/navigation.module.css";
import { nicknameOf } from "@/features/account/nickname";
import { AddBooks } from "@/features/book-search/AddBooks";
import { AddBooksProvider } from "@/features/book-search/AddBooksProvider";
import { loadMyYears } from "@/features/bookshelf/shelf-data";
import { getScreenViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";

/** 독서기록부 · 내 서재 · 어워드 · 더 보기의 공통 틀. 화면을 오가도 앱바와 내비게이션, 책 추가, 출처(더 보기에는 없다)는 그대로 둔다 */
export default function ScreensLayout({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <div data-frame className={styles.frame}>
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
        <Navigation viewerShelf={shelf?.viewer.publicId ?? null} />
      </div>
    </>
  );
}
