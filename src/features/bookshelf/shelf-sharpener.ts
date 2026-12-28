import { loadTitleFont } from "@/lib/fonts";
import { CoverLoader } from "./cover-loader";
import { isSharperCopy, loadSharp, rejectSharp } from "./sharp-image";

/** 책등은 멎고 나서 이만큼(ms) 더 조용하면 받기 시작한다. L 이 떠오르는 시간(200ms)보다 길다 */
const SETTLE_MS = 250;
/** 한 번에 받는 책등의 수 */
const PARALLEL = 3;
/** 이보다 더 펼쳐진 뒤에 온 XL 은 서서히 떠오르게 한다 */
const FADE_AFTER = 0.3;
const FADE_MS = 320;

export interface CoverTarget {
  id: string;
  /** L 주소 */
  url: string;
}

interface Host {
  /** 그려져 있는 표지 면 */
  coverOf: (id: string) => HTMLElement | undefined;
  openness: (id: string) => number;
}

/**
 * L 위에 XL 을 겹친다. L 은 그대로 두므로 자리도 크기도 바뀌지 않고, 비는 순간도 없다.
 * - 표지: 펼치기 전에 받아 접힌 표지에 미리 겹쳐 둔다. 펼치는 동안에는 할 일이 없다.
 * - 책등: 책장이 멎고 표지를 다 받은 뒤에만 받는다. 움직이기 시작하면 그만둔다.
 */
export class ShelfSharpener {
  private readonly covers = new CoverLoader(() => this.update());
  private targets: readonly CoverTarget[] = [];
  /** 곧 보일 책 제목. 글꼴은 표지를 다 받은 뒤에 받는다 */
  private titles: readonly string[] = [];
  private readonly layers = new Map<string, { url: string; image: HTMLImageElement }>();
  private readonly spines = new WeakMap<HTMLElement, { url: string; image: HTMLImageElement }>();
  private waiting: (() => HTMLElement[]) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private run: AbortController | null = null;
  private held = false;
  private waiters: { done: () => boolean; resolve: () => void }[] = [];

  constructor(private readonly host: Host) {}

  /** 책장 위에서 다른 것이 움직이는 동안 붙들어 둔다. 그림을 받아 끼우지 않고, 놓으면 이어서 한다 */
  hold(held: boolean) {
    if (held === this.held) return;
    this.held = held;
    if (held) this.pause();
    this.covers.hold(held);
    this.update();
  }

  // ── 표지 ──

  /** 곧 펼칠 표지(중요한 것부터). 여기 없는 표지는 접히고 나면 L 로 되돌린다 */
  aim(targets: readonly CoverTarget[], delay = 0, titles: readonly string[] = []) {
    this.targets = targets;
    this.titles = titles;
    this.covers.want(
      targets.map(({ url }) => url),
      delay,
    );
    this.update();
  }

  /** 펼친 책의 표지를(all 이면 옆 책의 것까지) 받아 겹쳤거나 받지 못한 것이 정해질 때까지 기다린다 */
  loaded(all: boolean) {
    const done = () => (all ? !this.covers.isBusy : this.covers.isFirstDone);
    if (done()) return Promise.resolve();
    return new Promise<void>((resolve) => this.waiters.push({ done, resolve }));
  }

  /** 다 받은 표지를 겹치고, 필요 없어진 표지를 걷는다 */
  update() {
    if (this.held) return;
    for (const [id, { url, image }] of this.layers) {
      if (this.host.openness(id) > 0 || this.covers.has(url)) continue;
      image.remove();
      this.layers.delete(id);
    }
    for (const target of this.targets) this.overlay(target);
    this.waiters = this.waiters.filter(({ done, resolve }) => {
      if (!done()) return true;
      resolve();
      return false;
    });
    if (this.covers.isBusy) return;
    if (this.titles.length && document.readyState === "complete") {
      loadTitleFont(this.titles);
      this.titles = [];
    }
    if (this.waiting) {
      const faces = this.waiting;
      this.waiting = null;
      void this.sharpenSpines(faces());
    }
  }

  private overlay({ id, url }: CoverTarget) {
    const image = this.covers.get(url);
    const base = image && this.host.coverOf(id)?.querySelector<HTMLImageElement>("img");
    if (!image || !base?.naturalHeight || image.parentNode === base.parentNode) return;
    if (!isSharperCopy(image, base)) {
      rejectSharp(url);
      return;
    }
    this.layers.get(id)?.image.remove();
    base.after(image);
    this.layers.set(id, { url, image });
    if (this.host.openness(id) > FADE_AFTER) image.animate([{ opacity: 0 }, {}], FADE_MS);
  }

  // ── 책등 ──

  /** 책장이 멎었다. 받을 책등은 정말 받기 시작할 때 묻는다(중요한 것부터) */
  settle(spines: () => HTMLElement[]) {
    this.pause();
    if (this.held) return;
    this.timer = setTimeout(() => {
      this.waiting = spines;
      this.update();
    }, SETTLE_MS);
  }

  pause() {
    clearTimeout(this.timer);
    this.waiting = null;
    this.run?.abort();
    this.run = null;
  }

  dispose() {
    this.pause();
    this.aim([]);
  }

  private async sharpenSpines(faces: HTMLElement[]) {
    const { signal } = (this.run = new AbortController());
    const worker = async () => {
      for (let face = faces.shift(); face && !signal.aborted; face = faces.shift())
        await this.sharpenSpine(face, signal);
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  }

  private async sharpenSpine(face: HTMLElement, signal: AbortSignal) {
    const base = face.querySelector<HTMLImageElement>("img[data-ready]");
    const url = base?.getAttribute("src");
    if (this.spines.get(face)?.url === url) return;
    this.spines.get(face)?.image.remove();
    this.spines.delete(face);
    if (!base || !url) return;
    const image = await loadSharp(base, url, signal);
    if (!image || signal.aborted || !base.isConnected) return;
    base.after(image);
    this.spines.set(face, { url, image });
  }
}
