"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { useExport } from "./use-export";

const wide = "h-auto min-h-[48px] w-full bg-clip-border py-2 text-base whitespace-normal";

/** 프로필 메뉴의 맨 위에 두는 내려받기 묶음. 제목, 설명, 버튼, 진행 */
export function ExportSection({
  task: { state, busy, run },
  className,
}: {
  task: ReturnType<typeof useExport>;
  className?: string;
}) {
  const t = useT();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { step } = state;
  const again = step === "unnamed" || step === "offline" || step === "failed";
  const message = {
    idle: "",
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
    <section aria-labelledby={titleId} className={className}>
      <h3 id={titleId} className="font-heading text-base leading-6 font-medium">
        {t("profile.export")}
      </h3>
      <p className="mt-4 mb-4 text-muted-foreground">{t("export.about")}</p>
      {/* 꺼진 동안에도 초점을 잃지 않는다 */}
      <Button ref={buttonRef} className={wide} focusableWhenDisabled busy={busy} onClick={() => run(false)}>
        {again ? t("common.retry") : t("export.button")}
      </Button>
      <p role="status" className="sr-only">
        {message}
      </p>
      {/* 진행과 결과는 줄 수가 다를 수 있다. 자리를 따로 두어 한쪽이 접히는 만큼 다른 쪽이 열리게 한다 */}
      <Line text={busy ? message : ""} />
      <Line text={busy ? "" : message} bad={again} />
      <Fold open={step === "unnamed"}>
        <div className="pt-2">
          <Button
            variant="tonal"
            className={wide}
            onClick={() => {
              buttonRef.current?.focus(); // 이 버튼은 곧 접혀 초점을 잃는다
              void run(true);
            }}
          >
            {t("export.withIsbn")}
          </Button>
        </div>
      </Fold>
    </section>
  );
}

/** 상태 한 줄. 접히는 동안에도 마지막 글이 남아 있어야 높이가 한 번에 줄지 않는다 */
function Line({ text, bad = false }: { text: string; bad?: boolean }) {
  const [last, setLast] = useState({ text, bad });
  if (text && (text !== last.text || bad !== last.bad)) setLast({ text, bad });
  return (
    <Fold open={text !== ""}>
      <p
        aria-hidden
        data-export-status
        className={cn("pt-2 text-center text-balance tabular-nums", last.bad && "text-destructive")}
      >
        {last.text}
      </p>
    </Fold>
  );
}

/** 글이 나오거나 버튼이 늘 때 메뉴가 한 번에 커지지 않게 높이를 천천히 연다 */
const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => (
  <div
    inert={!open}
    className={cn(
      "grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none",
      open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
    )}
  >
    <div className="min-h-0 overflow-hidden">{children}</div>
  </div>
);
