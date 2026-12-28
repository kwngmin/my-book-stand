"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { EarlyPress } from "@/components/EarlyPress";
import { NextIcon, PreviousIcon } from "@/components/icons";
import {
  CoverFlow,
  type CoverFlowHandle,
  type FlowLabel,
  type FlowScene,
} from "@/features/bookshelf/CoverFlow";
import { StarRating } from "@/features/bookshelf/StarRating";
import { useElementSize } from "@/features/bookshelf/use-element-size";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import styles from "./hero.module.css";
import { Lamp } from "./Lamp";
import { OPENED_BOOK, OPENED_ID, SAMPLE_BOOKS, SAMPLES, START, START_ID, TALLEST } from "./sample-books";
import { SampleCover, SampleSpine } from "./SampleFaces";
import { SpineRow } from "./SpineRow";

const FACES = new Map(
  SAMPLE_BOOKS.map(({ id }, i) => [
    id,
    { spine: <SampleSpine sample={SAMPLES[i]!} />, cover: <SampleCover sample={SAMPLES[i]!} at={id} /> },
  ]),
);
const FOCUS = { id: START_ID, isNew: false };

/** 가장 큰 책이 떠오르는 높이(px). 작은 책은 등에 조금 더 가까이 떠오른다 */
const LIFT = 14;
const CLOSER = 0.45;

/** 자의 눈금(mm). 자의 폭을 재면 CSS 가 정한 배율을 안다 */
const RULER = 1000;

/**
 * 소개 화면의 책장. 실제 책장과 같은 커버플로우에 예시 책을 꽂았다. 서버에 아무것도 묻지 않는다.
 * 크기는 CSS(hero.module.css 의 --k)가 정하고 여기서는 재기만 한다. 그래서 스크립트가 오기 전에 서버가 그린 책등과
 * 커버플로우의 책등이 같은 자리에 선다
 */
export function IntroShelf({ year }: { year: number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<CoverFlowHandle>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(stageRef);
  const ruler = useElementSize(rulerRef);
  const scale = ruler && ruler.width / RULER;
  // 내 책장처럼 별점을 바꿔 볼 수 있다. 저장하지 않으므로 다시 열면 처음으로 돌아간다
  const [books, setBooks] = useState(SAMPLE_BOOKS);
  const rate = useCallback<Rate>(
    (id, rating) => setBooks((prev) => prev.map((book) => (book.id === id ? { ...book, rating } : book))),
    [],
  );
  const scene = useMemo<FlowScene | null>(
    () =>
      scale === null
        ? null
        : {
            scale,
            liftOf: (height) => Math.round(LIFT + (TALLEST * scale - height) * CLOSER),
            facesOf: ({ id }) => FACES.get(id),
            label: (label) => <Label {...label} onRate={rate} />,
          },
    [scale, rate],
  );
  const ready = size !== null && scene !== null;
  useEffect(() => {
    if (ready) flowRef.current?.goTo(OPENED_ID);
  }, [ready]);
  /** 스크립트가 붙기 전에 누른 것. 몇 번을 눌렀든 처음 펼칠 책에서 마지막에 누른 쪽으로 한 권만 넘긴다 */
  const stepEarly = (pressed: string[]) => {
    const by = Number(pressed.at(-1));
    if (by) flowRef.current?.step(by < 0 ? -1 : 1);
  };
  return (
    <div ref={stageRef} className={styles.stage}>
      <div ref={rulerRef} className={styles.ruler} aria-hidden />
      <div className={styles.wall} />
      <div className={styles.beam} />
      {/* 이름표는 커버플로우가 서면서 새로 그려진다. 누른 것을 잃지 않게 폼은 그 바깥에 둔다 */}
      <EarlyPress opensNothing onEarlyPress={stepEarly}>
        {(type) =>
          size && scene ? (
            <CoverFlow
              shelf={{ year, books }}
              size={size}
              visible
              focus={FOCUS}
              handle={flowRef}
              scene={scene}
            />
          ) : (
            <>
              <StillRow />
              <Label
                book={OPENED_BOOK}
                settled={false}
                atStart={false}
                atEnd={false}
                step={() => {}}
                onRate={rate}
                type={type}
              />
            </>
          )
        }
      </EarlyPress>
      <div className={styles.shade} />
      <Lamp className={styles.lamp} />
    </div>
  );
}

/** 스크립트가 오기 전의 책장. 커버플로우가 처음 그리는 모습과 같다 */
const StillRow = () => (
  <div className={styles.row} style={{ "--mm": SAMPLES[START]!.size[2] } as CSSProperties} aria-hidden>
    <SpineRow samples={SAMPLES.slice(0, START)} className={styles.before} />
    <SpineRow samples={SAMPLES.slice(START)} className={styles.after} />
  </div>
);

type Rate = (id: string, rating: number | null) => void;

interface LabelProps extends FlowLabel {
  onRate: Rate;
  /** EarlyPress 에서 받은 것. 커버플로우와 함께 그려질 때는 이미 붙어 있다 */
  type?: "button" | "submit";
}

/** 선반 앞의 이름표. 펼친 책의 제목과 별점, 옆의 책으로 넘기는 화살표 */
function Label({ book, settled, atStart, atEnd, step, onRate, type = "button" }: LabelProps) {
  const t = useT();
  const on = settled ? "" : undefined;
  const arrow = (by: 1 | -1, atEdge: boolean) => (
    <button
      type={type}
      name="press"
      value={by}
      aria-label={t(by < 0 ? "shelf.previous" : "shelf.next")}
      // disabled 로 끄면 끝에 닿는 순간 키보드 초점이 사라진다
      aria-disabled={atEdge}
      onClick={() => !atEdge && step(by)}
      className={styles.arrow}
    >
      {by < 0 ? <PreviousIcon /> : <NextIcon />}
    </button>
  );
  return (
    <>
      <div className={styles.shadow} data-on={on} />
      <div className={styles.label}>
        {arrow(-1, atStart)}
        <div className={styles.plate} data-on={on}>
          {book && (
            <>
              <p lang="ko" className={cn(styles.name, titleFont(book.title))}>
                {book.title}
              </p>
              <StarRating
                key={book.id}
                title={book.title}
                value={book.rating}
                onRate={(rating) => onRate(book.id, rating)}
              />
            </>
          )}
        </div>
        {arrow(1, atEnd)}
        <p className={styles.hint}>{t("intro.sample")}</p>
      </div>
    </>
  );
}
