"use client";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** 예스24 약관에 따른 출처 표기. 책 정보가 보이는 화면마다 둔다 */
export function SourceNote({ demo, className }: { demo: boolean; className?: string }) {
  const t = useT();
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {demo ? (
        t("store.demo")
      ) : (
        <>
          {t.rich("store.source", {
            store: (
              <a
                href="https://www.yes24.com"
                target="_blank"
                rel="noopener noreferrer"
                className="-mx-1.5 -my-1 inline-block px-1.5 py-1 underline underline-offset-2"
              >
                {t("store.yes24")}
              </a>
            ),
          })}
        </>
      )}
    </p>
  );
}
