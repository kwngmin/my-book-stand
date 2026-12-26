"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { YearSelect } from "@/components/YearSelect";
import { useT } from "@/i18n/client";

/** 순위의 연도 고르기. 책장 위의 연도 버튼과 같다. 새 순위가 올 때까지 지금 순위를 그대로 둔다 */
export function RankYears({ years, year, from }: { years: number[]; year: number; from: string | null }) {
  const t = useT();
  const router = useRouter();
  const [, start] = useTransition();
  const [selected, setSelected] = useOptimistic(year);
  const hrefOf = (y: number) => `/rank?year=${y}${from ? `&from=${from}` : ""}`;
  return (
    <div role="group" aria-label={t("year.title")} className="flex h-full items-center">
      <YearSelect
        years={years}
        selected={selected}
        onSelect={(y) =>
          start(() => {
            setSelected(y);
            router.replace(hrefOf(y), { scroll: false });
          })
        }
      />
    </div>
  );
}
