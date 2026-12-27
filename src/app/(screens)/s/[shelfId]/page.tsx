import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SeenBy } from "@/components/ScreenBar";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import { ShelfLoading, ShelfTitle } from "@/features/bookshelf/ShelfLoading";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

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

/** 보는 사람은 책장보다 먼저 알 수 있다. 화면 이름을 먼저 보낸다 */
async function HeadWhileLoading({ params, searchParams }: Props) {
  const [{ shelfId }, { view }, viewer] = await Promise.all([params, searchParams, getViewer()]);
  return <ShelfTitle isOwner={viewer?.publicId === shelfId} library={view === "library"} />;
}

async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query, viewer] = await Promise.all([params, searchParams, getViewer()]);
  const owner = isPublicId(shelfId) ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!owner) notFound();

  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const isOwner = viewer?.id === owner.id;
  const { years, counts, first } = await loadShelfYears(owner, isOwner);
  const asked = Number(query.year);
  const thisYear = currentYear();
  // 주인은 책이 없는 해도 볼 수 있다. 보기만 해서는 책장에 남지 않는다
  const canOpen = isOwner
    ? Number.isInteger(asked) && asked >= MIN_YEAR && asked <= thisYear
    : years.includes(asked);
  const year = canOpen ? asked : first;
  const initial = await loadShelfYear(owner.id, year, isOwner);

  return (
    <>
      <SeenBy publicId={viewer?.publicId ?? null} />
      <StandScreen
        key={`${owner.publicId}-${isOwner}`}
        shelfId={owner.publicId}
        years={years}
        counts={counts}
        currentYear={thisYear}
        initial={initial}
        initialView={query.view === "list" || query.view === "library" ? query.view : "flow"}
        isOwner={isOwner}
        demo={usesDemoBooks()}
      />
    </>
  );
}
