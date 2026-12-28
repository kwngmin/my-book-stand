import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SeenBy } from "@/components/ScreenBar";
import { loadShelfScreen, toShelfYear } from "@/features/bookshelf/shelf-data";
import { ShelfLoading, ShelfTitle } from "@/features/bookshelf/ShelfLoading";
import { StandScreen } from "@/features/bookshelf/StandScreen";
import { getT } from "@/i18n/server";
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

/** 본인에게만 보인다 */
async function Shelf({ params, searchParams }: Props) {
  const [{ shelfId }, query] = await Promise.all([params, searchParams]);
  const screen = await loadShelfScreen(shelfId, Number(query.year));
  if (!screen) redirect("/login");
  if (!screen.mine) notFound();
  const { years, counts, thisYear, year, entries } = screen;

  return (
    <>
      <SeenBy publicId={shelfId} />
      <StandScreen
        key={shelfId}
        shelfId={shelfId}
        years={years}
        counts={counts}
        currentYear={thisYear}
        initial={await toShelfYear(year, entries)}
        initialView={query.view === "list" || query.view === "library" ? query.view : "flow"}
        demo={usesDemoBooks()}
      />
    </>
  );
}
