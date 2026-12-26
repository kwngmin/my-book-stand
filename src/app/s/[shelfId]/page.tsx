import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DockFrame } from "@/components/Dock";
import { Screen } from "@/components/Screen";
import { currentYear } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

export const metadata: Metadata = { title: "책장" };

type Props = PageProps<"/s/[shelfId]">;

export default function ShelfPage(props: Props) {
  return (
    <Screen>
      <Suspense fallback={<ShelfFallback />}>
        <Shelf {...props} />
      </Suspense>
    </Screen>
  );
}

function ShelfFallback() {
  return (
    <>
      <div className="h-14 shrink-0" />
      <main className="flex-1" aria-busy>
        <p className="sr-only">책장을 불러오는 중</p>
      </main>
      <DockFrame label="책장 메뉴" />
    </>
  );
}

async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query, viewer] = await Promise.all([params, searchParams, getViewer()]);
  const owner = isPublicId(shelfId) ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!owner) notFound();

  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const isOwner = viewer?.id === owner.id;
  const thisYear = currentYear();
  const years = await loadShelfYears(owner.id);
  const asked = Number(query.year);
  // 주소에 연도가 없으면 책이 있는 가장 최근 연도를 연다
  const year = years.includes(asked) ? asked : (years[0] ?? thisYear);
  // 첫 책을 꽂기 전에는 비어 있는 올해를 보여 준다
  const shownYears = years.length > 0 ? years : [year];
  const viewerHref = viewer ? `/s/${viewer.publicId}` : null;

  return (
    <StandScreen
      key={`${owner.publicId}-${isOwner}`}
      shelfId={owner.publicId}
      years={shownYears}
      currentYear={thisYear}
      initial={await loadShelfYear(owner.id, year, isOwner)}
      initialScreen={query.view === "list" || query.view === "library" ? query.view : "flow"}
      isOwner={isOwner}
      viewerHref={viewerHref}
      demo={usesDemoBooks()}
    />
  );
}
