// 펼친 책을 누르는 동안 책이 살짝 작아지고, 떼면 그때의 크기에서 이어서 돌아온다.
//
// 책장의 움직임(shelf-motion.ts)이나 뒤집힘(memo-opening.ts)과 섞이지 않게, 책의 두 면을 담은 상자의 scale 만 따로 움직인다.
// 웹 애니메이션이라 합성 스레드에서 이어지고 React 는 다시 그리지 않는다. 상자의 레이어는 책이 펼쳐질 때 이미 생겨 있다(bookshelf.module.css).

interface Spring {
  damping: number;
  stiffness: number;
}
/** 크기와 그 빠르기(1/ms) */
export interface PressState {
  x: number;
  v: number;
}

/** 누르고 있는 동안의 크기. 휴대폰의 표지(폭 200px 안팎)에서 양옆이 4px, 데스크톱에서 6px 쯤 들어간다 */
export const PRESSED = 0.96;
/** 머터리얼 3 의 표준 스프링(StandardMotionTokens). 누를 때는 버튼에 쓰는 fast spatial */
const DOWN: Spring = { damping: 0.9, stiffness: 1400 };
/** 뗄 때는 화면의 일부를 덮는 것에 쓰는 default spatial. 천천히 떠나는 뒤집힘과 겹쳐 한 동작이 된다 */
const UP: Spring = { damping: 0.9, stiffness: 700 };

/** 스프링을 이만큼(ms)마다 적어 둔다 */
const SAMPLE_MS = 8;
/** 남은 차이가 이보다 작으면 멎은 것이다. 가장 큰 표지에서도 0.2px 이 안 된다 */
const REST = 0.0003;

/** 덜 감쇠한 스프링의 정확한 해. from 에서 떠나 t(ms) 뒤의 모습 */
export function springAt(from: PressState, target: number, { damping, stiffness }: Spring, t: number) {
  const omega = Math.sqrt(stiffness) / 1000;
  const decay = damping * omega;
  const beat = omega * Math.sqrt(1 - damping * damping);
  const d = from.x - target;
  const e = Math.exp(-decay * t);
  const [cos, sin] = [Math.cos(beat * t), Math.sin(beat * t)];
  return {
    x: target + e * (d * cos + ((from.v + decay * d) / beat) * sin),
    v: e * (from.v * cos - ((decay * from.v + omega * omega * d) / beat) * sin),
  };
}

/** 스프링이 멎을 때까지의 크기를 SAMPLE_MS 마다. 마지막은 꼭 target 이다 */
export function springSteps(from: PressState, target: number, spring: Spring) {
  const omega = Math.sqrt(spring.stiffness) / 1000;
  const steps = [from.x];
  for (let t = SAMPLE_MS; ; t += SAMPLE_MS) {
    const { x, v } = springAt(from, target, spring, t);
    if (Math.abs(x - target) + Math.abs(v) / omega < REST) break;
    steps.push(x);
  }
  return [...steps, target];
}

interface Running {
  animation: Animation;
  from: PressState;
  target: number;
  spring: Spring;
}

export class CoverPress {
  private element: HTMLElement | null = null;
  private running: Running | null = null;
  private frame = 0;

  /** 누른 순간. 돌아오던 중이면 지금 크기에서 다시 작아진다 */
  down(element: HTMLElement) {
    cancelAnimationFrame(this.frame);
    const now = this.element === element ? this.state() : { x: 1, v: 0 };
    this.run(element, now, PRESSED, DOWN);
  }

  /**
   * 뗐거나 그만두었다. 돌아오기는 이 프레임이 그려지기 직전에 시작한다. 메모를 그리느라 프레임이 늦어지는 동안에도
   * 화면에서는 누르던 움직임이 이어지고 있으므로, 그때 다시 읽어야 보이던 크기에서 이어진다
   */
  up() {
    if (!this.running || this.running.target === 1) return;
    this.back(this.element!);
  }

  /** 책장에서 떼어 낸 표지(memo-opening.ts)가 이어받아 돌아온다. 작아져 있지 않으면 아무 일도 없다 */
  handTo(element: HTMLElement) {
    if (this.running) this.back(element);
  }

  /** 곧바로 원래 크기로 둔다 */
  clear() {
    cancelAnimationFrame(this.frame);
    this.running?.animation.cancel();
    this.running = this.element = null;
  }

  private back(element: HTMLElement) {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.run(element, this.state(), 1, UP));
  }

  /** 지금 화면에 보이는 크기와 빠르기 */
  private state(): PressState {
    if (!this.running) return { x: 1, v: 0 };
    const { animation, from, target, spring } = this.running;
    if (animation.playState === "finished") return { x: target, v: 0 };
    return springAt(from, target, spring, Number(animation.currentTime ?? 0));
  }

  private run(element: HTMLElement, from: PressState, target: number, spring: Spring) {
    const before = this.running?.animation;
    const steps = springSteps(from, target, spring);
    const animation = element.animate(
      steps.map((x) => ({ scale: x.toFixed(5) })),
      { duration: (steps.length - 1) * SAMPLE_MS, fill: "forwards" },
    );
    before?.cancel();
    this.element = element;
    const running = (this.running = { animation, from, target, spring });
    // 다 돌아오면 흔적을 남기지 않는다. 누르고 있으면 작은 채로 머문다
    animation.onfinish = () => {
      if (target === 1 && this.running === running) this.clear();
    };
  }
}
