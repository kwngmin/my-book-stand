import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { BusyLabel } from "@/components/Loading";

/**
 * 꺼진 모습(off, globals.css)은 Material 3 의 disabled 다: 바탕은 글자색(on-surface) 10%, 글자와 아이콘은 38%, 그림자와 state layer 는 없다.
 * 외곽선 버튼은 바탕 대신 옅은 테두리만 남는다
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none data-disabled:pointer-events-none off:translate-y-0 off:border-transparent off:bg-disabled off:text-disabled-foreground off:shadow-none forced-colors:off:text-[GrayText] aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "border-input bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 off:border-border off:bg-transparent",
        // 투명한 테두리 밑까지 칠해 보이는 크기를 지킨다
        tonal: "bg-tonal bg-clip-border text-foreground hover:bg-tonal-active aria-expanded:bg-tonal-active",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive-container text-destructive-container-foreground light:hover:bg-destructive-container/80 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        // 확인 창의 버튼. 글자를 크게 하거나 말이 길면 줄을 바꾼다
        dialog: "min-h-[48px] gap-2 px-[24px] py-2 text-base whitespace-normal",
        // 누르는 자리는 48px, 반응하는 바탕은 가운데의 40px 이다(Material 3 의 icon button)
        icon: "relative size-12 rounded-full state-circle hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  busy,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /**
     * 누른 일을 기다리는 중. 곧바로 눌리지 않게 되고, 200ms 가 넘으면 글자 자리에 도는 표시가 나온다. 폭은 그대로다.
     * 금방 끝나는 일에 깜빡이지 않게 색은 켜진 그대로 둔다
     */
    busy?: boolean;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }), busy !== undefined && "relative")}
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy === undefined ? children : <BusyLabel busy={busy}>{children}</BusyLabel>}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
