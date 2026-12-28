"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import type { ExportFile } from "./download";
import type { ExportRecords } from "./types";

type State =
  | { step: "idle" | "loading" | "empty" | "making" | "done" | "offline" | "failed" }
  | { step: "naming"; done: number; total: number }
  | { step: "unnamed"; count: number };

/** 연 동안 받아 둔 것. 다시 시도할 때 처음부터 묻지 않는다 */
class Received {
  readonly stop = new AbortController();
  readonly names = new Map<string, string>();
  records: ExportRecords | null = null;
  file: ExportFile | null = null;
}

/**
 * 엑셀 파일 내려받기의 진행. 메뉴가 열려 있는 동안만 하고, 닫기 시작하면 내려가기를 기다리지 않고 요청을 멈춘다.
 * 다시 열면 처음부터다. 메뉴와 시트가 서로 바뀌어도 이어지게 그 바깥에 둔다
 */
export function useExport(open: boolean, shelfId: string | undefined) {
  const t = useT();
  const [state, setState] = useState<State>({ step: "idle" });
  // 닫히는 동안에는 마지막 모습 그대로 두고, 열 때 처음으로 돌린다
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setState({ step: "idle" });
  }
  const received = useRef<Received | null>(null);
  useEffect(() => {
    if (!open) return;
    const mine = (received.current = new Received());
    return () => mine.stop.abort();
  }, [open]);

  const { step } = state;
  const busy = step === "loading" || step === "naming" || step === "making";

  const run = async (withIsbn: boolean) => {
    const mine = received.current;
    if (!mine || !shelfId || busy) return;
    const { names, stop } = mine;
    const { signal } = stop;
    const show = (next: State) => !signal.aborted && setState(next);
    // 누른 그 순간부터 하는 중이다. 만드는 코드를 받는 동안에도 닫히거나 두 번 눌리지 않는다
    if (!mine.file) show({ step: "loading" });
    try {
      const { fetchRecords, fillNames, makeFile, saveFile } = await import("./download");
      if (signal.aborted) return;
      if (mine.file) return saveFile(mine.file);
      if (!withIsbn || !mine.records) {
        const found = (mine.records = await fetchRecords(shelfId, signal));
        const total = found.library.length;
        if (total === 0) return show({ step: "empty" });
        const unnamed = () => found.library.filter((isbn13) => !names.has(isbn13)).length;
        const progress = () => show({ step: "naming", done: total - unnamed(), total });
        progress();
        await fillNames(shelfId, found.library, names, signal, progress);
        const count = unnamed();
        if (count > 0) return show({ step: "unnamed", count });
      }
      show({ step: "making" });
      const made = await makeFile(mine.records, names, {
        service: t("app.name"),
        library: t("nav.library"),
        book: t("export.book"),
        rating: t("export.rating"),
        memo: t("memo.title"),
      });
      if (signal.aborted) return;
      mine.file = made;
      saveFile(made);
      show({ step: "done" });
    } catch (error) {
      // 연결이 끊기면 TypeError, 서버의 오류 응답이면 그 밖의 Error 다
      show({ step: error instanceof TypeError ? "offline" : "failed" });
    }
  };

  return { state, busy, run };
}
