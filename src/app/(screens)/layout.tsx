import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { PageNote } from "@/components/PageNote";
import { Screen } from "@/components/Screen";
import { Toolbar } from "@/components/Toolbar";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";

/** 홈 · 라이브러리 · 북 오브 더 이어의 공통 틀. 화면을 오가도 툴바와 출처는 그대로 둔다 */
export default function ScreensLayout({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <div className="relative flex min-h-(--screen-min) flex-1 flex-col">
        {children}
        <Suspense>
          <Fixtures />
        </Suspense>
      </div>
    </Screen>
  );
}

async function Fixtures() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  const viewer = await getViewer();
  return (
    <>
      <PageNote demo={usesDemoBooks()} />
      <Toolbar viewerShelf={viewer?.publicId ?? null} />
    </>
  );
}
