// 펼친 책의 표지 한 장이 왼쪽으로 뒤집히며 메모 창의 크기로 커진다. 뒷면이 그대로 창이 된다. 닫으면 거꾸로 돌아온다.
// 책장의 책은 두께가 있는 육면체로 돌지만, 여기서는 두께가 없는 표지만 떼어 뒤집는다.
//
// 세 가지 진행 정도(0 = 책장에 놓인 책, 1 = 메모)를 따로 움직인다. 되돌릴 때는 지금 정도를 읽어 거기서 새로 떠난다.
// transform 과 opacity 만 쓰는 웹 애니메이션이라, 메모 화면을 그리느라 바쁜 동안에도 합성 스레드에서 이어진다.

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
}

interface Timing {
  duration: number;
  easing: string;
  delay?: number;
}
type Channel = "grow" | "turn" | "page";

/** 여닫는 시간(ms)과 곡선. 책장의 책이 서고 넘어가는 빠르기(shelf-motion.ts 의 OPEN · CLOSE)와 어울리게 맞췄다 */
export const OPENING: Record<Channel, Timing> = {
  /** 표지가 창의 크기로 커지는 것 */
  grow: { duration: 600, easing: "cubic-bezier(0.55, 0, 0.12, 1)" },
  /** 표지가 뒤집히는 것 */
  turn: { duration: 600, easing: "cubic-bezier(0.4, 0, 0.35, 1)" },
  /** 메모의 글과 버튼이 나타나는 것 */
  page: { duration: 160, delay: 440, easing: "ease-out" },
};
export const CLOSING: Record<Channel, Timing> = {
  grow: { duration: 480, easing: "cubic-bezier(0.45, 0, 0.15, 1)" },
  turn: { duration: 520, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
  page: { duration: 90, easing: "ease-out" },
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
  page: HTMLElement;
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export class MemoOpening {
  private readonly at: Record<Channel | "fade", number> = { grow: 0, turn: 0, page: 0, fade: 1 };
  private readonly running = new Map<
    Channel | "fade",
    { animations: Animation[]; from: number; to: number }
  >();
  private cover: RestingCover | null = null;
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

  /** 도는 도중에 창의 크기가 바뀌었다. 책장이 새 자리를 잡은 뒤 지금 정도에서 이어 간다 */
  readonly refit = () => {
    if (this.running.size === 0) return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      this.frame = requestAnimationFrame(() => {
        if (this.running.size > 0) this.play(this.target);
      });
    });
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.hold();
    this.lift(null);
  }

  /** 지금 정도를 읽어 두고 멈춘다 */
  private hold() {
    for (const [channel, { animations, from, to }] of this.running) {
      const progress = animations[0]?.effect?.getComputedTiming().progress ?? 1;
      this.at[channel] = mix(from, to, progress);
    }
    for (const { animations } of this.running.values())
      for (const animation of animations) animation.cancel();
    this.running.clear();
  }

  private turnTo(target: 0 | 1) {
    const { shade, surface, leaf, turner, page } = this.parts;
    const cover = this.cover!;
    const goal = surface.getBoundingClientRect();
    this.dress(cover, goal);
    this.lift(cover.face);
    surface.style.visibility = "hidden";
    leaf.style.visibility = "";
    this.at.fade = 1;

    const place = (t: number) => {
      const [x, y] = [mix(cover.left, goal.left, t), mix(cover.top, goal.top, t)];
      const [w, h] = [mix(1, goal.width / cover.width, t), mix(1, goal.height / cover.height, t)];
      return `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${w.toFixed(5)},${h.toFixed(5)})`;
    };
    const lasts = target ? OPENING : CLOSING;
    this.run("grow", target, lasts.grow, [
      [leaf, (t) => ({ transform: place(t) })],
      [shade, (t) => ({ opacity: t })],
    ]);
    this.run("turn", target, lasts.turn, [
      [
        turner,
        (t) => ({
          transform: `perspective(${cover.width * DISTANCE}px) rotateY(${(-180 * t).toFixed(2)}deg)`,
        }),
      ],
    ]);
    this.run("page", target, lasts.page, [[page, (t) => ({ opacity: t })]]);
    this.settle();
  }

  private fade(target: 0 | 1) {
    const { root, shade, page } = this.parts;
    // 책이 놓여 있던 데서 시작하면 창이 제 크기로 떠오른다. 닫을 때는 보이던 그대로 사라진다
    if (target && this.at.grow === 0) this.at.fade = 0;
    Object.assign(this.at, { grow: 1, turn: 1, page: 1 });
    this.rest();
    this.lift(null);
    shade.style.opacity = page.style.opacity = "1";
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
        // 앞의 움직임이 줄어든 만큼 기다리는 시간도 줄인다
        delay: delay * (1 - this.at.grow),
        easing,
        fill: "both",
      });
    });
    this.running.set(channel, { animations, from, to });
  }

  private settle() {
    const { target } = this;
    const all = [...this.running.values()].flatMap(({ animations }) => animations);
    Promise.all(all.map(({ finished }) => finished)).then(
      () => {
        // 그사이 되돌렸으면 그쪽이 맡는다
        if (all[0] !== [...this.running.values()][0]?.animations[0]) return;
        this.hold();
        if (target) this.rest();
        else this.lift(null);
        this.onDone(target === 1);
      },
      () => {},
    );
  }

  /** 책장의 표지를 그대로 옮겨 입힌다. 이미 받은 이미지라 새로 내려받지 않는다 */
  private dress({ width, height, face, color, ink }: RestingCover, goal: DOMRect) {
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
    const copy = face.cloneNode(true) as HTMLElement;
    copy.removeAttribute("style"); // 감춘 것도 함께 지워진다
    copy.removeAttribute("data-face");
    // 나중에 해독하면 첫 프레임이 빈다
    for (const image of copy.querySelectorAll("img")) image.decoding = "sync";
    front.replaceChildren(copy);
  }
}
