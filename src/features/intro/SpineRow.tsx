import type { CSSProperties } from "react";
import shelf from "@/features/bookshelf/bookshelf.module.css";
import styles from "./faces.module.css";
import type { Sample } from "./sample-books";
import { SampleSpine } from "./SampleFaces";

/** 가만히 서 있는 책들. 크기는 둘레에서 정한 --k(1mm 의 px)를 따른다. 책장(CoverFlow)이 그리는 책등과 크기가 같다 */
export function SpineRow({ samples, className }: { samples: readonly Sample[]; className?: string }) {
  return (
    <div className={`${styles.spines} ${className ?? ""}`}>
      {samples.map((sample) => {
        const { title, size, color, ink } = sample;
        return (
          <div
            key={title}
            className={styles.standing}
            style={{ "--mm": size[2], "--tall": size[1], "--c": color, "--ink": ink } as CSSProperties}
          >
            <div className={shelf.spine}>
              <SampleSpine sample={sample} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
