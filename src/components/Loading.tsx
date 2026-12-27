"use client";

import { createContext, use, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./loading.module.css";
import { SHAPES } from "./material-shapes";

/** 불러오는 칸의 가운데에 두는 표시. 부르는 쪽이 자리를 정한다 */
export function LoadingIndicator({
  label,
  contained = false,
  now = false,
  className,
}: {
  /** 낭독기에만 들리는 글 */
  label: string;
  /** 다른 내용 위에 얹을 때. 둥근 바탕이 생긴다 */
  contained?: boolean;
  /** 부르는 쪽이 이미 200ms 를 기다렸다. 곧바로 나타난다 */
  now?: boolean;
  className?: string;
}) {
  return (
    <div role="status" data-loading-indicator className={now ? styles.now : styles.late}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className={cn(styles.indicator, contained && styles.contained, className)}>
        <span className={styles.turn}>
          <span className={styles.quarter}>
            {SHAPES.map((d, i) => (
              <svg key={d} viewBox="0 0 48 48" style={{ "--i": i } as CSSProperties}>
                <path d={d} />
              </svg>
            ))}
          </span>
        </span>
      </span>
    </div>
  );
}

/** 화면을 떠나는 일(로그인 · 로그아웃)을 기다리는 동안. 화면 한가운데에 뜨고, 그동안 다른 것이 눌리지 않게 막는다 */
export function LeavingIndicator() {
  const t = useT();
  return createPortal(
    <div data-leaving className="fixed inset-0 z-50 grid place-items-center">
      <LoadingIndicator contained label={t("common.loading")} />
    </div>,
    document.body,
  );
}

/** 기다리는 동안 버튼의 글자를 가리고 가운데에 도는 표시를 둔다. Button 의 busy 로 쓴다 */
export function BusyLabel({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <>
      <span className={styles.label} data-busy={busy ? "" : undefined}>
        {children}
      </span>
      {busy && (
        <span aria-hidden data-circular className={cn(styles.circular, styles.late)}>
          <svg viewBox="0 0 24 24" className="size-6">
            <path d="M12 2.75A9.25 9.25 0 1 1 2.75 12" />
          </svg>
        </span>
      )}
    </>
  );
}

/** 스켈레톤 묶음. 200ms 뒤에 나타난다. 낭독기에는 바깥의 aria-busy 와 글로 알린다 */
export function SkeletonGroup({
  now = false,
  className,
  children,
}: {
  /** 앞 화면의 스켈레톤을 이어받는다. 사라졌다 다시 나타나지 않는다 */
  now?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div aria-hidden data-skeleton className={cn(!now && styles.late, className)}>
      {children}
    </div>
  );
}

/** 함께 깜빡이는 한 줄이나 한 카드. index 만큼 늦게 시작한다 */
export function Pulse({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(styles.pulse, className)} style={{ "--i": index } as CSSProperties}>
      {children}
    </div>
  );
}

export const Bone = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <span className={cn(styles.bone, className)} style={style} />
);

/** 글자 한 줄의 자리. className 의 글자 크기와 줄 높이가 진짜 글자와 같으면 높이도 같다 */
export const BoneLine = ({
  width,
  height,
  className,
}: {
  width: string;
  height: 10 | 12 | 14 | 18;
  className?: string;
}) => (
  <span className={cn(styles.line, className)}>
    <Bone style={{ width, height }} />
  </span>
);

/** 다시 묻기를 다 썼는지. 참이면 받는 중인 책의 막대 대신 글을 보인다 */
export const GaveUp = createContext(false);

/** 아직 받는 중인 책의 글자. children 은 낭독기에 들리고, 끝내 받지 못하면 보인다 */
export function PendingText({
  width,
  height = 14,
  children,
}: {
  /** 글자 크기를 따르게 em 으로 */
  width: string;
  height?: 10 | 12 | 14;
  children?: ReactNode;
}) {
  const text = children || "\u00a0";
  if (use(GaveUp)) return text;
  return (
    <span
      data-pending
      className={styles.pending}
      style={{ width, "--bar-height": `${height}px` } as CSSProperties}
    >
      <span>{text}</span>
    </span>
  );
}

/** 아직 받는 중인 책의 표지. 끝내 받지 못하면 children 을 그린다 */
export function PendingCover({ children }: { children: ReactNode }) {
  if (use(GaveUp)) return children;
  return <span data-pending className={cn(styles.pending, styles.pendingCover)} />;
}
