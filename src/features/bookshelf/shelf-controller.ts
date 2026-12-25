import type { KeyboardEvent, MouseEvent } from "react";
import { isSameGeometry, preferThinNeighbor, type ShelfGeometry, type ShelfWindow } from "./shelf-geometry";
import { faceScales, ShelfMotion } from "./shelf-motion";
import { ShelfSharpener } from "./shelf-sharpener";
import { needsSharp } from "./sharp-image";

/** 이만큼 움직여야 끌기로 본다(그 아래는 클릭) */
const DRAG_THRESHOLD = 5;
/** 놓는 빠르기는 마지막 이만큼(ms)의 움직임으로 잰다 */
const VELOCITY_MS = 80;
const WHEEL_GAIN = 0.6;
/** 휠이 이만큼(ms) 조용하면 멈춘 것으로 본다 */
const WHEEL_REST_MS = 90;
/** 이보다 조금 돌린 휠은 떨림으로 본다(px) */
const MIN_WHEEL_TURN = 4;
/** 이만큼 펼쳐지면 책 이름을 보여 준다 */
const CAPTION_AT = 0.3;

export interface ShelfView {
  window: ShelfWindow;
  /** 책 이름을 보여 줄 책 */
  activeId: string | null;
  /** 멈출 책(낭독기에 알린다) */
  cursorId: string | null;
}

interface ShelfInput {
  year: number;
  geometry: ShelfGeometry;
  /** 펼친 책이 올라서는 높이(px) */
  lift: number;
  halfView: number;
  /** 가운데로 데려올 책 */
  focusId: string | null;
}

interface BookNode {
  root: HTMLElement;
  spine: HTMLElement;
  cover: HTMLElement;
  x: number;
  lift: number;
  open: number;
  opacity: number;
  scaleX: number;
  scaleY: number;
}

/** 눈금이 있는 마우스 휠인지. 트랙패드는 잘게 쪼개진 값을 이어서 보낸다 */
const isNotch = (e: WheelEvent, raw: number) => {
  if (e.deltaMode === 1) return Number.isInteger(raw);
  const legacy = Math.abs((e as WheelEvent & { wheelDelta?: number }).wheelDelta ?? 0);
  return Math.abs(raw) >= 50 && legacy > 0 && legacy % 120 === 0;
};

/**
 * ShelfMotion 의 계산을 화면에 옮기고 손가락 · 휠 · 키를 전달한다.
 * 한 프레임에 한 번만 그리고, 바뀐 값만 쓴다. 움직이는 동안 React 는 그릴 범위가 바뀔 때만 다시 그린다.
 */
export class ShelfController {
  readonly motion: ShelfMotion;
  view: ShelfView;
  private readonly nodes = new Map<string, BookNode>();
  private usedFocus: string | null = null;
  /** 지금 끌고 있는 손가락을 놓은 것으로 친다 */
  private cancelDrag: () => void = () => {};
  private shownYear: number | null = null;
  private track: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  private trackTransform = "";
  private trackOpacity = -1;
  private dragged = false;
  private waiters: { done: () => boolean; resolve: () => void }[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly sharpener = new ShelfSharpener();
  /** 커버플로우가 보이는 중인지. 목록을 보는 동안에는 큰 이미지를 받지 않는다 */
  private visible = true;

  constructor(geometry: ShelfGeometry) {
    this.motion = new ShelfMotion(geometry);
    this.motion.replaceAll(geometry, null, null);
    this.motion.showRow();
    this.view = { window: this.motion.window(), activeId: null, cursorId: this.motion.landingId };
  }

  // ── React 와 이어지는 곳 ──

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getView = () => this.view;

  mountBook = (id: string, root: HTMLElement) => {
    const spine = root.querySelector<HTMLElement>("[data-face=spine]");
    const cover = root.querySelector<HTMLElement>("[data-face=cover]");
    if (!spine || !cover) return;
    const node = { root, spine, cover, x: NaN, lift: NaN, open: NaN, opacity: NaN, scaleX: 1, scaleY: 1 };
    this.nodes.set(id, node);
    return () => {
      if (this.nodes.get(id) === node) this.nodes.delete(id);
    };
  };

  attach(scroller: HTMLElement, track: HTMLElement) {
    this.track = track;
    this.trackTransform = "";
    this.trackOpacity = -1;
    const controller = new AbortController();
    this.listenPointer(scroller, controller.signal);
    this.listenWheel(scroller, controller.signal);

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      this.motion.reduced = media.matches;
    };
    syncMotion();
    media.addEventListener("change", syncMotion, { signal: controller.signal });

    // 멎은 뒤에 늦게 온 L 도 또렷하게 한다(load 는 위로 퍼지지 않아 내려가는 길에서 듣는다)
    track.addEventListener("load", this.settle, { capture: true, signal: controller.signal });

    this.refresh();
    return () => {
      controller.abort();
      this.sharpener.pause();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.track = null;
      // 화면에서 사라지면 기다리던 쪽이 멈춰 서지 않게 풀어 준다
      for (const { resolve } of this.waiters.splice(0)) resolve();
    };
  }

