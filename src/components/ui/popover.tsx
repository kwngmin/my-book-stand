"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "cn";
import { EarlyPress } from "@/components/EarlyPress";
import { useT } from "@/i18n/client";

/** 뜬 동안 바깥은 눌리지 않고(누르면 닫힌다) 초점은 안에 머문다 */
function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" modal {...props} />;
}

/** onEarlyPress 를 주면 스크립트가 붙기 전에 누른 것도 붙은 뒤에 그것을 부른다 */
function PopoverTrigger({
  onEarlyPress,
  ...props
}: PopoverPrimitive.Trigger.Props & { onEarlyPress?: () => void }) {
  return (
    <EarlyPress onEarlyPress={onEarlyPress}>
      {(type) => <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} type={type} />}
    </EarlyPress>
  );
}

/** 버튼 아래에 붙어 뜨는 창. 내용이 늘어도 위로 뒤집히지 않고, 화면에 다 들어가지 않으면 안에서 구르게 한다 */
function PopoverContent({
  align = "center",
  sideOffset = 4,
  className,
  children,
  ...props
}: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, "align" | "sideOffset">) {
  const t = useT();
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        className="isolate z-50"
        align={align}
        sideOffset={sideOffset}
        collisionAvoidance={{ side: "none" }}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "flex max-h-(--available-height) max-w-(--available-width) origin-(--transform-origin) flex-col overflow-hidden rounded-lg bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-open:slide-in-from-top-2 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className,
          )}
          {...props}
        >
          {children}
          {/* 손가락으로 쓰는 낭독기가 빠져나갈 버튼. 키보드는 Esc 로 닫으므로 보이지 않는 곳에 멈추지 않게 한다 */}
          <PopoverPrimitive.Close tabIndex={-1} className="sr-only">
            {t("common.close")}
          </PopoverPrimitive.Close>
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

function PopoverTitle(props: PopoverPrimitive.Title.Props) {
  return <PopoverPrimitive.Title data-slot="popover-title" {...props} />;
}

export { Popover, PopoverContent, PopoverTitle, PopoverTrigger };
