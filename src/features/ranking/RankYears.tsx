"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { YearBar } from "@/components/YearBar";

/** 순위의 연도 고르기. 새 순위가 올 때까지 지금 순위를 그대로 둔다 */
export function RankYears({ years, year, from }: { years: number[]; year: number; from: string | null }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [selected, setSelected] = useOptimistic(year);
  const hrefOf = (y: number) => `/rank?year=${y}${from ? `&from=${from}` : ""}`;
  return (
    <YearBar
      years={years}
      selected={selected}
      onIntent={(y) => router.prefetch(hrefOf(y))}
      onSelect={(y) =>
        start(() => {
          setSelected(y);
          router.replace(hrefOf(y), { scroll: false });
        })
      }
    />
  );
}
