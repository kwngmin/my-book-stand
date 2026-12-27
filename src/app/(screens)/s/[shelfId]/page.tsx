import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SeenBy } from "@/components/ScreenBar";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import { ShelfLoading, ShelfTitle } from "@/features/bookshelf/ShelfLoading";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("shelf.title") });

type Props = PageProps<"/s/[shelfId]">;

export default function ShelfPage(props: Props) {
  return (
    <Suspense
      fallback={
        <ShelfLoading>
          <Suspense>
            <HeadWhileLoading {...props} />
          </Suspense>
        </ShelfLoading>
      }
    >
      <Shelf {...props} />
    </Suspense>
  );
}

/** 화면 이름은 책장보다 먼저 보낸다 */
async function HeadWhileLoading({ searchParams }: Props) {
  return <ShelfTitle library={(await searchParams).view === "library"} />;
}

/**
 * 본인에게만 보인다. 남의 주소인지 없는 주소인지는 저장소에서 찾아보지도 않는다.
 * 그래서 두 경우의 응답과 걸리는 시간이 같다
 */
async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query, viewer] = await Promise.all([params, searchParams, getViewer()]);
  if (!viewer) redirect("/login");
  if (viewer.publicId !== shelfId) notFound();

  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const { years, counts, first } = await loadShelfYears(viewer);
  const asked = Number(query.year);
  const thisYear = currentYear();
  // 책이 없는 해도 볼 수 있다. 보기만 해서는 책장에 남지 않는다
  const canOpen = Number.isInteger(asked) && asked >= MIN_YEAR && asked <= thisYear;
  const year = canOpen ? asked : first;
  const initial = await loadShelfYear(viewer.id, year);

  return (
    <>
      <SeenBy publicId={viewer.publicId} />
      <StandScreen
        key={viewer.publicId}
        shelfId={viewer.publicId}
        years={years}
        counts={counts}
        currentYear={thisYear}
        initial={initial}
        initialView={query.view === "list" || query.view === "library" ? query.view : "flow"}
        demo={usesDemoBooks()}
      />
    </>
  );
}
