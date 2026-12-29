// 레일이 접힌 모습과 펼친 모습 사이를 오가는 움직임.
//
// 진행(0 접힘 ~ 1 펼침) 하나를 스프링으로 움직이고, 레일의 조각들을 거기에 맞춘다. transform 과 opacity 만 쓰는
// 웹 애니메이션이라 화면을 옮기느라 바쁜 동안에도 합성 스레드에서 이어지고, 도중에 되돌리면 그 자리와 빠르기에서 이어진다.
// 펼친 배치(data-wide)는 레일의 몇 조각만 다시 놓는다. 레일은 폭과 상관없이 내용 위에 겹치고 내용은 건드리지 않는다.
// 내용을 옆으로 밀면 화면 밖으로 넘친 만큼 스크롤 막대가 생겼다 사라진다.

import { springAt, type PressState } from "@/features/bookshelf/cover-press";

/** 내비게이션이 레일인 화면. navigation.module.css 와 같은 조건 */
export const RAIL = "(min-width: 640px), (min-width: 540px) and (max-height: 480px)";

/** 머터리얼 3 의 표준 스프링(StandardMotionTokens) 중 fast spatial. Compose 의 WideNavigationRail 이 위에 겹칠 때 쓴다 */
const SPRING = { damping: 0.9, stiffness: 1400 };

/** 스프링을 이만큼(ms)마다 적어 둔다 */
const SAMPLE_MS = 16;
/** 남은 차이가 이보다 작으면 멎은 것이다. 가장 많이 움직이는 것에서도 0.2px 이 안 된다 */
const REST = 0.001;

type Frame = (p: number) => Keyframe;

const lerp = (from: number, to: number, p: number) => from + (to - from) * p;
/** p 가 from 에서 to 까지 가는 동안 0 에서 1 로 */
const ramp = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));

interface Place {
  /** 고른 표시의 크기와 가운데 */
  width: number;
  height: number;
  center: number;
}

const parts = (nav: HTMLElement, name: string) => [
  ...nav.querySelectorAll<HTMLElement>(`[data-part="${name}"]`),
];
const placesOf = (nav: HTMLElement): Place[] =>
  parts(nav, "tone").map((tone) => {
    const { width, height, top } = tone.getBoundingClientRect();
    return { width, height, center: top + height / 2 };
  });

export class RailMotion {
  private open = false;
  private from: PressState = { x: 0, v: 0 };
  private steps: number[] = [];
  /** 움직이는 동안의 애니메이션. 첫 것이 시계다 */
  private running = new Map<HTMLElement, Animation>();

  constructor(private readonly nav: HTMLElement) {}

  /** 펼치거나 접는다. 움직이던 중이면 지금 모습에서 이어진다 */
  set(open: boolean, still = false) {
    if (open === this.open && !still) return;
    const now = this.state();
    const moving = this.running.size > 0;
    this.open = open;
    if (still || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return this.settle();

    // 배치를 재려고 멈춘다. 같은 프레임 안에서 다시 떠나므로 그 사이는 보이지 않는다
    this.stop();
    this.from = now;
    this.steps = this.sample();
    // 그냥 두면 첫 그림이 준비될 때까지 두세 프레임을 기다린다. 멎어 있었으면 괜찮지만, 움직이던 중이면 멈칫한다
    const since = moving ? document.timeline.currentTime : null;
    for (const [element, frame] of this.moves()) this.run(element, frame, since);
    const clock = this.clock!;
    clock.onfinish = () => this.clock === clock && this.settle();
  }

  private get clock(): Animation | undefined {
    return this.running.values().next().value;
  }

  /** 지금 화면에 보이는 진행과 그 빠르기 */
  private state(): PressState {
    const at = this.clock?.currentTime;
    if (at == null) return { x: this.open ? 1 : 0, v: 0 };
    return springAt(this.from, this.open ? 1 : 0, SPRING, Number(at));
  }

  private sample() {
    const target = this.open ? 1 : 0;
    const omega = Math.sqrt(SPRING.stiffness) / 1000;
    const steps = [this.from.x];
    for (let t = SAMPLE_MS; ; t += SAMPLE_MS) {
      const { x, v } = springAt(this.from, target, SPRING, t);
      if (Math.abs(x - target) + Math.abs(v) / omega < REST) return [...steps, target];
      steps.push(x);
    }
  }

  /** since 부터 움직이고 있던 것으로 친다. 없으면 준비되는 대로 떠난다 */
  private run(element: HTMLElement, frame: Frame, since: CSSNumberish | null) {
    const animation = element.animate(this.steps.map(frame), {
      duration: (this.steps.length - 1) * SAMPLE_MS,
      fill: "both",
    });
    if (since !== null) animation.startTime = since;
    this.running.set(element, animation);
  }

  private stop() {
    for (const animation of this.running.values()) animation.cancel();
    this.running.clear();
  }

  /** 멎은 모습은 CSS 가 그린다 */
  private settle() {
    this.nav.toggleAttribute("data-wide", this.open);
    this.stop();
  }

  /** 두 배치를 견주어 조각마다의 움직임을 정한다. 끝나면 펼친 배치로 둔다 */
  private moves() {
    const { nav } = this;
    nav.removeAttribute("data-wide");
    const narrow = nav.offsetWidth;
    const closed = placesOf(nav);
    nav.setAttribute("data-wide", "");
    const opened = placesOf(nav);
    const travel = nav.offsetWidth - narrow;
    const moves: [HTMLElement, Frame][] = [];
    const add = (name: string, frameOf: (i: number) => Frame) =>
      parts(nav, name).forEach((element, i) => moves.push([element, frameOf(i)]));
    add("sheet", () => (p) => ({
      transform: `translateX(${(travel * (p - 1)).toFixed(3)}px)`,
      // 바탕의 색이 내용과 달라 떠나는 동안 드러난다
      opacity: ramp(p, 0, 0.3),
    }));
    add("scrim", () => (p) => ({ opacity: ramp(p, 0, 1) }));
    add("menu", () => (p) => ({ opacity: 1 - ramp(p, 0.2, 0.7) }));
    add("menu-open", () => (p) => ({ opacity: ramp(p, 0.2, 0.7) }));
    add("item", (i) => {
      const by = closed[i]!.center - opened[i]!.center;
      return (p) => ({ transform: `translateY(${(by * (1 - p)).toFixed(3)}px)` });
    });
    add("tone", (i) => {
      const [x, y] = [closed[i]!.width / opened[i]!.width, closed[i]!.height / opened[i]!.height];
      return (p) => ({ transform: `scale(${lerp(x, 1, p).toFixed(4)}, ${lerp(y, 1, p).toFixed(4)})` });
    });
    add("under", () => (p) => ({ opacity: 1 - ramp(p, 0, 0.4) }));
    add("label", () => (p) => ({
      opacity: ramp(p, 0.3, 0.9),
      transform: `translateX(${(-8 * (1 - p)).toFixed(3)}px)`,
    }));
    const [face] = parts(nav, "fab-face");
    if (face) {
      const by = face.offsetWidth - face.offsetHeight;
      add("fab-face", () => (p) => ({ transform: `translateX(${(by * (p - 1)).toFixed(3)}px)` }));
      // 판이 움직인 만큼 되돌려 글자는 제자리에서 드러난다
      add("fab-label", () => (p) => ({
        opacity: ramp(p, 0.3, 0.9),
        transform: `translateX(${(by * (1 - p)).toFixed(3)}px)`,
      }));
    }
    return moves;
  }
}
