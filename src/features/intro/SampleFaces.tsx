import type { CSSProperties } from "react";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import styles from "./faces.module.css";
import { artOf, type Sample } from "./sample-books";

/** 책등에서 제목이 차지하는 높이(책 높이의 몫) */
const TITLE_SPAN = 0.7;
/** 제목의 길이(글자 수). 띄어쓰기는 글자보다 좁다 */
const lengthOf = (title: string) => title.length - title.split(" ").length * 0.6 + 0.6;

/** 예시 책의 책등. 둘레에서 정한 --t(두께의 px)와 --k(1mm 의 px)에 맞춰 글자를 키운다 */
export function SampleSpine({ sample: { title, size, bands = [], mark } }: { sample: Sample }) {
  return (
    <>
      {bands.map(([top, height, color]) => (
        <span
          key={`${top}-${height}`}
          className={styles.band}
          style={{ top: `${top}%`, height: `${height}%`, background: color }}
        />
      ))}
      <span
        lang="ko"
        className={cn(styles.spineTitle, titleFont(title))}
        style={{ "--fit": (size[1] * TITLE_SPAN) / lengthOf(title) } as CSSProperties}
      >
        {title}
      </span>
      {mark && (
        <svg
          className={styles.mark}
          viewBox="0 0 10 10"
          aria-hidden
          dangerouslySetInnerHTML={{ __html: mark }}
        />
      )}
    </>
  );
}

/** 예시 책의 앞표지. at 은 그리는 자리의 이름이다. 같은 책을 여러 곳에 그려도 그라데이션이 섞이지 않는다 */
export function SampleCover({ sample, at }: { sample: Sample; at: string }) {
  const [width, height] = sample.size;
  return (
    <svg
      lang="ko"
      className={styles.art}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: artOf(sample, `${at}-`) }}
    />
  );
}

/** 책장 밖에 혼자 놓인 앞표지. 크기는 --w(가로)로 정한다 */
export function SampleBook({
  sample,
  at,
  className,
  style,
}: {
  sample: Sample;
  at: string;
  className?: string;
  style?: CSSProperties;
}) {
  const [width, height] = sample.size;
  return (
    <span
      className={cn(styles.book, className)}
      style={{ aspectRatio: `${width} / ${height}`, background: sample.color, ...style }}
    >
      <SampleCover sample={sample} at={at} />
    </span>
  );
}
