import type { ComponentProps, ReactNode } from "react";
import { T } from "@/i18n/client";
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
  return (
    <section className={cn(styles.scene, className)}>
      <div className={styles.words}>
        <h2 className={styles.title}>
          <TitleText k={title} />
        </h2>
        <p className={styles.body}>
          <T k={body} />
        </p>
        {aside}
      </div>
      {children}
    </section>
  );
}
