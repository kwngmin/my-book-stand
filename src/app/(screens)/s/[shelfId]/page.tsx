import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { ShelfBarFallback } from "@/components/BackFromShelf";
import { nicknameOf } from "@/features/account/nickname";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { findFriendOf, FriendTag } from "@/features/friends/FriendTag";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("shelf.title") });

type Props = PageProps<"/s/[shelfId]">;

export default function ShelfPage(props: Props) {
  return (
    <Suspense fallback={<ShelfFallback />}>
      <Shelf {...props} />
    </Suspense>
  );
}

function ShelfFallback() {
  return (
    <>
      <Suspense fallback={<AppBar />}>
        <ShelfBarFallback />
      </Suspense>
      <main className="flex-1" aria-busy>
        <p className="sr-only">
          <T k="shelf.loading" />
        </p>
      </main>
    </>
  );
}

async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query, viewer] = await Promise.all([params, searchParams, getViewer()]);
  const owner = isPublicId(shelfId) ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!owner) notFound();

  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const isOwner = viewer?.id === owner.id;
  // 내가 저장한 이웃인지 함께 묻되 책장은 기다리지 않는다. 이름과 메모는 이 요청을 보낸 사람의 응답에만 담긴다
  const friend = viewer && !isOwner ? findFriendOf(viewer.id, owner.id) : null;
  const { years, counts, first } = await loadShelfYears(owner, isOwner);
  const asked = Number(query.year);
  const thisYear = currentYear();
  // 주인은 책이 없는 해도 볼 수 있다. 보기만 해서는 책장에 남지 않는다
  const canOpen = isOwner
    ? Number.isInteger(asked) && asked >= MIN_YEAR && asked <= thisYear
    : years.includes(asked);
  const year = canOpen ? asked : first;
  const viewerHref = viewer ? `/s/${viewer.publicId}` : null;

  return (
    <StandScreen
      key={`${owner.publicId}-${isOwner}`}
      shelfId={owner.publicId}
      years={years}
      counts={counts}
      currentYear={thisYear}
      initial={await loadShelfYear(owner.id, year, isOwner)}
      initialView={query.view === "list" || query.view === "library" ? query.view : "flow"}
      isOwner={isOwner}
      viewerHref={viewerHref}
      viewer={viewer && { nickname: nicknameOf(viewer) }}
      friend={
        friend && (
          <Suspense>
            <FriendTag friend={friend} />
          </Suspense>
        )
      }
      demo={usesDemoBooks()}
    />
  );
}
