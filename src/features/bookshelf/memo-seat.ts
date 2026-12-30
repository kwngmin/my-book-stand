// 태블릿의 자판이 떠 있는 동안 메모 창을 위로 옮긴다. 크기는 그대로 두고, 창의 아래 끝까지 보일 만큼만 옮긴다.
// 위쪽은 화면을 넘지 않으므로 창이 남은 자리보다 크면 나머지는 자판이 덮는다. 휴대폰은 화면을 다 쓰는 창이라 옮기지 않는다.
// 뒤집히는 표지(memo-opening.ts)는 창 바탕의 자리를 재서 오가므로, 그 움직임과 어긋나지 않을 때만 자리를 바꾼다.
//   여는 중   내용이 아직 보이지 않으면 곧바로 옮겨 둔다. 표지는 지금 모습에서 새 자리로 이어 간다(MemoOpening.refit).
//             내용이 나타나기 시작했으면 다 열린 뒤에 옮긴다
//   다 열림   자판의 높이가 정해지면 지금 자리에서 새 자리로 한 번에 미끄러진다
//   닫는 중   있던 자리에 멈춰 두고, 표지가 거기서 책으로 돌아간다

import { isPhone, KEYBOARD_QUIET } from "@/components/phone-dialog";
import { stepParts } from "@/components/steps";
import styles from "./memo.module.css";

/** 휴대폰의 위쪽 창이 내려오는 것(top-dialog.module.css)과 같은 시간과 곡선 */
const GLIDE = {
  duration: 300,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
  /** 없으면 WebKit(27.2)이 끝나기 직전의 한 프레임에 떠난 자리를 돌려줄 때가 있다 */
  fill: "both",
} as const;

export class MemoSeat {
  private phase: "opening" | "open" | "closing" = "opening";
  /** 보이는 자리. 자판이 없으면 null */
  private area: { top: number; height: number } | null = null;
  /** 위로 옮긴 만큼(px)과, 그것을 정할 때 보이던 높이 */
  private lift = 0;
  private liftedFor = 0;
  private glides: Animation[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** 함께 옮기는 것. 창의 바탕과 그 위의 메모 */
  private readonly parts: HTMLElement[];

  constructor(
    private readonly popup: HTMLElement,
    /** 여는 도중에 자리가 바뀌었다 */
    private readonly onMoved: () => void,
  ) {
    this.parts = [styles.surface, styles.page].map((name) => popup.querySelector<HTMLElement>(`.${name}`)!);
  }

  /** 보이는 자리가 바뀌었다. 자판이 오르내리는 동안 여러 번 불려도 다 열린 창은 한 번만 움직인다 */
  readonly fit = (keyboard: boolean, { offsetTop, height }: VisualViewport) => {
    this.area = keyboard ? { top: offsetTop, height } : null;
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.phase === "open" && !isPhone()) this.timer = setTimeout(this.settle, KEYBOARD_QUIET);
    else this.sit();
  };

  /** 여닫기 시작하거나 다 열렸다. 표지가 떠나기(자리를 재기) 전에 부른다 */
  turn(phase: MemoSeat["phase"]) {
    this.phase = phase;
    if (phase === "closing") {
      this.dispose();
      this.place(this.liftNow());
    } else if (this.timer === undefined) this.sit();
  }

  dispose() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private readonly settle = () => {
    this.timer = undefined;
    this.sit();
  };

  private sit() {
    const { popup, phase } = this;
    if (phase === "closing") return;
    if (isPhone()) return this.place(0);
    if (phase === "opening") {
      const shown = stepParts(popup, 1).some((part) => getComputedStyle(part).opacity !== "0");
      if (shown) return;
      const before = this.lift;
      this.place(this.wanted());
      if (this.lift !== before) this.onMoved();
      return;
    }
    const to = this.wanted();
    if (Math.abs(this.lift - to) < 0.5) return; // 이미 거기 있거나 가는 중이다
    const from = this.liftNow();
    this.place(to);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames = [from, to].map((lift) => ({ transform: `translateY(${-lift}px)` }));
    this.glides = this.parts.map((part) => {
      const glide = part.animate(frames, GLIDE);
      glide.onfinish = () => glide.cancel(); // 마지막 자리는 --lift 에 적혀 있다
      return glide;
    });
  }

  /** 옮길 만큼. popup 은 옮기지 않으므로 언제나 자판이 없을 때의 자리다 */
  private wanted() {
    const { area, lift, liftedFor } = this;
    this.liftedFor = area?.height ?? 0;
    if (!area) return 0;
    const { top, bottom } = this.popup.getBoundingClientRect();
    const wanted = Math.max(0, Math.min(bottom - area.top - area.height, top - area.top));
    // 자판은 그대로인데 브라우저가 글 쓰는 줄을 보이려고 화면을 밀었다. 도로 내려가면 그 줄이 다시 가린다
    return area.height === liftedFor ? Math.max(lift, wanted) : wanted;
  }

  /** 미끄러지는 도중이면 지금 자리 */
  private liftNow() {
    if (!this.glides.some(({ playState }) => playState === "running")) return this.lift;
    return this.popup.getBoundingClientRect().top - this.parts[0]!.getBoundingClientRect().top;
  }

  private place(lift: number) {
    for (const glide of this.glides) glide.cancel();
    this.glides = [];
    this.lift = lift;
    this.popup.toggleAttribute("data-lifted", lift > 0);
    this.popup.style.setProperty("--lift", `${lift}px`);
  }
}
