import { fetchSharp } from "./sharp-image";

/** 첫 표지를 받은 뒤 나머지를 한 번에 받는 수 */
const PARALLEL = 2;

export interface PreloadPlan {
  /** 가는 쪽 · 지나온 쪽으로 미리 받아 둘 표지의 수 */
  ahead: number;
  behind: number;
  /** 책장이 이만큼(ms) 한 책에 머물러야 받기 시작한다 */
  delay: number;
}

interface Conditions {
  saveData?: boolean;
  effectiveType?: string;
  /** Mbps */
  downlink?: number;
  /** GB */
  deviceMemory?: number;
}

/**
 * 표지를 몇 권까지 미리 받을지. 해독한 XL 한 장이 약 4MB 이므로 많아도 6장(약 24MB)만 들고 있는다.
 * 데이터를 아끼거나 아주 느리면 펼친 책만 받는다.
 */
export function preloadPlan({ saveData, effectiveType = "4g", downlink = 10, deviceMemory = 8 }: Conditions) {
  if (saveData || effectiveType !== "4g") return { ahead: 0, behind: 0, delay: 250 } satisfies PreloadPlan;
  if (downlink < 3 || deviceMemory <= 2) return { ahead: 2, behind: 1, delay: 0 } satisfies PreloadPlan;
  return { ahead: 3, behind: 2, delay: 0 } satisfies PreloadPlan;
}

/** 미리 받을 순서. 가운데 책, 가는 쪽 두 권, 지나온 쪽 한 권, 나머지 */
export function preloadOrder(
  center: number,
  direction: number,
  { ahead, behind }: PreloadPlan,
  total: number,
) {
  const steps = [0, 1, 2, -1, 3, -2].filter((step) => step <= ahead && -step <= behind);
  return steps.map((step) => center + step * direction).filter((i) => i >= 0 && i < total);
}

/** 곧 펼칠 표지의 XL 을 받아 해독해 둔다. 더는 필요 없는 것은 받던 것도 그만두고 놓아준다 */
export class CoverLoader {
  private readonly entries = new Map<
    string,
    { image: HTMLImageElement | null; done: boolean; abort: AbortController }
  >();
  private wanted: readonly string[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private held = false;

  constructor(private readonly onChange: () => void) {}

  /** urls(L 주소)를 앞에서부터 받는다. 여기 없는 것은 버린다 */
  want(urls: readonly string[], delay = 0) {
    clearTimeout(this.timer);
    this.wanted = urls;
    for (const [url, { abort }] of this.entries) {
      if (urls.includes(url)) continue;
      abort.abort();
      this.entries.delete(url);
    }
    if (delay > 0) this.timer = setTimeout(this.pump, delay);
    else this.pump();
  }

  /** 붙들고 있는 동안에는 새로 받지 않는다. 받던 것은 마저 받는다 */
  hold(held: boolean) {
    this.held = held;
    this.pump();
  }

  get(url: string) {
    return this.entries.get(url)?.image ?? null;
  }

  has(url: string) {
    return this.wanted.includes(url);
  }

  /** 가장 먼저 받을 표지(펼친 책)가 왔거나 받지 못한 것이 정해졌는지 */
  get isFirstDone() {
    const [first] = this.wanted;
    return first === undefined || this.entries.get(first)?.done === true;
  }

  get isBusy() {
    return this.wanted.some((url) => !this.entries.get(url)?.done);
  }

  private pump = () => {
    const [first] = this.wanted;
    if (first === undefined || this.held) return;
    if (!this.entries.has(first)) this.load(first, "high");
    // 지금 펼칠 표지가 다 올 때까지 다른 표지가 통신을 나눠 쓰지 않는다
    if (!this.entries.get(first)!.done) return;
    let loading = [...this.entries.values()].filter(({ done }) => !done).length;
    for (const url of this.wanted) {
      if (loading >= PARALLEL) return;
      if (this.entries.has(url)) continue;
      this.load(url, "low");
      loading++;
    }
  };

  private load(url: string, priority: "high" | "low") {
    const entry = { image: null as HTMLImageElement | null, done: false, abort: new AbortController() };
    this.entries.set(url, entry);
    void fetchSharp(url, entry.abort.signal, priority).then((image) => {
      if (this.entries.get(url) !== entry) return;
      entry.image = image;
      entry.done = true;
      this.pump();
      this.onChange();
    });
  }
}
