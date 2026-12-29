"use client";

import { startTransition, useEffect, useEffectEvent, useState } from "react";
import { isOccupied, onComingBack } from "@/components/coming-back";
import { isSplashing } from "@/components/entry";
import { MemoDialog, type MemoTarget } from "./MemoDialog";
import type { RestingCover } from "./memo-opening";

/** 화면을 처음 연 뒤에는 이만큼(ms) 지나 연습한다. 첫 그림과 다투지 않는다 */
const FIRST_MS = 700;
/** 손을 대고 있거나 창이 열려 있으면 이만큼(ms) 뒤에 다시 살핀다 */
const RETRY_MS = 400;
/** 로고가 가리고 있는 동안에는 책이 펼쳐지는 대로 연습한다(ms) */
const SPLASH_RETRY_MS = 30;

/** 연습에 쓰는 책과 그 표지 */
export interface Rehearsal {
  target: MemoTarget;
  cover: RestingCover;
}

/**
 * 메모 창을 보이지 않게 한 번 열어 본다. iOS Safari 는 다른 앱이나 탭으로 떠난 지 1초쯤이면 메모리를 비우며 준비해 둔
 * 스크립트까지 버린다. 그대로 두면 돌아와 처음 누른 책만 창을 만드는 데 서너 배 오래 걸려 뒤집힘의 앞부분이 빠진다.
 * 돌아오자마자, 그리고 처음 연 뒤에 연습해 두면 진짜로 누를 때는 준비가 되어 있다.
 * 책을 누를 때와 같은 길을 지나도록 메모를 여는 화면(StandScreen)이 부른다. resting 은 지금 펼쳐져 멈춰 있는 책(없으면 null)이고,
 * 한 번 연습할 때마다 onRehearsed 를 부른다
 */
export function useMemoRehearsal(resting: () => Rehearsal | null, onRehearsed: () => void) {
  const [scene, setScene] = useState<Rehearsal | null>(null);

  const begin = useEffectEvent(() => {
    const now = isOccupied() ? null : resting();
    if (!now) return false;
    // 책장의 표지는 건드리지 않는다. 그림이 없는 빈 면으로 연습하고, 누르고 있는 책의 크기도 가져가지 않는다
    const face = now.cover.face.cloneNode(false) as HTMLElement;
    const cover = { ...now.cover, face, release: undefined };
    // 나눠서 그리므로 그사이 책장을 끌어도 끊기지 않는다
    startTransition(() => setScene({ target: now.target, cover }));
    return true;
  });

  const done = useEffectEvent(onRehearsed);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      if (document.visibilityState === "visible" && !begin())
        timer = setTimeout(attempt, isSplashing() ? SPLASH_RETRY_MS : RETRY_MS);
    };
    const start = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(attempt, delay);
    };
    start(isSplashing() ? 0 : FIRST_MS);
    const stop = onComingBack(() => start(0));
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);

  // 한 번 그려지면 걷는다
  useEffect(() => {
    if (!scene) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        startTransition(() => setScene(null));
        done();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [scene]);

  return scene;
}

export function MemoRehearsal({ scene, demo }: { scene: Rehearsal; demo: boolean }) {
  return (
    <MemoDialog
      rehearsal
      target={scene.target}
      demo={demo}
      coverOf={() => scene.cover}
      shelfOf={() => null}
      onOpen={() => {}}
      onClose={() => {}}
      onMounted={() => {}}
      onSaved={() => {}}
    />
  );
}
