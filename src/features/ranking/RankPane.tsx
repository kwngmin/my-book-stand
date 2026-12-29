"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useRef, useTransition, type ReactNode } from "react";
import { TitledYears } from "@/components/TitledYears";
import { untuck } from "@/components/tuck-bar";
import { YearBar } from "@/components/YearBar";
import { YearSelect } from "@/components/YearSelect";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { RankSkeleton } from "./RankSkeleton";

/** 제목 줄의 연도 고르기와 그 아래의 순위. 새 순위가 200ms 안에 오지 않으면 스켈레톤으로 바뀐다 */
export function RankPane({ years, year, children }: { years: number[]; year: number; children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [selected, setSelected] = useOptimistic(year);
  const barRef = useRef<HTMLDivElement>(null);
  const select = (next: number) => {
    if (next === selected) return;
    untuck(barRef.current);
    start(() => {
      setSelected(next);
      router.replace(`/rank?year=${next}`, { scroll: false });
    });
  };
  return (
    <>
      <div ref={barRef} data-bar data-cover data-slide="full" className={bars.bar}>
        <TitledYears title={t("nav.awards")}>
          <YearSelect years={years} selected={selected} onSelect={select} />
        </TitledYears>
      </div>
      <div
        aria-busy={pending}
        className={cn(
          "absolute inset-0",
          pending && "pointer-events-none opacity-0 transition-opacity delay-200 duration-150",
        )}
      >
        {children}
      </div>
      {pending && (
        <div
          data-years
          data-slide="half"
          className={cn(bars.underBar, "pointer-events-none overflow-hidden")}
        >
          <p role="status" className="sr-only">
            {t("awards.loading")}
          </p>
          <RankSkeleton />
        </div>
      )}
      <YearBar years={years} selected={selected} onSelect={select} />
    </>
  );
}
