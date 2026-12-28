"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { sheetClass, SheetHead, useSheet } from "./BottomSheet";
import { applyMode, COLOR_MODES, currentMode, saveMode, type ColorMode } from "./color-mode";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

interface ColorModeDialogProps {
  open: boolean;
  onClose: () => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
}

/** 화면 모드 고르기. 휴대폰에서는 바텀시트다. 저장을 눌러야 바뀌고, 그냥 닫으면 고른 것을 버린다 */
export function ColorModeDialog({ open, onClose, finalFocus }: ColorModeDialogProps) {
  const t = useT();
  const { visit, attach, grab } = useSheet(open, onClose);
  /** 저장했지만 아직 화면에 옮기지 않은 것. 다 닫힌 뒤에 바꿔 닫히는 움직임의 프레임이 밀리지 않게 한다 */
  const saved = useRef<ColorMode | null>(null);
  const settle = () => {
    if (saved.current) applyMode(saved.current);
    saved.current = null;
  };
  // 닫히던 중에 화면을 떠나면 다 닫혔다는 소식이 오지 않는다
  useLayoutEffect(() => settle, []);

  return (
    <Dialog
      key={visit}
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(opened) => !opened && settle()}
    >
      <DialogContent
        ref={attach}
        finalFocus={finalFocus}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-2 px-0", sheetClass.fit)}
      >
        <SheetHead closeLabel={t("common.close")} onClose={onClose} onGrab={grab}>
          <DialogTitle className="pr-12 pl-4 leading-6 phone:px-5 phone:pb-1">
            {t("profile.theme")}
          </DialogTitle>
        </SheetHead>
        <Choices
          onSave={(mode) => {
            saveMode(mode);
            saved.current = mode;
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** 창을 열 때마다 새로 만들어져 지금의 모드에서 시작한다 */
function Choices({ onSave }: { onSave: (mode: ColorMode) => void }) {
  const t = useT();
  const [picked, setPicked] = useState(currentMode);
  return (
    <form
      className="flex min-h-0 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(picked);
      }}
    >
      <div
        role="radiogroup"
        aria-label={t("profile.theme")}
        className="min-h-0 overflow-y-auto overscroll-contain"
      >
        {COLOR_MODES.map((mode) => (
          <label
            key={mode}
            className="flex min-h-12 cursor-pointer touch-manipulation items-center gap-4 px-4 py-2 text-base -outline-offset-2 outline-focus select-none hover:bg-accent active:bg-accent has-checked:font-semibold has-focus-visible:outline-(length:--focus-width) phone:px-5"
          >
            {/* 테두리와 점은 색이 아니라 모양으로도 고른 것을 알린다 */}
            <input
              type="radio"
              name="color-mode"
              value={mode}
              checked={mode === picked}
              onChange={() => setPicked(mode)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-muted-foreground peer-checked:border-gold peer-checked:*:scale-100"
            >
              <span className="size-2.5 scale-0 rounded-full bg-gold transition-[scale] duration-150 motion-reduce:transition-none" />
            </span>
            {t(`theme.${mode}`)}
          </label>
        ))}
      </div>
      <div className="px-4">
        <Button type="submit" className="h-auto min-h-[48px] w-full py-2 text-base whitespace-normal">
          {t("theme.save")}
        </Button>
      </div>
    </form>
  );
}
