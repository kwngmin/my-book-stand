// 펼친 책의 표지 한 장이 왼쪽으로 뒤집히며 메모 창의 크기로 커진다. 뒷면이 그대로 창이 된다. 닫으면 거꾸로 돌아온다.
// 책장의 책은 두께가 있는 육면체로 돌지만, 여기서는 두께가 없는 표지만 떼어 뒤집는다.
//
// 세 가지 진행 정도(0 = 책장에 놓인 책, 1 = 메모)를 따로 움직인다. 되돌릴 때는 지금 정도를 읽어 거기서 새로 떠난다.
// transform 과 opacity 만 쓰는 웹 애니메이션이라, 메모 화면을 그리느라 바쁜 동안에도 합성 스레드에서 이어진다.

import { STEP_IN, STEP_OUT, stepParts } from "@/components/steps";

/** 책장에 놓인 표지. 자리는 화면 기준(px) */
export interface RestingCover {
  left: number;
  top: number;
  width: number;
  height: number;
  /** 그려져 있는 표지 면과 그 색 */
  face: HTMLElement;
  color: string;
  ink: string;
  /** 눌려서 작아져 있으면, 뒤집히는 표지가 그 크기에서 이어서 돌아오게 한다 */
  release?: (element: HTMLElement) => void;
}

interface Timing {
  duration: number;
  easing: string;
  delay?: number;
}
/** 메모의 내용이 나타나는 순서. 제목과 책 정보 → 입력칸 → 그 아래 */
const STEPS = ["step1", "step2", "step3"] as const;
type Flip = "grow" | "turn";
type Channel = Flip | (typeof STEPS)[number];

