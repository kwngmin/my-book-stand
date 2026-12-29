"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { useExport } from "./use-export";

const half = "h-auto min-h-[48px] min-w-0 flex-1 bg-clip-border px-2 py-2 text-base whitespace-normal";

/**
 * 프로필 메뉴의 맨 위에 두는 내려받기 묶음. 버튼과 그 아래의 한 줄이다. 그 줄은 무엇이 담기는지 적어 두었다가, 누르면 진행과 결과로
 * 바뀐다. 다시 열면 처음 글로 돌아온다(use-export.ts). 어느 때에도 높이가 같아 아래의 항목이 움직이지 않는다
 */
export function ExportSection({
  task: { state, busy, run },
  className,
}: {
  task: ReturnType<typeof useExport>;
  className?: string;
}) {
  const t = useT();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { step } = state;
  const again = step === "unnamed" || step === "offline" || step === "failed";
  const line = {
    idle: t("export.about"),
    loading: t("common.loading"),
    naming: state.step === "naming" ? t("export.naming", { done: state.done, total: state.total }) : "",
    making: t("export.making"),
    done: t("export.done"),
    empty: t("export.empty"),
    unnamed: state.step === "unnamed" ? t("export.unnamed", { count: state.count }) : "",
    offline: t("error.offline"),
    failed: t("error.failed"),
  }[step];

  return (
    <section aria-label={t("profile.export")} className={className}>
      <div className="flex gap-2">
        {/* 꺼진 동안에도 초점을 잃지 않는다 */}
        <Button ref={buttonRef} className={half} focusableWhenDisabled busy={busy} onClick={() => run(false)}>
          {again ? t("common.retry") : t("export.button")}
        </Button>
        {step === "unnamed" && (
          <Button
            variant="tonal"
            className={half}
            onClick={() => {
              buttonRef.current?.focus(); // 이 버튼은 곧 사라져 초점을 잃는다
              void run(true);
            }}
          >
            {t("export.withIsbn")}
          </Button>
        )}
      </div>
      {/* 바뀐 글은 낭독기도 읽는다 */}
      <p
        role="status"
        className={cn(
          "mt-2 text-center text-[0.8125rem] leading-5 text-muted-foreground tabular-nums",
          again && "text-destructive",
        )}
      >
        {line}
      </p>
    </section>
  );
}
