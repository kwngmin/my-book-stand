import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { T } from "@/i18n/client";
import { cn } from "@/lib/utils";

export default function NoticeNotFound() {
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-xl font-bold">
        <T k="support.missing" />
      </h1>
      <Link href="/support" className={cn(buttonVariants({ variant: "tonal" }), "h-12 px-5")}>
        <T k="profile.support" />
      </Link>
    </main>
  );
}
