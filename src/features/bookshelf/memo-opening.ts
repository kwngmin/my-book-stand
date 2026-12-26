// 펼친 책을 누르면 표지가 왼쪽 책등을 축으로 넘어가고, 속지가 화면을 채워 메모가 된다. 닫으면 거꾸로 돌아온다.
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
  /** 속지가 커지는 것 */
  grow: { duration: 600, easing: "cubic-bezier(0.55, 0, 0.12, 1)" },
  /** 표지가 넘어가는 것 */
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
/** 넘어가는 표지의 원근. 표지 폭의 몇 배 거리에서 보는지 */
const DISTANCE = 5;

export interface OpeningParts {
  /** 창 전체. 짧은 페이드에만 쓴다 */
  root: HTMLElement;
  paper: HTMLElement;
  /** 속지 위에 덮여 메모 화면의 색이 되는 면 */
  tint: HTMLElement;
  /** 표지의 자리와 크기 */
  leaf: HTMLElement;
  /** 표지의 넘어간 정도 */
  hinge: HTMLElement;
  front: HTMLElement;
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
    const { paper, tint, leaf, hinge, page } = this.parts;
    const cover = this.cover!;
    const [width, height] = [paper.offsetWidth, paper.offsetHeight];
    this.dress(cover);
    leaf.style.visibility = "";
    this.at.fade = 1;

    const place = (t: number) =>
      `translate3d(${mix(cover.left, 0, t).toFixed(2)}px,${mix(cover.top, 0, t).toFixed(2)}px,0)`;
    const scale = (w: number, h: number, t: number) =>
      ` scale(${(mix(cover.width, width, t) / w).toFixed(5)},${(mix(cover.height, height, t) / h).toFixed(5)})`;
    const lasts = target ? OPENING : CLOSING;
    this.run("grow", target, lasts.grow, [
      [paper, (t) => ({ transform: place(t) + scale(width, height, t) })],
      [leaf, (t) => ({ transform: place(t) + scale(cover.width, cover.height, t) })],
      [tint, (t) => ({ opacity: t })],
    ]);
    this.run("turn", target, lasts.turn, [
      [
        hinge,
        (t) => ({
          transform: `perspective(${cover.width * DISTANCE}px) rotateY(${(-180 * t).toFixed(2)}deg)`,
        }),
      ],
    ]);
    this.run("page", target, lasts.page, [[page, (t) => ({ opacity: t })]]);
    this.settle();
  }

  private fade(target: 0 | 1) {
    const { root, paper, tint, leaf, page } = this.parts;
    // 책이 놓여 있던 자리에서 시작하면 화면을 채운 채로 떠오른다. 닫을 때는 보이던 그대로 사라진다
    if (target && this.at.grow === 0) this.at.fade = 0;
    Object.assign(this.at, { grow: 1, turn: 1, page: 1 });
    leaf.style.visibility = "hidden";
    paper.style.transform = "";
    tint.style.opacity = page.style.opacity = "1";
    this.run("fade", target, { duration: FADE_MS, easing: "ease" }, [[root, (t) => ({ opacity: t })]]);
    this.settle();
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
        // 다 넘어간 표지는 화면 왼쪽 바깥에 있다
        if (target) this.parts.leaf.style.visibility = "hidden";
        this.onDone(target === 1);
      },
      () => {},
    );
  }

  /** 책장의 표지를 그대로 옮겨 입힌다. 이미 받은 이미지라 새로 내려받지 않는다 */
  private dress({ width, height, face, color, ink }: RestingCover) {
    const { leaf, front } = this.parts;
    const size = [`${width}px`, `${height}px`] as const;
    if (front.firstChild && leaf.style.width === size[0] && leaf.style.height === size[1]) return;
    [leaf.style.width, leaf.style.height] = size;
    front.style.setProperty("--w", size[0]);
    front.style.setProperty("--c", color);
    front.style.setProperty("--ink", ink);
    const copy = face.cloneNode(true) as HTMLElement;
    copy.removeAttribute("style");
    copy.removeAttribute("data-face");
    // 나중에 해독하면 첫 프레임이 빈다
    for (const image of copy.querySelectorAll("img")) image.decoding = "sync";
    front.replaceChildren(copy);
  }
}