/** 여닫는 시간(ms)과 곡선. 책장의 책이 서고 넘어가는 빠르기(shelf-motion.ts 의 OPEN · CLOSE)와 어울리게 맞췄다 */
export const OPENING: Record<Flip, Timing> = {
  /** 표지가 창의 크기로 커지는 것 */
  grow: { duration: 600, easing: "cubic-bezier(0.55, 0, 0.12, 1)" },
  /** 표지가 뒤집히는 것 */
  turn: { duration: 600, easing: "cubic-bezier(0.4, 0, 0.35, 1)" },
};
/** 메모의 내용은 표지가 거의 다 뒤집혔을 때부터 나타난다(ms). 그 박자는 문의하기와 같다(components/steps.ts) */
const STEPS_AFTER = 420;
export const CLOSING: Record<Flip, Timing> = {
  grow: { duration: 480, easing: "cubic-bezier(0.45, 0, 0.15, 1)" },
  turn: { duration: 520, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
};
/** 동작 줄이기. 책을 넘기지 않고 화면만 바뀐다 */
const FADE_MS = 140;
/** 도중에 되돌리면 남은 만큼만 걸린다. 그래도 이보다 짧지는 않다(전체에 대한 비율) */
const SHORTEST = 0.35;
/** 뒤집히는 표지의 원근. 표지 폭의 몇 배 거리에서 보는지 */
const DISTANCE = 5;

export interface OpeningParts {
  /** 창 전체. 짧은 페이드에만 쓴다 */
  root: HTMLElement;
  /** 책장을 어둡게 덮는 막 */
  shade: HTMLElement;
  /** 다 열린 뒤의 창 바탕. 휴대폰에서는 화면을 채우고, 넓은 화면에서는 모서리가 둥글다 */
  surface: HTMLElement;
  /** 뒤집히는 표지의 자리와 크기 */
  leaf: HTMLElement;
  /** 뒤집힌 정도 */
  turner: HTMLElement;
  front: HTMLElement;
  /** 표지의 뒷면. 창 바탕과 똑같이 생겼다 */
  back: HTMLElement;
  /** 메모의 내용. data-step 이 1 · 2 · 3 인 순서로 나타난다 */
  page: HTMLElement;
  /** 자리를 재는 기준. 없으면 화면이다. 창이 아니라 페이지 안에서 뒤집을 때 준다(함께 스크롤된다) */
  frame?: HTMLElement;
}

/** 화면 기준의 자리와 크기(px) */
type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;
interface Running {
  animations: Animation[];
  from: number;
  to: number;
  /** 끝까지 갔으면 true, 도중에 멈췄으면 false */
  done: Promise<boolean>;
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const mixBox = (a: Box, b: Box, t: number): Box => ({
  left: mix(a.left, b.left, t),
  top: mix(a.top, b.top, t),
  width: mix(a.width, b.width, t),
  height: mix(a.height, b.height, t),
});
const isSameBox = (a: Box, b: Box) =>
  (["left", "top", "width", "height"] as const).every((side) => Math.abs(a[side] - b[side]) < 0.5);
const progressOf = ({ animations }: Running) => animations[0]?.effect?.getComputedTiming().progress ?? 1;

/**
 * 표지 면을 그대로 베낀다. 그림은 첫 프레임부터 다 그려져 있어야 한다. 뒤집히는 도중에 오면 빈 표지가 보이다가 갑자기 차고,
 * 움직이던 면을 통째로 다시 그린다. 겹친 그림은 맨 위의 것이 아래를 다 덮으므로 그것만 옮긴다
 */
function copyFace(face: HTMLElement) {
  // 화면에 딸리지 않은 문서로 베끼면 그림을 새로 받지 않는다
  const copy = document.implementation.createHTMLDocument("").importNode(face, true);
  copy.removeAttribute("style"); // 감춘 것도 함께 지워진다
  copy.removeAttribute("data-face");
  const [first, ...rest] = copy.querySelectorAll("img");
  const shown = [...face.querySelectorAll("img")].findLast((image) => image.complete && image.naturalHeight);
  for (const image of rest) image.remove();
  if (shown) first!.replaceWith(copyImage(shown));
  else first?.remove();
  return copy;
}

/** 이미 화면에 나온 그림을 베낀다. Safari 는 같은 주소라도 다시 받을 때가 있다. 그때는 받아 둔 그림을 옮겨 그린다 */
function copyImage(image: HTMLImageElement) {
  const copy = image.cloneNode() as HTMLImageElement;
  copy.decoding = "sync"; // 나중에 해독하면 첫 프레임이 빈다
  if (copy.complete) return copy;
  copy.removeAttribute("src");
  const canvas = document.createElement("canvas");
  canvas.className = image.className;
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")?.drawImage(image, 0, 0);
  return canvas;
}

export class MemoOpening {
  private readonly at: Record<Channel | "fade", number> = {
    grow: 0,
    turn: 0,
    step1: 0,
    step2: 0,
    step3: 0,
    fade: 1,
  };
  private readonly running = new Map<Channel | "fade", Running>();
  private cover: RestingCover | null = null;
  private goal: Box | null = null;
  /** 표지가 지나는 길의 양 끝 */
  private path: [Box, Box] | null = null;
  /** 도중에 멈춘 표지의 자리 */
  private stopped: Box | null = null;
  /** 몇 번째 움직임인지. 되돌리면 앞의 것이 끝났다는 소식을 흘려보낸다 */
  private turnNumber = 0;
  private target: 0 | 1 = 0;
  private frame = 0;
  /** 책장에서 떼어 낸 표지 */
  private lifted: HTMLElement | null = null;

  constructor(
    private readonly parts: OpeningParts,
    private readonly coverNow: () => RestingCover | null,
    /** 다 열리거나 다 닫혔다 */
    private readonly onDone: (opened: boolean) => void,
  ) {}

  /** 지금 모습에서 열거나(1) 닫는다(0) */
  play(target: 0 | 1) {
    this.target = target;
    this.hold();
    this.cover = this.coverNow();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || !this.cover) this.fade(target);
    else this.turnTo(target);
  }

  /**
   * 도는 도중에 창의 크기가 바뀌었다(자판이 올라오면 화면이 줄어드는 브라우저도 있다).
   * 책장이 새 자리를 잡은 뒤, 지금 모습과 남은 시간은 그대로 두고 갈 곳만 바꾼다
   */
  readonly refit = () => {
    cancelAnimationFrame(this.frame);
    if (!this.isFlipping) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = requestAnimationFrame(this.retarget);
    });
  };

  private get isFlipping() {
    return this.running.has("grow") || this.running.has("turn");
  }

  private readonly retarget = () => {
    if (!this.isFlipping || !this.cover || !this.goal || !this.path) return;
    const { surface, leaf, turner } = this.parts;
    const cover = this.coverNow() ?? this.cover;
    const goal = this.boxOf(surface);
    if (isSameBox(cover, this.cover) && isSameBox(goal, this.goal)) return;
    this.cover = cover;
    this.goal = goal;
    this.dress(cover, goal);
    this.lift(cover.face);

    const to: Box = this.target ? goal : cover;
    const [grow, turn] = [this.running.get("grow"), this.running.get("turn")];
    if (grow) {
      // 지금 자리를 지나 새로 갈 곳에 닿도록, 떠난 자리를 거꾸로 셈한다
      const t = Math.min(0.999, progressOf(grow));
      const now = mixBox(this.path[0], this.path[1], t);
      this.path = [mixBox(to, now, 1 / (1 - t)), to];
      const frames = this.path.map((box) => ({ transform: this.place(box) }));
      (grow.animations[0]?.effect as KeyframeEffect).setKeyframes(frames);
    }
    leaf.style.transform = this.place(to);
    if (turn) {
      const frames = [turn.from, turn.to].map((t) => ({ transform: this.tilt(t) }));
      (turn.animations[0]?.effect as KeyframeEffect).setKeyframes(frames);
    }
    turner.style.transform = this.tilt(this.target);
  };

  private boxOf(element: HTMLElement): Box {
    const { left, top, width, height } = element.getBoundingClientRect();
    const frame = this.parts.frame?.getBoundingClientRect();
    return { left: left - (frame?.left ?? 0), top: top - (frame?.top ?? 0), width, height };
  }

  /** 표지(cover 의 크기로 그려 둔 것)를 box 에 놓는다 */
  private place({ left, top, width, height }: Box) {
    const [w, h] = [width / this.cover!.width, height / this.cover!.height];
    return `translate3d(${left.toFixed(2)}px,${top.toFixed(2)}px,0) scale(${w.toFixed(5)},${h.toFixed(5)})`;
  }

  /** t 만큼 뒤집는다 */
  private tilt(t: number) {
    return `perspective(${this.cover!.width * DISTANCE}px) rotateY(${(-180 * t).toFixed(2)}deg)`;
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.hold();
    this.lift(null);
  }

  /** 지금 정도를 읽어 두고 멈춘다 */
  private hold() {
    this.turnNumber++;
    for (const [channel, running] of this.running) {
      const progress = progressOf(running);
      this.at[channel] = mix(running.from, running.to, progress);
      if (channel === "grow" && this.path) this.stopped = mixBox(this.path[0], this.path[1], progress);
    }
    for (const { animations } of this.running.values())
      for (const animation of animations) animation.cancel();
    this.running.clear();
  }

  private turnTo(target: 0 | 1) {
    const { root, shade, surface, leaf, turner } = this.parts;
    const cover = this.cover!;
    const goal = (this.goal = this.boxOf(surface));
    this.dress(cover, goal);
    this.lift(cover.face);
    surface.style.visibility = "hidden";
    leaf.style.visibility = "";
    root.style.opacity = "1"; // 페이드로 닫은(또는 닫던) 뒤에 동작 줄이기를 껐으면 감춰져 있다
    this.at.fade = 1;

    const { grow } = this.at;
    const from: Box = grow === 0 ? cover : grow === 1 ? goal : (this.stopped ?? mixBox(cover, goal, grow));
    const path: [Box, Box] = [from, target ? goal : cover];
    this.path = path;
    const lasts = target ? OPENING : CLOSING;
    this.run("grow", target, lasts.grow, [
      [leaf, (t) => ({ transform: this.place(t === target ? path[1] : from) })],
      [shade, (t) => ({ opacity: t })],
    ]);
    this.run("turn", target, lasts.turn, [[turner, (t) => ({ transform: this.tilt(t) })]]);
    if (target) cover.release?.(turner);
    STEPS.forEach((step, i) => {
      const { gap, ...timing } = STEP_IN;
      // 도중에 되돌리면 앞의 움직임이 줄어든 만큼 기다리는 시간도 줄인다
      const wait = STEPS_AFTER * (1 - grow) + gap * i * (1 - this.at[step]);
      this.run(
        step,
        target,
        target ? { ...timing, delay: wait } : STEP_OUT,
        stepParts(this.parts.page, i + 1).map((element) => [element, (t) => ({ opacity: t })]),
      );
    });
    this.settle();
  }

  private fade(target: 0 | 1) {
    const { root, shade } = this.parts;
    // 책이 놓여 있던 데서 시작하면 창이 제 크기로 떠오른다. 닫을 때는 보이던 그대로 사라진다
    if (target && this.at.grow === 0) this.at.fade = 0;
    Object.assign(this.at, { grow: 1, turn: 1, step1: 1, step2: 1, step3: 1 });
    this.rest();
    this.lift(null);
    shade.style.opacity = "1";
    STEPS.forEach((_, i) =>
      stepParts(this.parts.page, i + 1).forEach((element) => (element.style.opacity = "1")),
    );
    this.run("fade", target, { duration: FADE_MS, easing: "ease" }, [[root, (t) => ({ opacity: t })]]);
    this.settle();
  }

  /** 뒤집던 표지를 똑같이 생긴 창 바탕으로 바꾼다. 자판이 올라오거나 창 크기가 바뀌면 바탕이 따라간다 */
  private rest() {
    this.parts.leaf.style.visibility = "hidden";
    this.parts.surface.style.visibility = "";
  }

  /** 떼어 낸 표지는 책장에서 감춘다. null 이면 도로 놓는다 */
  private lift(face: HTMLElement | null) {
    if (this.lifted === face) return;
    if (this.lifted) this.lifted.style.visibility = "";
    if (face) face.style.visibility = "hidden";
    this.lifted = face;
  }

  private run(
    channel: Channel | "fade",
    to: 0 | 1,
    { duration, easing, delay = 0 }: Timing,
    parts: [HTMLElement, (t: number) => Keyframe][],
  ) {
    const from = this.at[channel];
    const rest = Math.abs(to - from);
    const part = rest === 0 ? 0 : Math.max(SHORTEST, rest);
    const animations = parts.map(([element, look]) => {
      Object.assign(element.style, look(to));
      return element.animate([look(from), look(to)], {
        duration: duration * part,
        delay,
        easing,
        fill: "both",
      });
    });
    const running: Running = {
      animations,
      from,
      to,
      done: Promise.all(animations.map(({ finished }) => finished)).then(
        () => {
          if (this.running.get(channel) !== running) return false;
          // 마지막 모습은 style 에 적혀 있다
          this.at[channel] = to;
          this.running.delete(channel);
          for (const animation of animations) animation.cancel();
          return true;
        },
        () => false,
      ),
    };
    this.running.set(channel, running);
  }

  /** 열 때는 다 뒤집히면 곧바로 쓸 수 있다. 글이 마저 나타나는 것은 기다리지 않는다 */
  private settle() {
    const { target, turnNumber } = this;
    const waited = [...this.running].filter(([channel]) => !target || !channel.startsWith("step"));
    void Promise.all(waited.map(([, { done }]) => done)).then((done) => {
      // 그사이 되돌렸으면 그쪽이 맡는다
      if (turnNumber !== this.turnNumber || done.includes(false)) return;
      if (target) this.rest();
      else {
        this.lift(null);
        // 페이드로 닫았어도 다음에는 책장에 놓인 책에서 시작한다
        Object.assign(this.at, { grow: 0, turn: 0, step1: 0, step2: 0, step3: 0 });
      }
      this.onDone(target === 1);
    });
  }

  /** 책장의 표지를 그대로 옮겨 입힌다. 이미 받은 이미지라 새로 내려받지 않는다 */
  private dress({ width, height, face, color, ink }: RestingCover, goal: Box) {
    const { leaf, front, back } = this.parts;
    // 뒷면은 창의 크기로 그려 두고 줄인다. 다 커졌을 때 모서리와 테두리가 창과 꼭 같다
    back.style.width = `${goal.width}px`;
    back.style.height = `${goal.height}px`;
    back.style.transform = `scale(${width / goal.width},${height / goal.height}) translateX(${goal.width}px) rotateY(180deg)`;
    const size = [`${width}px`, `${height}px`] as const;
    if (front.firstChild && leaf.style.width === size[0] && leaf.style.height === size[1]) return;
    [leaf.style.width, leaf.style.height] = size;
    front.style.setProperty("--w", size[0]);
    front.style.setProperty("--c", color);
    front.style.setProperty("--ink", ink);
    front.replaceChildren(copyFace(face));
  }
}
