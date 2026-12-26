import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main
      data-dead-end
      className="grid min-h-dvh flex-1 place-content-center justify-items-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-bold">찾을 수 없는 책장입니다</h1>
      <p className="text-sm text-muted-foreground">주소가 틀렸거나 주인이 책장을 정리했습니다</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        처음으로
      </Link>
    </main>
  );
}
