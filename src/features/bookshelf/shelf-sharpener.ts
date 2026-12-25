import { loadSharp } from "./sharp-image";

/** 멎고 나서 이만큼(ms) 더 조용하면 받기 시작한다. L 이 떠오르는 시간(200ms)보다 길다 */
const SETTLE_MS = 250;
/** 한 번에 받는 책등의 수 */
const PARALLEL = 3;

/**
 * 책장이 멎은 동안에만 L 위에 XL 을 겹친다. L 은 그대로 두므로 자리도 크기도 바뀌지 않고, 비는 순간도 없다.
 * 움직이기 시작하면 받던 것을 그만둔다. 이미 겹친 것은 그대로 함께 움직인다.
 */
export class ShelfSharpener {
  private readonly layers = new WeakMap<HTMLElement, { url: string; image: HTMLImageElement }>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private run: AbortController | null = null;

  /** 책장이 멎었다. 받을 면은 정말 받기 시작할 때 묻는다(중요한 것부터) */
  settle(faces: () => HTMLElement[]) {
    this.pause();
    this.timer = setTimeout(() => void this.sharpen(faces()), SETTLE_MS);
  }

  pause() {
    clearTimeout(this.timer);
    this.run?.abort();
    this.run = null;
  }

  /** 겹친 XL 을 걷어 L 로 되돌린다 */
  clear(face: HTMLElement) {
    this.layers.get(face)?.image.remove();
    this.layers.delete(face);
  }

  private async sharpen([first, ...rest]: HTMLElement[]) {
    if (!first) return;
    const { signal } = (this.run = new AbortController());
    await this.cover(first, signal);
    const worker = async () => {
      for (let face = rest.shift(); face && !signal.aborted; face = rest.shift())
        await this.cover(face, signal);
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  }

  private async cover(face: HTMLElement, signal: AbortSignal) {
    const base = face.querySelector<HTMLImageElement>("img[data-ready]");
    const url = base?.getAttribute("src");
    if (this.layers.get(face)?.url === url) return;
    this.clear(face);
    if (!base || !url) return;
    const image = await loadSharp(base, url, signal);
    if (!image || signal.aborted || !base.isConnected) return;
    base.after(image);
    this.layers.set(face, { url, image });
  }
}
