"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT();
  return (
    <main
      data-dead-end
      className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-bold">{t("error.screen")}</h1>
      <Button variant="outline" onClick={reset}>
        {t("common.retry")}
      </Button>
    </main>
  );
}
