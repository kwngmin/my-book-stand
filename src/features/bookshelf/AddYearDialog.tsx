"use client";

import { useState, useTransition } from "react";
import { ProgressIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addYear } from "./actions";
import { MIN_YEAR } from "./limits";
import type { ShelfYear } from "./types";

interface AddYearDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 이미 책장에 있는 연도 */
  years: readonly number[];
  currentYear: number;
  onAdded: (shelf: ShelfYear) => void;
}

/** 아직 책장에 없는 연도를 골라 추가한다 */
export function AddYearDialog(props: AddYearDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="top-[calc(1rem+env(safe-area-inset-top))] translate-y-0">
        <DialogHeader>
          <DialogTitle>연도 추가</DialogTitle>
          <DialogDescription>책장에 새로 둘 연도를 고릅니다</DialogDescription>
        </DialogHeader>
        <AddYearForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddYearForm({ years, currentYear, onOpenChange, onAdded }: AddYearDialogProps) {
  // 추가한 뒤 창이 닫히는 동안 고른 연도가 목록에서 사라지지 않게 처음 것을 붙든다
  const [missing] = useState(() =>
    Array.from({ length: currentYear - MIN_YEAR + 1 }, (_, i) => currentYear - i).filter(
      (year) => !years.includes(year),
    ),
  );
  const [year, setYear] = useState(missing[0]);
  const [message, setMessage] = useState("");
  const [adding, start] = useTransition();

  if (year === undefined) return <p>더 추가할 연도가 없습니다</p>;

  const add = () => {
    setMessage("");
    start(async () => {
      const result = await addYear({ year }).catch(() => null);
      if (result?.ok) {
        onOpenChange(false);
        onAdded(result.shelf);
      } else setMessage(result?.message ?? "연결이 끊겼습니다. 다시 시도해 주세요");
    });
  };

  return (
    <>
      <div className="flex gap-2">
        <select
          aria-label="추가할 연도"
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
          className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base sm:text-sm"
        >
          {missing.map((y) => (
            <option key={y} value={y}>
              {y}년
            </option>
          ))}
        </select>
        <Button className="h-10 px-4" onClick={add} disabled={adding}>
          {adding && <ProgressIcon onLight className="animate-spin" />}
          추가하기
        </Button>
      </div>
      {message && (
        <p role="alert" className="text-destructive">
          {message}
        </p>
      )}
    </>
  );
}
