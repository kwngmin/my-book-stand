import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { T } from "@/i18n/client";

export default function NotFound() {
  return (
    <main
      data-dead-end
      className="grid min-h-dvh flex-1 place-content-center justify-items-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-bold">
        <T k="error.notFound" />
      </h1>
      <p className="text-sm text-muted-foreground">
        <T k="error.notFoundWhy" />
      </p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        <T k="error.toStart" />
      </Link>
    </main>
  );
}
