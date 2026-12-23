import type { KeyboardEvent, MouseEvent } from "react";
import { isSameGeometry, preferThinNeighbor, type ShelfGeometry, type ShelfWindow } from "./shelf-geometry";
import { faceScales, ShelfMotion } from "./shelf-motion";

/** 이만큼 움직여야 끌기로 본다(그 아래는 클릭) */
const DRAG_THRESHOLD = 5;
/** 놓는 빠르기는 마지막 이만큼(ms)의 움직임으로 잰다 */
const VELOCITY_MS = 80;
const WHEEL_GAIN = 0.6;
/** 휠이 이만큼(ms) 조용하면 멈춘 것으로 본다 */
const WHEEL_REST_MS = 90;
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
}

/**
 * ShelfMotion 의 계산을 화면에 옮기고 손가락 · 휠 · 키를 전달한다.
 * 한 프레임에 한 번만 그리고, 바뀐 값만 쓴다. 움직이는 동안 React 는 그릴 범위가 바뀔 때만 다시 그린다.
 */
export class ShelfController {
  readonly motion: ShelfMotion;
  view: ShelfView;
  private readonly nodes = new Map<string, BookNode>();
  private shownYear: number | null = null;
  private track: HTMLElement | null = null;
  private raf = 0;
  private last = 0;
  private trackTransform = "";
  private trackOpacity = -1;
  private dragged = false;
  private waiters: { done: () => boolean; resolve: () => void }[] = [];
  private readonly listeners = new Set<() => void>();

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
    const node = { root, spine, cover, x: NaN, lift: NaN, open: NaN, opacity: NaN };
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

    this.refresh();
    return () => {
      controller.abort();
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
    if (shownYear === year && motion.halfView === halfView && isSameGeometry(motion.geometry, geometry))
      return;
    this.shownYear = year;
    motion.liftPx = lift;
    motion.halfView = halfView;
    if (shownYear === year) motion.update(geometry, focusId);
    else motion.replaceAll(geometry, focusId, shownYear === null ? null : focusId);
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

  whenIdle() {
    return this.until(() => this.raf === 0);
  }

  onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { ids, indexOf } = this.motion.geometry;
    if (ids.length === 0) return;
    const from = this.motion.landingId ?? this.motion.openId ?? this.motion.nearestId();
    const index = indexOf.get(from ?? "") ?? 0;
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: ids.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.goTo(ids[Math.min(ids.length - 1, Math.max(0, next))]!, event.repeat);
  };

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
    if (this.waiters.length) {
      this.waiters = this.waiters.filter(({ done, resolve }) => {
        if (!done()) return true;
        resolve();
        return false;
      });
    }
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
      if (pose.x !== node.x || pose.lift !== node.lift) {
        node.x = pose.x;
        node.lift = pose.lift;
        node.root.style.transform = `translate3d(${pose.x.toFixed(2)}px,${(-pose.lift).toFixed(2)}px,0)`;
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
    let startX = 0;
    let startPos = 0;
    let samples: { t: number; x: number }[] = [];

    const finish = () => {
      pointer = null;
      delete scroller.dataset.dragging;
    };

    scroller.addEventListener(
      "pointerdown",
      (e) => {
        if (pointer !== null || (e.pointerType === "mouse" && e.button !== 0) || this.motion.isEmpty) return;
        pointer = e.pointerId;
        this.dragged = false;
        this.motion.grab();
        startX = e.clientX;
        startPos = this.motion.position;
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
          if (Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
          this.dragged = true;
          // 문턱만큼 튀지 않게 여기서부터 잰다
          startX = e.clientX;
          this.motion.beginDrag();
          scroller.setPointerCapture(e.pointerId);
          scroller.dataset.dragging = "";
        }
        samples = [
          ...samples.filter((s) => e.timeStamp - s.t <= VELOCITY_MS),
          { t: e.timeStamp, x: e.clientX },
        ];
        this.motion.dragTo(startPos - (e.clientX - startX));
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

    const land = (from: number) => {
      this.motion.land(from);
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
        const delta = raw * (e.deltaMode === 1 ? 16 : 1) * WHEEL_GAIN;
        const abs = Math.abs(delta);
        if (e.timeStamp - lastAt > WHEEL_REST_MS) {
          peak = 0;
          tail = false;
        }
        lastAt = e.timeStamp;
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
