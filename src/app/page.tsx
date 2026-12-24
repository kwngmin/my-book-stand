import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/auth/viewer";

/** 내 책장으로 보낸다. 로그인하지 않았으면 로그인 화면으로 */
export default function Home() {
  return (
    <Suspense>
      <GoToShelf />
    </Suspense>
  );
}

async function GoToShelf(): Promise<never> {
  const viewer = await getViewer();
  redirect(viewer ? `/s/${viewer.publicId}` : "/login");
}
