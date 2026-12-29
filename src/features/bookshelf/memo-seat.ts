// 태블릿의 자판이 떠 있는 동안 메모 창을 보이는 자리로 줄여 옮긴다. 휴대폰은 화면을 다 쓰는 창이라 memo.module.css 만으로 맞는다.
// 뒤집히는 표지(memo-opening.ts)는 창의 자리를 재서 오가므로, 그 움직임과 어긋나지 않을 때만 자리를 바꾼다.
//   여는 중   내용이 아직 보이지 않으면 창을 곧바로 옮겨 둔다. 표지는 지금 모습에서 새 자리로 이어 간다(MemoOpening.refit).
//             내용이 나타나기 시작했으면 다 열린 뒤에 옮긴다
//   다 열림   지금 자리에서 새 자리로 미끄러진다
//   닫는 중   그대로 둔다. 창이 있던 자리에서 책으로 돌아간다

import { isPhone } from "@/components/phone-dialog";
import { stepParts } from "@/components/steps";

/** 휴대폰의 위쪽 창이 내려오는 것(top-dialog.module.css)과 같은 시간과 곡선 */
const GLIDE = { duration: 300, easing: "cubic-bezier(0.2, 0, 0, 1)" };

export class MemoSeat {
  private phase: "opening" | "open" | "closing" = "opening";
  /** 보이는 자리. 자판이 없으면 null */
  private area: { top: number; height: number } | null = null;
  private glide: Animation | null = null;

  constructor(private readonly popup: HTMLElement) {}

  /** 보이는 자리가 바뀌었다 */
  readonly fit = (keyboard: boolean, { offsetTop, height }: VisualViewport) => {
    this.area = keyboard ? { top: offsetTop, height } : null;
    this.sit();
  };

  /** 여닫기 시작하거나 다 열렸다. 표지가 떠나기(자리를 재기) 전에 부른다 */
  turn(phase: MemoSeat["phase"]) {
    this.phase = phase;
    this.sit();
  }

  private sit() {
    const { popup, area, phase } = this;
    if (phase === "closing" || isPhone()) return;
    if (phase === "opening") {
      const shown = stepParts(popup, 1).some((part) => getComputedStyle(part).opacity !== "0");
      if (!shown) this.place(area);
      return;
    }
    const from = popup.getBoundingClientRect();
    this.place(area);
    const to = popup.getBoundingClientRect();
    if (Math.abs(from.top - to.top) < 0.5 && Math.abs(from.height - to.height) < 0.5) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const look = ({ top, height }: DOMRect) => ({
      top: `${top}px`,
      height: `${height}px`,
      bottom: "auto",
      marginBlock: "0",
    });
    this.glide = popup.animate([look(from), look(to)], GLIDE);
  }

  private place(area: MemoSeat["area"]) {
    this.glide?.cancel();
    this.glide = null;
    this.popup.toggleAttribute("data-seated", area !== null);
    if (!area) return;
    this.popup.style.setProperty("--seat-top", `${area.top}px`);
    this.popup.style.setProperty("--seat-height", `${area.height}px`);
  }
}
