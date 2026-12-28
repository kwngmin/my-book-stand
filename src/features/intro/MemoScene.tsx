"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { EarlyPress } from "@/components/EarlyPress";
import { CloseIcon } from "@/components/icons";
import { MemoOpening } from "@/features/bookshelf/memo-opening";
import { StarRating } from "@/features/bookshelf/StarRating";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import flip from "./flip.module.css";
import { NOTED } from "./sample-books";
import { SampleCover } from "./SampleFaces";
import { Scene } from "./Scene";
import styles from "./scenes.module.css";

/** 다 보이고 나서 이만큼(ms) 뒤에 저절로 한 번 펼친다 */
const OPEN_AFTER = 500;

/**
 * 별점과 메모 — 표지가 뒤집혀 메모가 된다. 내 책장에서 펼친 책을 눌렀을 때와 같은 움직임(MemoOpening)을 페이지 안에서 돌린다.
 * 처음 다 보일 때 한 번 저절로 펼치고(동작을 줄이면 펼치지 않는다), 그 뒤로는 누르는 대로 여닫는다
 */
export function MemoScene() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(4);
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const turner = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const motion = useRef<MemoOpening | null>(null);
  /** 한 번이라도 여닫았는지. 그 뒤로는 저절로 펼치지 않는다 */
  const touched = useRef(false);

  useLayoutEffect(() => {
    const made = new MemoOpening(
      {
        root: sheet.current!,
        shade: shade.current!,
        surface: surface.current!,
        leaf: leaf.current!,
        turner: turner.current!,
        front: front.current!,
        back: back.current!,
        page: page.current!,
        frame: frame.current!,
      },
      () => {
        const [box, stage] = [cover.current!, frame.current!].map((el) => el.getBoundingClientRect());
        const { width, height } = box!;
        const place = { left: box!.left - stage!.left, top: box!.top - stage!.top, width, height };
        return { ...place, face: face.current!, color: NOTED.color, ink: NOTED.ink };
      },
      () => {},
    );
    motion.current = made;
    window.addEventListener("resize", made.refit);
    return () => {
      window.removeEventListener("resize", made.refit);
      made.dispose();
    };
  }, []);

  /** 누른 사람의 초점은 보이는 버튼으로 옮긴다 */
  const turn = (next: boolean, focus: boolean) => {
    touched.current = true;
    setOpen(next);
    motion.current?.play(next ? 1 : 0);
    if (focus) requestAnimationFrame(() => (next ? closer : cover).current?.focus({ preventScroll: true }));
  };

  /** 스크립트가 붙기 전에 누른 별. 마지막에 누른 점수가 남고, 이미 준 점수만 눌렀으면 지운다 */
  const rateEarly = (pressed: string[]) => {
    const last = Number(pressed.at(-1));
    if (last) setRating(pressed.every((each) => Number(each) === rating) ? null : last);
  };

  /** 스크립트가 붙기 전에 누른 표지. 그사이 저절로 펼쳐졌으면 그대로 둔다 */
  const openEarly = () => {
    if (!touched.current) turn(true, document.activeElement === cover.current);
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (touched.current) observer.disconnect();
        else if (entry!.isIntersecting)
          timer = setTimeout(() => {
            if (touched.current) return;
            touched.current = true;
            setOpen(true);
            motion.current?.play(1);
          }, OPEN_AFTER);
      },
      { threshold: 0.7 },
    );
    observer.observe(frame.current!);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <Scene
      title="intro.notes"
      body="intro.notesBody"
      className={styles.notes}
      aside={
        <div className={styles.rate}>
          <EarlyPress opensNothing onEarlyPress={rateEarly}>
            {(type) => <StarRating title={NOTED.title} value={rating} onRate={setRating} type={type} />}
          </EarlyPress>
        </div>
      }
    >
      <div className={flip.place}>
        <div ref={frame} className={flip.frame}>
          <EarlyPress onEarlyPress={openEarly}>
            {(type) => (
              <button
                ref={cover}
                type={type}
                className={flip.cover}
                style={{ "--c": NOTED.color } as CSSProperties}
                aria-label={t("intro.memoOpen", { title: NOTED.title })}
                inert={open}
                onClick={(event) => turn(true, event.detail === 0)}
              >
                <span ref={face} className={flip.face}>
                  <SampleCover sample={NOTED} at="memo" />
                </span>
              </button>
            )}
          </EarlyPress>
          {/* 동작을 줄이면 이 층만 나타나고 사라진다. 표지는 창과 달리 페이지에 남으므로 밖에 둔다 */}
          <div ref={sheet} className={flip.sheet}>
            <div ref={shade} className={flip.glow} style={{ opacity: 0 }} />
            {/* 다 뒤집힌 뒤에 MemoOpening 이 드러낸다 */}
            <div ref={surface} className={flip.surface} style={{ visibility: "hidden" }} />
            <div ref={leaf} className={flip.leaf} style={{ visibility: "hidden" }} aria-hidden>
              <div ref={turner} className={flip.turner}>
                <div ref={front} className={flip.front} />
                <div ref={back} className={flip.back} />
              </div>
            </div>
            <div ref={page} className={flip.page} inert={!open}>
              <div data-step="1" className={flip.step}>
                <p className="text-base font-medium">{t("memo.title")}</p>
                <p lang="ko" className={cn("text-[13px] text-muted-foreground", titleFont(NOTED.title))}>
                  {NOTED.title}
                </p>
              </div>
              <p data-step="2" className={cn(flip.step, flip.memo)}>
                {t("intro.memoText")}
              </p>
              <p data-step="3" className={cn(flip.step, "text-right text-xs text-muted-foreground")}>
                {t("memo.placeholder")}
              </p>
              <button
                ref={closer}
                data-step="1"
                type="button"
                className={cn(flip.step, flip.close)}
                aria-label={t("intro.memoClose")}
                onClick={(event) => turn(false, event.detail === 0)}
              >
                <CloseIcon />
              </button>
            </div>
          </div>
        </div>
        <p className={flip.hint}>{t("intro.memoHint")}</p>
      </div>
    </Scene>
  );
}
