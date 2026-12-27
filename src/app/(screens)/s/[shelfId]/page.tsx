import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/BackFromShelf";
import { SeenBy } from "@/components/ScreenBar";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import styles from "@/features/bookshelf/bookshelf.module.css";
import { MyShelfTitle, ShelfLoading } from "@/features/bookshelf/ShelfLoading";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { findSavedFriend } from "@/features/friends/find-friend";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("shelf.title") });

type Props = PageProps<"/s/[shelfId]">;

/** 책장이 다 준비되고도 이웃의 이름이 오지 않으면 이만큼만(ms) 더 기다린다 */
const NAME_GRACE = 150;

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

/** 보는 사람은 책장보다 먼저 알 수 있다. 내 책장이면 화면 이름을, 이웃의 책장이면 뒤로 가기를 먼저 보낸다 */
async function HeadWhileLoading({ params, searchParams }: Props) {
  const [{ shelfId }, { view }, viewer] = await Promise.all([params, searchParams, getViewer()]);
  if (viewer?.publicId === shelfId) return <MyShelfTitle library={view === "library"} />;
  return (
    <div className={styles.lead}>
      <BackLink signedIn={viewer !== null} />
    </div>
  );
}

async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query, viewer] = await Promise.all([params, searchParams, getViewer()]);
  const owner = isPublicId(shelfId) ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!owner) notFound();

  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const isOwner = viewer?.id === owner.id;
  // 내가 저장한 이웃인지 책장과 함께 묻는다. 이름과 메모는 이 요청을 보낸 사람의 응답에만 담긴다
  const asking = viewer && !isOwner ? findSavedFriend(viewer.id, owner.id) : null;
  const { years, counts, first } = await loadShelfYears(owner, isOwner);
  const asked = Number(query.year);
  const thisYear = currentYear();
  // 주인은 책이 없는 해도 볼 수 있다. 보기만 해서는 책장에 남지 않는다
  const canOpen = isOwner
    ? Number.isInteger(asked) && asked >= MIN_YEAR && asked <= thisYear
    : years.includes(asked);
  const year = canOpen ? asked : first;
  const initial = await loadShelfYear(owner.id, year, isOwner);
  // 이름이 책장보다 늦게 오면 옆의 연도 버튼이 밀린다. 책장과 함께 보내고, 너무 늦으면 이름 없이 보인다
  const friend =
    asking && (await Promise.race([asking, new Promise<null>((end) => setTimeout(end, NAME_GRACE, null))]));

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
        signedIn={viewer !== null}
        friend={friend}
        demo={usesDemoBooks()}
      />
    </>
  );
}
