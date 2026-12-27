"use client";

import type { ComponentProps, ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./scenes.module.css";
import { TitleText } from "./TitleText";

type TitleKey = ComponentProps<typeof TitleText>["k"];
type BodyKey = "intro.yearsBody" | "intro.notesBody" | "intro.awardsBody" | "intro.friendsBody";

/** 기능 하나를 보여 주는 장면. 제목과 설명은 같은 글자로, 그림의 구도는 장면마다 다르게 둔다 */
export function Scene({
  title,
  body,
  className,
  aside,
  children,
}: {
  title: TitleKey;
  body: BodyKey;
  className?: string;
  /** 설명 아래에 둘 것 */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <section className={cn(styles.scene, className)}>
      <div className={styles.words}>
        <h2 className={styles.title}>
          <TitleText k={title} />
        </h2>
        {/* 문장마다 새 줄에서 시작한다. 한 줄에 못 들어가는 문장은 그 안에서 고르게 나뉜다 */}
        <p className={styles.body}>
          {t(body)
            .split("\n")
            .map((sentence) => (
              <span key={sentence}>{sentence} </span>
            ))}
        </p>
        {aside}
      </div>
      {children}
    </section>
  );
}
