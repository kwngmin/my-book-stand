"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { ExportFile } from "./download";
import type { ExportRecords } from "./types";

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
  /** 로그인한 본인의 책장. 서버가 한 번 더 확인한다 */
  shelfId: string;
}

/**
 * 내려받기. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 닫혀 있을 때도 늘 그려 둔다. 열린 채로 처음 만들면 올라오는 움직임 없이 나타난다
 */
export function ExportDialog({ open, onClose, finalFocus, shelfId }: ExportDialogProps) {
  const t = useT();
  const { visit, attach, grab } = useSheet(open, onClose);
  return (
    <Dialog key={visit} open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        ref={attach}
        finalFocus={finalFocus}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-3 px-0", sheetClass.fit)}
      >
        <SheetHead closeLabel={t("common.close")} onClose={onClose} onGrab={grab}>
          <DialogTitle className="pr-12 pl-4 leading-6 phone:pr-4">{t("profile.export")}</DialogTitle>
        </SheetHead>
        <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain px-4 py-1 [&:lang(ko)]:break-keep">
          <DialogDescription>{t("export.about")}</DialogDescription>
          <Download open={open} shelfId={shelfId} />
          <section className="grid gap-2 border-t pt-4">
            <h3 className="font-medium">{t("export.howTitle")}</h3>
            <ol className="grid list-decimal gap-1 pl-5 text-muted-foreground">
              <li>{t("export.howUpload")}</li>
              <li>{t("export.howOpen")}</li>
            </ol>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type State =
  | { step: "idle" | "loading" | "empty" | "making" | "done" | "offline" | "failed" }
  | { step: "naming"; done: number; total: number }
  | { step: "unnamed"; count: number };

const wide = "h-auto min-h-[48px] w-full py-2 text-base whitespace-normal";

/** 버튼과 그 아래의 진행. 창이 닫히면 사라지고, 다시 열면 처음부터다 */
function Download({ open, shelfId }: { open: boolean; shelfId: string }) {
  const t = useT();
  const [state, setState] = useState<State>({ step: "idle" });
  const { step } = state;
  const running = useRef<AbortController | null>(null);
  /** 받은 이름. 다시 시도할 때 처음부터 묻지 않는다 */
  const names = useRef(new Map<string, string>());
  const records = useRef<ExportRecords | null>(null);
  const file = useRef<ExportFile | null>(null);

  // 닫기 시작하면 내려가기를 기다리지 않고 요청을 멈춘다
  useEffect(() => {
    if (open) return () => running.current?.abort();
  }, [open]);

  const run = async (withIsbn: boolean) => {
    running.current?.abort();
    const { signal } = (running.current = new AbortController());
    const show = (next: State) => !signal.aborted && setState(next);
    try {
      const { fetchRecords, fillNames, makeFile, saveFile } = await import("./download");
      if (file.current) return saveFile(file.current);
      if (!withIsbn || !records.current) {
        show({ step: "loading" });
        const found = (records.current = await fetchRecords(shelfId, signal));
        const total = found.library.length;
        if (total === 0) return show({ step: "empty" });
        const unnamed = () => found.library.filter((isbn13) => !names.current.has(isbn13)).length;
        const progress = () => show({ step: "naming", done: total - unnamed(), total });
        progress();
        await fillNames(shelfId, found.library, names.current, signal, progress);
        const count = unnamed();
        if (count > 0) return show({ step: "unnamed", count });
      }
      show({ step: "making" });
      const made = await makeFile(records.current, names.current, {
        service: t("app.name"),
        library: t("nav.library"),
        book: t("export.book"),
        rating: t("export.rating"),
        memo: t("memo.title"),
      });
      if (signal.aborted) return;
      file.current = made;
      saveFile(made);
      show({ step: "done" });
    } catch (error) {
      // 연결이 끊기면 TypeError, 서버의 오류 응답이면 그 밖의 Error 다
      show({ step: error instanceof TypeError ? "offline" : "failed" });
    } finally {
      // 닫히는 중에 다시 열었다
      if (signal.aborted && running.current?.signal === signal) setState({ step: "idle" });
    }
  };

  const busy = step === "loading" || step === "naming" || step === "making";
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
    <div>
      {/* 꺼진 동안에도 초점을 잃지 않는다 */}
      <Button className={wide} focusableWhenDisabled busy={busy} onClick={() => run(false)}>
        {again ? t("common.retry") : t("export.button")}
      </Button>
      {/* 글이 나오거나 버튼이 늘 때 아래가 한 번에 밀리지 않게 높이를 천천히 연다 */}
      <Fold open={step !== "idle"}>
        <p
          role="status"
          data-export-status
          className={cn("min-h-[1lh] pt-2 text-center tabular-nums", again && "text-destructive")}
        >
          {message}
        </p>
      </Fold>
      <Fold open={step === "unnamed"}>
        <div className="pt-2">
          <Button variant="tonal" className={wide} onClick={() => run(true)}>
            {t("export.withIsbn")}
          </Button>
        </div>
      </Fold>
    </div>
  );
}

const Fold = ({ open, children }: { open: boolean; children: React.ReactNode }) => (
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
