import Link from "next/link";
import { Suspense } from "react";
import { SeenBy } from "@/components/ScreenBar";
import { buttonVariants } from "@/components/ui/button";
import { T } from "@/i18n/client";
import { getViewer } from "@/lib/auth/viewer";
import { cn } from "@/lib/utils";

/** 없는 주소와 남의 주소에 똑같이 보인다 */
export default function ShelfNotFound() {
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 p-6 text-center">
      <Suspense>
        <Seen />
      </Suspense>
      <h1 className="text-xl font-bold">
        <T k="error.notFound" />
      </h1>
      <p className="text-sm text-muted-foreground">
        <T k="error.notFoundWhy" />
      </p>
      {/* / 는 로그인한 사람을 제 독서기록부로 보낸다 */}
      <Link href="/" className={cn(buttonVariants({ variant: "tonal" }), "h-12 px-5")}>
        <T k="profile.myShelf" />
      </Link>
    </main>
  );
}

async function Seen() {
  return <SeenBy publicId={(await getViewer())?.publicId ?? null} />;
}