  /** 보여 줄 책 · 크기를 알린다. 연도가 그대로면 지금 자리에서 이어지고, 다르면 통째로 바꾼다 */
  setShelf({ year, geometry, lift, halfView, focusId }: ShelfInput) {
    const { motion, shownYear } = this;
    const sameStage = motion.halfView === halfView && motion.liftPx === lift;
    if (shownYear === year && sameStage && isSameGeometry(motion.geometry, geometry)) return;
    this.shownYear = year;
    motion.liftPx = lift;
    motion.halfView = halfView;
    // 새로 꽂은 책은 한 번만 데려온다. 그 뒤로 창 크기가 바뀌어도 보던 책에 머문다
    const focus = focusId === this.usedFocus ? null : focusId;
    this.usedFocus = focusId;
    if (shownYear === year) motion.update(geometry, focus);
    else {
      this.cancelDrag();
      motion.replaceAll(geometry, focus, shownYear === null ? null : focus);
    }
    this.refresh();
  }

  /** 자리를 다시 쓰고 움직일 것이 있으면 이어 간다. 목록이나 크기를 바꾼 뒤 부른다 */
  refresh() {
    this.publish();
    this.paint();
    this.wake();
  }

  // ── 명령 ──

  goTo(id: string, browsing = false) {
    this.motion.goTo(id, browsing);
    this.wake();
  }

  hideRow(direction: number) {
    this.motion.hideRow(direction);
    this.wake();
    return this.until(() => this.motion.isRowHidden);
  }

  showRow() {
    this.motion.showRow();
    this.wake();
  }

  dismiss(id: string) {
    this.motion.dismiss(id);
    this.wake();
    return this.until(() => this.motion.hasLeft(id));
  }

  get currentId() {
    return this.motion.landingId ?? this.motion.openId ?? this.motion.nearestId();
  }

  setVisible(visible: boolean) {
    if (visible === this.visible) return;
    this.visible = visible;
    this.settle();
  }

  whenIdle() {
    return this.until(() => this.raf === 0 && !this.motion.isHeld);
  }

  onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const steps = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[event.key];
    if (steps === undefined || this.motion.isEmpty) return;
    event.preventDefault();
    this.stepBy(steps, event.repeat);
  };

  /** 멈출 책에서 steps 권 옆으로 */
  private stepBy(steps: number, browsing: boolean) {
    const { ids, indexOf } = this.motion.geometry;
    const next = Math.min(ids.length - 1, Math.max(0, (indexOf.get(this.currentId ?? "") ?? 0) + steps));
    this.goTo(ids[next]!, browsing);
  }

  onClick = (event: MouseEvent) => {
    if (this.dragged || !this.track || !(event.target instanceof Element)) return;
    const id = event.target.closest<HTMLElement>("[data-book-id]")?.dataset.bookId;
    const index = this.motion.geometry.indexOf.get(id ?? "");
    if (index === undefined) return;
    // 펼친 책이 없을 때만 얇은 이웃을 살핀다. 펼치면 자리가 벌어져 있어 눌린 책이 곧 고른 책이다
    const x = event.clientX - this.track.getBoundingClientRect().left;
    const picked = this.motion.openId ? index : preferThinNeighbor(this.motion.geometry, index, x);
    this.goTo(this.motion.geometry.ids[picked]!);
  };

  // ── 그리기 ──

  private until(done: () => boolean) {
    if (done() || !this.track) return Promise.resolve();
    return new Promise<void>((resolve) => this.waiters.push({ done, resolve }));
  }

  private wake() {
    if (this.raf || !this.track) return;
    this.sharpener.pause();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    const dt = Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    const moving = this.motion.step(dt);
    this.raf = moving ? requestAnimationFrame(this.frame) : 0;
    this.publish();
    this.paint();
    if (!moving) this.settle();
    if (this.waiters.length) {
      this.waiters = this.waiters.filter(({ done, resolve }) => {
        if (!done()) return true;
        resolve();
        return false;
      });
    }
  };

  // ── 또렷하게 ──

  private settle = () => {
    if (this.raf || !this.track) return;
    if (this.visible && !this.motion.isHeld) this.sharpener.settle(this.facesToSharpen);
    else this.sharpener.pause();
  };

  /** 펼친 표지부터, 그다음 화면 안의 책등을 가운데에서 가까운 순서로 */
  private facesToSharpen = () => {
    const { motion } = this;
    const { ids, heights } = motion.geometry;
    const { first, end } = this.view.window;
    const spines: { face: HTMLElement; distance: number }[] = [];
    let cover: HTMLElement | null = null;
    motion.poses({ first, end }).forEach((pose, k) => {
      const node = this.nodes.get(ids[first + k]!);
      if (!node) return;
      // 접힌 표지는 다시 L 로 둔다. 다음에 펼치는 동안 큰 이미지를 그리지 않는다
      if (pose.open === 0) this.sharpener.clear(node.cover);
      if (!needsSharp(heights[first + k]!, window.devicePixelRatio)) return;
      const distance = Math.abs(pose.x - motion.position);
      if (pose.open > 0) cover = node.cover;
      else if (distance <= motion.halfView) spines.push({ face: node.spine, distance });
    });
    const faces = spines.sort((a, b) => a.distance - b.distance).map(({ face }) => face);
    return cover ? [cover, ...faces] : faces;
  };

  /** 그릴 범위나 펼친 책이 바뀌었을 때만 React 에 알린다 */
  private publish() {
    const { motion, view } = this;
    const window = motion.window();
    const { openId } = motion;
    let activeId: string | null = null;
    if (openId !== null) {
      const keep =
        view.activeId !== null && motion.geometry.indexOf.has(view.activeId) ? view.activeId : null;
      activeId = motion.openness(openId) > CAPTION_AT ? openId : keep;
    }
    const cursorId = motion.landingId ?? openId;
    if (
      window.first === view.window.first &&
      window.end === view.window.end &&
      activeId === view.activeId &&
      cursorId === view.cursorId
    ) {
      return;
    }
    this.view = { window, activeId, cursorId };
    for (const listener of this.listeners) listener();
  }

  paint() {
    const { track, motion } = this;
    if (!track) return;
    const row = motion.rowPose;
    const transform = `translate3d(${(row.x - motion.position).toFixed(2)}px,0,0)`;
    if (transform !== this.trackTransform) track.style.transform = this.trackTransform = transform;
    if (row.opacity !== this.trackOpacity) track.style.opacity = String((this.trackOpacity = row.opacity));

    const range = this.view.window;
    const { ids, thicknesses } = motion.geometry;
    motion.poses(range).forEach((pose, k) => {
      const node = this.nodes.get(ids[range.first + k]!);
      if (!node) return;
      if (
        pose.x !== node.x ||
        pose.lift !== node.lift ||
        pose.scaleX !== node.scaleX ||
        pose.scaleY !== node.scaleY
      ) {
        node.x = pose.x;
        node.lift = pose.lift;
        node.scaleX = pose.scaleX;
        node.scaleY = pose.scaleY;
        const stretched = pose.scaleX !== 1 || pose.scaleY !== 1;
        const scale = stretched ? ` scale(${pose.scaleX.toFixed(4)},${pose.scaleY.toFixed(4)})` : "";
        node.root.style.transform = `translate3d(${pose.x.toFixed(2)}px,${(-pose.lift).toFixed(2)}px,0)${scale}`;
      }
      if (pose.opacity !== node.opacity) node.root.style.opacity = String((node.opacity = pose.opacity));
      if (pose.open !== node.open) {
        const turning = pose.open > 0;
        if (turning !== node.open > 0) {
          if (turning) node.root.dataset.turning = "";
          else delete node.root.dataset.turning;
        }
        node.open = pose.open;
        const { spine, cover } = faceScales(pose.open);
        const t = thicknesses[range.first + k]!;
        node.spine.style.transform = turning ? `scaleX(${spine.toFixed(4)})` : "";
        node.spine.style.visibility = spine < 0.002 ? "hidden" : "";
        node.cover.style.transform = `translate3d(${(t * spine).toFixed(2)}px,0,0) scaleX(${cover.toFixed(4)})`;
      }
    });
  }

  // ── 손가락 · 마우스 · 펜 ──

  private listenPointer(scroller: HTMLElement, signal: AbortSignal) {
    // 처음 닿은 손가락 하나만 따라간다
    let pointer: number | null = null;
    let lastX = 0;
    let samples: { t: number; x: number }[] = [];

    const finish = () => {
      pointer = null;
      delete scroller.dataset.dragging;
    };

    this.cancelDrag = finish;

    scroller.addEventListener(
      "pointerdown",
      (e) => {
        if (pointer !== null || (e.pointerType === "mouse" && e.button !== 0) || this.motion.isEmpty) return;
        pointer = e.pointerId;
        this.dragged = false;
        this.motion.grab();
        lastX = e.clientX;
        samples = [{ t: e.timeStamp, x: e.clientX }];
        this.wake();
      },
      { signal },
    );
    // 책장 밖에서 손을 떼도 놓친 것을 알도록 창에서 듣는다
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerId !== pointer) return;
        if (!this.dragged) {
          if (Math.abs(e.clientX - lastX) < DRAG_THRESHOLD) return;
          this.dragged = true;
          // 문턱만큼 튀지 않게 여기서부터 잰다
          lastX = e.clientX;
          this.motion.beginDrag();
          scroller.setPointerCapture(e.pointerId);
          scroller.dataset.dragging = "";
        }
        samples = [
          ...samples.filter((s) => e.timeStamp - s.t <= VELOCITY_MS),
          { t: e.timeStamp, x: e.clientX },
        ];
        this.motion.dragBy(lastX - e.clientX);
        lastX = e.clientX;
        this.wake();
      },
      { signal },
    );
    const release = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      finish();
      const { motion } = this;
      if (!this.dragged) {
        // 끌지 않고 뗐다 — 펼친 책은 그대로, 미끄러지던 책장은 그 자리의 책에 멈춘다
        if (motion.openId) motion.goTo(motion.openId);
        else motion.land();
      } else {
        const first = samples.find((s) => e.timeStamp - s.t <= VELOCITY_MS);
        const last = samples.at(-1);
        const span = first && last ? last.t - first.t : 0;
        const flung = e.type === "pointerup" && first && last && span > 0;
        motion.release(flung ? Math.max(-6, Math.min(6, -(last.x - first.x) / span)) : 0);
      }
      this.wake();
    };
    window.addEventListener("pointerup", release, { signal });
    window.addEventListener("pointercancel", release, { signal });
    signal.addEventListener("abort", () => {
      if (pointer !== null) this.motion.land();
      finish();
    });
  }

  // ── 휠 · 트랙패드 ──

  private listenWheel(scroller: HTMLElement, signal: AbortSignal) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let peak = 0; // 이번 쓸기에서 가장 컸던 한 눈금
    let lastAbs = 0;
    let lastAt = 0;
    let tail = false; // 관성의 꼬리를 버리는 중
    let notched = false; // 눈금이 있는 마우스 휠로 돌리는 중

    let startId: string | null = null; // 이번 쓸기를 시작한 책
    let sum = 0;

    const land = (from: number) => {
      this.motion.land(from);
      // 맥의 마우스 휠처럼 한 칸이 아주 작게 오면 제자리로 돌아오고 만다. 돌린 쪽으로 한 권은 넘긴다
      if (startId !== null && this.motion.landingId === startId && Math.abs(sum) >= MIN_WHEEL_TURN) {
        this.stepBy(Math.sign(sum), false);
      }
      this.wake();
    };
    scroller.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || this.motion.isEmpty) return; // 화면 확대는 브라우저에 맡긴다
        const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
        // 화면이 아주 낮아 페이지가 스크롤되면 세로 휠은 페이지의 것이다
        const page = document.documentElement;
        if (!horizontal && page.scrollHeight > page.clientHeight + 1) return;
        e.preventDefault();
        const raw = horizontal ? e.deltaX : e.deltaY;
        const gap = e.timeStamp - lastAt;
        if (isNotch(e, raw) && (notched || gap > WHEEL_REST_MS)) {
          // 마우스 휠은 한 칸에 한 권. 빠르게 돌리는 동안에는 멈출 때까지 펼치지 않는다
          this.stepBy(Math.sign(raw), notched && gap < WHEEL_REST_MS);
          notched = true;
          lastAt = e.timeStamp;
          return;
        }
        notched = false;
        const delta = raw * (e.deltaMode === 1 ? 16 : 1) * WHEEL_GAIN;
        const abs = Math.abs(delta);
        if (gap > WHEEL_REST_MS) {
          startId = this.motion.landingId ?? this.motion.openId;
          sum = 0;
          peak = 0;
          tail = false;
        }
        lastAt = e.timeStamp;
        sum += raw;
        if (tail) {
          // 꼬리는 줄어들기만 한다 — 다시 커지면 새로 쓸기 시작한 것이다
          if (abs <= lastAbs + 0.5) {
            lastAbs = abs;
            return;
          }
          tail = false;
          peak = 0;
        }
        peak = Math.max(peak, abs);
        clearTimeout(timer);
        if (peak > 12 && abs < 3 && abs <= lastAbs) {
          // 세게 쓸고 난 관성이 거의 멎었다 — 꼬리를 기다리지 않고 곧장 멈출 책으로 간다
          tail = true;
          land(this.motion.wheelTarget + delta);
        } else {
          this.motion.nudge(delta);
          this.wake();
          timer = setTimeout(() => land(this.motion.wheelTarget), WHEEL_REST_MS);
        }
        lastAbs = abs;
      },
      { passive: false, signal },
    );
    signal.addEventListener("abort", () => clearTimeout(timer));
  }
}
