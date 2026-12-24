"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { YearBar } from "@/components/YearBar";

/** 순위의 연도 고르기. 새 순위가 올 때까지 지금 순위를 그대로 둔다 */
export function RankYears({ years, year }: { years: number[]; year: number }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [selected, setSelected] = useOptimistic(year);
  return (
    <YearBar
      years={years}
      selected={selected}
      onIntent={(y) => router.prefetch(`/rank?year=${y}`)}
      onSelect={(y) =>
        start(() => {
          setSelected(y);
          router.replace(`/rank?year=${y}`, { scroll: false });
        })
      }
    />
  );
}
