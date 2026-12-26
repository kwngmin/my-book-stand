import { getShelfWindow, nearestIndex, type ShelfGeometry, type ShelfWindow } from "./shelf-geometry";

// 책장의 모든 움직임. DOM 도 React 도 모르는 순수한 계산이라 그대로 테스트한다.
//
// 끊기지 않는 이유는 하나다. 움직이는 값이 모두 "자리와 속도"를 가진 스프링이라, 도중에 목표가 바뀌어도
// 지금 자리 · 지금 속도에서 이어진다. 처음부터 다시 시작하는 키프레임이나 전환이 없다.
//
// 책이 도는 모습 — 원근이 없는 화면에서 90도 도는 책은 책등의 가로가 cosθ, 표지의 가로가 sinθ 로 줄고 늘 뿐이다.
// 그래서 3D 변형 없이 두 면의 가로 비율로 같은 그림을 그린다. 도는 책의 폭만큼 옆 책이 정확히 비켜나 겹치지 않는다.

/** 펼친 표지와 양옆 책 사이(px) */
export const GAP = 26;
/** 멈출 자리까지 이만큼 남으면 펼치기 시작한다 — 멈춤과 펼침이 이어진다 */
const OPEN_DIST = 44;
/** 이만큼 안쪽의 책으로 갈 때는 닫았다 여는 대신 곧장 바꿔 펼친다 */
const SWITCH_DIST = 170;
/** 놓은 뒤 미끄러지는 거리 = 놓는 속도(px/ms) × 이 값. 작을수록 무겁다 */
const GLIDE_MS = 185;
/** 멀리 갈 때의 가장 빠른 속도(px/ms). 책이 알아볼 수 없이 지나가거나 그리기가 뒤처지지 않게 한다 */
const MAX_TRAVEL_SPEED = 7;
/** 끝을 넘겨 끌면 이 비율만 따라온다 */
const RUBBER = 0.35;

// 스프링의 빠르기(1/ms). 클수록 빨리 도착한다
const LAND = 1 / 85;
const WHEEL = 1 / 45;
const FLING_MIN = 1 / 320;
const FLING_MAX = 1 / 60;
const OPEN = 1 / 78;
const CLOSE = 1 / 58;
const SETTLE = 1 / 75;
const DROP = 1 / 95;
const ROW_OUT = 1 / 38;
const ROW_IN = 1 / 80;
const LEAVE = 1 / 45;

interface Spring {
  x: number;
  v: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 임계 감쇠 스프링의 정확한 해. dt 가 얼마든 튀거나 발산하지 않는다 */
export function advance(s: Spring, target: number, omega: number, dt: number) {
  const d = s.x - target;
  const c = s.v + omega * d;
  const e = Math.exp(-omega * dt);
  s.x = target + (d + c * dt) * e;
  s.v = (s.v - omega * c * dt) * e;
}

function settled(s: Spring, target: number, eps: number) {
  if (Math.abs(s.x - target) > eps || Math.abs(s.v) > eps / 20) return false;
  s.x = target;
  s.v = 0;
  return true;
}

export interface BookPose {
  /** 책 줄 위의 왼쪽 끝(px) */
  x: number;
  /** 바닥에서 떠 있는 높이(px) */
  lift: number;
  /** 0 = 책등, 1 = 앞표지 */
  open: number;
  opacity: number;
  /** 크기가 바뀌는 동안의 가로 · 세로 비율. 평소에는 1 */
  scaleX: number;
  scaleY: number;
}

/** 크기가 바뀐 책의 옛 크기 ÷ 새 크기 − 1 */
interface Resize {
  thickness: number;
  cover: number;
  height: number;
}

/** 펼친 정도에 따른 책등과 표지의 가로 비율 */
export const faceScales = (open: number) => {
  const angle = (clamp(open, 0, 1) * Math.PI) / 2;
  return { spine: Math.cos(angle), cover: Math.sin(angle) };
};

export class ShelfMotion {
  geometry: ShelfGeometry;
  reduced = false;
  halfView = 600;
  /** 지금 펼치고 있거나 펼친 책 */
  openId: string | null = null;
  /** 멈출 책. 휠을 따라가는 중이거나 손에 잡혀 있으면 null */
  landingId: string | null = null;

  private readonly pos: Spring = { x: 0, v: 0 };
  private target = 0;
  private omega = LAND;
  private held = false;
  /** 손가락이 가리키는 자리. 끝을 넘으면 실제 자리(pos)는 덜 따라간다 */
  private finger = 0;
  private resizes = new Map<string, Resize>();
  private readonly opens = new Map<string, Spring>();
  /** 펼친 책의 올라설 높이가 바뀌었을 때(제목의 줄 수 · 책의 크기) 옛 높이와의 차이. 0 으로 가며 사라진다 */
  private readonly rises = new Map<string, Spring>();
  private readonly drops = new Map<string, Spring>();
  private readonly leaving = new Map<string, Spring>();
  /** 목록이 바뀌는 순간 각 책이 서 있던 자리와 새 자리의 차이. slide 가 1 → 0 으로 가며 사라진다 */
  private residuals = new Map<string, number>();
  private readonly slide: Spring = { x: 0, v: 0 };
  /** 책 줄 전체가 보이는 정도. 연도를 바꿀 때 쓴다 */
  private readonly row: Spring = { x: 0, v: 0 };
  private rowTarget = 0;
  private rowDirection = 0;

  constructor(geometry: ShelfGeometry) {
    this.geometry = geometry;
  }

  get position() {
    return this.pos.x;
  }
  get velocity() {
    return this.pos.v;
  }
  get isHeld() {
    return this.held;
  }
  get isEmpty() {
    return this.geometry.ids.length === 0;
  }
  get rowPose() {
    return { opacity: clamp(this.row.x, 0, 1), x: (1 - this.row.x) * this.rowDirection * 56 };
  }
  get isRowHidden() {
    return this.rowTarget === 0 && this.row.x < 0.03;
  }

  openness(id: string) {
    return this.opens.get(id)?.x ?? 0;
  }
  /** 다 펼쳐져 멈춰 선 책. 넘기는 중이거나 손에 잡혀 있으면 null */
  get restingId() {
    const id = this.openId;
    const still = !this.held && this.landingId === id && Math.abs(this.target - this.pos.x) < 2;
    return id !== null && still && Math.abs(this.pos.v) < 0.05 && this.openness(id) > 0.95 ? id : null;
  }
  hasLeft(id: string) {
    return (this.leaving.get(id)?.x ?? 0) > 0.94;
  }
  window(): ShelfWindow {
    return getShelfWindow(this.geometry, this.pos.x, this.halfView);
  }
  nearestId(pos = this.pos.x): string | null {
    return this.geometry.ids[nearestIndex(this.geometry.centers, pos)] ?? null;
  }

  /** 지금 도는 책들이 양옆으로 밀어내는 폭. [번호, 한쪽으로 미는 폭] */
  private pushes(geometry = this.geometry): [index: number, half: number][] {
    const out: [number, number][] = [];
    for (const [id, open] of this.opens) {
      const i = geometry.indexOf.get(id);
      if (i === undefined) continue;
      const { spine, cover } = faceScales(open.x);
      const t = geometry.thicknesses[i]!;
      const width = t * spine + geometry.coverWidths[i]! * cover;
      out.push([i, (width - t) / 2 + GAP * clamp(open.x, 0, 1)]);
    }
    return out;
  }

  private static leftOf(geometry: ShelfGeometry, pushes: [number, number][], i: number) {
    let x = geometry.lefts[i]!;
    for (const [k, half] of pushes) {
      if (i > k) x += half;
      else if (i < k) x -= half;
      else x -= half; // 도는 책은 제자리 가운데를 축으로 벌어진다(GAP 은 poses 에서 되돌린다)
    }
    return x;
  }

  /** 크기가 바뀐 책은 slide 를 따라 새 크기로 간다. 옆 책과의 틈이 벌어지거나 겹치지 않는다 */
  private stretch(id: string, open: number) {
    const resize = this.resizes.get(id);
    if (!resize) return { scaleX: 1, scaleY: 1 };
    const across = open > 0.5 ? resize.cover : resize.thickness;
    return { scaleX: 1 + across * this.slide.x, scaleY: 1 + resize.height * this.slide.x };
  }

  /** [first, end) 의 책들이 지금 서 있는 모습 */
  poses({ first, end }: ShelfWindow): BookPose[] {
    const { ids } = this.geometry;
    const pushes = this.pushes();
    const out: BookPose[] = [];
    for (let i = first; i < end; i++) {
      const id = ids[i]!;
      const open = clamp(this.openness(id), 0, 1);
      const leave = clamp(this.leaving.get(id)?.x ?? 0, 0, 1);
      const drop = Math.max(0, this.drops.get(id)?.x ?? 0);
      out.push({
        x:
          ShelfMotion.leftOf(this.geometry, pushes, i) +
          GAP * open +
          (this.residuals.get(id) ?? 0) * this.slide.x,
        lift: (this.geometry.lifts[i]! + (this.rises.get(id)?.x ?? 0)) * open + leave * 90 + drop * 420,
        open,
        opacity: (1 - leave) * clamp((1 - drop) * 4, 0, 1),
        ...this.stretch(id, open),
      });
    }
    return out;
  }

  // ── 명령 ──

  /** 손으로 잡는다. 미끄러지던 책장이 그 자리에 선다 */
  grab() {
    this.held = true;
    this.landingId = null;
    this.pos.v = 0;
    this.target = this.finger = this.pos.x;
  }

  /** 끌기 시작 — 펼친 책은 책등으로 돌아간다 */
  beginDrag() {
    this.openId = null;
  }

  /** 책 줄을 delta 만큼 민다. 끄는 도중에 목록이나 크기가 바뀌어도 바뀐 자리에서 이어진다 */
  dragBy(delta: number) {
    if (!this.held) return;
    const raw = (this.finger += delta);
    const { centers } = this.geometry;
    const lo = centers[0] ?? 0;
    const hi = centers.at(-1) ?? 0;
    this.pos.x = raw < lo ? lo - (lo - raw) * RUBBER : raw > hi ? hi + (raw - hi) * RUBBER : raw;
    this.target = this.pos.x;
  }

  /** 손을 놓는다. velocity 는 책 줄이 밀리던 빠르기(px/ms) */
  release(velocity: number) {
    this.held = false;
    const { centers } = this.geometry;
    const i = nearestIndex(centers, this.pos.x + velocity * GLIDE_MS);
    if (i < 0) return;
    this.pos.v = velocity;
    const distance = centers[i]! - this.pos.x;
    // 놓는 속도와 첫 속도가 이어지게 스프링의 빠르기를 고른다
    const sameWay = distance * velocity > 0;
    const omega = sameWay && Math.abs(distance) > 1 ? clamp(velocity / distance, FLING_MIN, FLING_MAX) : LAND;
    this.glide(centers[i]!, omega, this.geometry.ids[i]!);
  }

  /** browsing: 방향키를 누르고 있을 때처럼 지나가는 중이면 멈출 때까지 펼치지 않는다 */
  goTo(id: string, browsing = false) {
    const i = this.geometry.indexOf.get(id);
    if (i === undefined) return;
    this.held = false;
    if (browsing && this.openId !== id) this.openId = null;
    const target = this.geometry.centers[i]!;
    // 멈춘 데서 출발한 스프링의 최고 속도는 거리 × 빠르기 ÷ e 다
    const omega = Math.min(LAND, (MAX_TRAVEL_SPEED * Math.E) / Math.max(1, Math.abs(target - this.pos.x)));
    this.glide(target, omega, id);
  }

  /** from 근처의 책에 멈춘다 */
  land(from = this.pos.x) {
    const id = this.nearestId(from);
    if (id) this.goTo(id);
  }

  /** 휠이 밀린 만큼 따라간다. 어느 책에 멈출지는 아직 정하지 않는다 */
  nudge(delta: number) {
    const { centers } = this.geometry;
    if (centers.length === 0) return;
    const base = this.landingId === null && !this.held ? this.target : this.pos.x;
    this.held = false;
    this.glide(clamp(base + delta, centers[0]!, centers.at(-1)!), WHEEL, null);
  }

  get wheelTarget() {
    return this.landingId === null ? this.target : this.pos.x;
  }

  private glide(target: number, omega: number, landingId: string | null) {
    // 멈춘 자리는 정수 px — 책등 글자가 흐려지지 않는다
    this.target = Math.round(target);
    this.omega = omega;
    this.landingId = landingId;
    if (this.openId === null || this.openId === landingId) return;
    const from = this.geometry.centers[this.geometry.indexOf.get(this.openId) ?? -1];
    const near = landingId !== null && from !== undefined && Math.abs(target - from) <= SWITCH_DIST;
    this.openId = near ? landingId : null;
  }

  /** 책 줄을 감춘다(연도 전환). direction: +1 = 새 책이 오른쪽에서 온다 */
  hideRow(direction: number) {
    this.rowTarget = 0;
    // 들어오던 중에 다시 바꾸면 오던 길로 되돌아간다 — 방향을 뒤집으면 그 순간 자리가 튄다
    if (this.row.x > 0.997) this.rowDirection = -direction;
    this.openId = null;
  }

  showRow() {
    this.rowTarget = 1;
  }

  /** 책 한 권을 뽑아 올린다. 다 사라지면 hasLeft 가 true 가 된다 */
  dismiss(id: string) {
    if (!this.leaving.has(id)) this.leaving.set(id, { x: 0, v: 0 });
  }

  /** 뽑던 책을 도로 꽂는다 */
  restore(id: string) {
    this.leaving.delete(id);
  }

  /** 다른 연도의 책으로 통째로 바꾼다. 감춰져 있을 때 부른다 */
  replaceAll(geometry: ShelfGeometry, focusId: string | null, dropId: string | null) {
    this.geometry = geometry;
    this.opens.clear();
    this.rises.clear();
    this.drops.clear();
    this.leaving.clear();
    this.residuals.clear();
    this.resizes.clear();
    this.slide.x = this.slide.v = 0;
    this.held = false;
    if (dropId) this.drops.set(dropId, { x: 1, v: 0 });
    const index = Math.max(0, geometry.indexOf.get(focusId ?? "") ?? 0);
    this.pos.x = Math.round(geometry.centers[index] ?? 0);
    this.pos.v = 0;
    this.target = this.pos.x;
    this.landingId = geometry.ids[index] ?? null;
    this.openId = null;
    this.rowDirection = -this.rowDirection;
    this.row.v = 0;
  }

  /**
   * 같은 책장의 목록이나 크기가 바뀌었다(추가 · 삭제 · 창 크기 변경).
   * 지금 보이는 자리를 그대로 두고, 새 자리까지 미끄러지게 한다.
   */
  update(next: ShelfGeometry, focusId: string | null = null) {
    const prev = this.geometry;
    if (prev.ids.length === 0) {
      this.replaceAll(next, focusId, focusId);
      return;
    }
    const rescaled = prev.scale !== next.scale;
    const prevPushes = this.pushes(prev);
    const seen = new Map<string, number>();
    prev.ids.forEach((id, i) => {
      seen.set(id, ShelfMotion.leftOf(prev, prevPushes, i) + (this.residuals.get(id) ?? 0) * this.slide.x);
    });

    const resizes = this.resizesTo(next);

    const current = this.openId ?? this.landingId ?? this.nearestId();
    const anchor = this.survivor(prev, next, current);
    this.relift(next);
    for (const map of [this.opens, this.rises, this.drops, this.leaving]) {
      for (const id of map.keys()) if (!next.indexOf.has(id)) map.delete(id);
    }
    for (const id of next.ids) if (!prev.indexOf.has(id)) this.drops.set(id, { x: 1, v: 0 });
    if (this.openId && !next.indexOf.has(this.openId)) this.openId = null;
    if (next.ids.length === 0 || anchor === null) {
      this.residuals.clear();
      this.resizes.clear();
      this.landingId = null;
      this.pos.x = this.target = Math.round(next.centers[0] ?? 0);
      return;
    }

    const pushes = this.pushes(next);
    const a = next.indexOf.get(anchor)!;
    const before = this.pos.x;
    const ratio = next.scale / prev.scale;
    if (rescaled) {
      // 창 크기가 바뀌면 책도 커지거나 작아진다. 가운데 책에 붙은 채로 다시 잰다
      this.pos.x = next.centers[a]! + (before - prev.centers[prev.indexOf.get(anchor)!]!) * ratio;
      this.residuals.clear();
      this.resizes.clear();
      this.slide.x = this.slide.v = 0;
    } else {
      this.pos.x = ShelfMotion.leftOf(next, pushes, a) - (seen.get(anchor)! - before);
      this.residuals = new Map(
        next.ids.flatMap((id, i) => {
          const from = seen.get(id);
          if (from === undefined) return [];
          const gap = from - before - (ShelfMotion.leftOf(next, pushes, i) - this.pos.x);
          return Math.abs(gap) < 0.01 ? [] : [[id, gap] as const];
        }),
      );
      this.resizes = resizes;
      this.slide.x = this.residuals.size > 0 || resizes.size > 0 ? 1 : 0;
      this.slide.v = 0;
    }
    if (this.held) {
      this.finger += this.pos.x - before;
      this.target = this.pos.x;
      return;
    }
    const goal = focusId ?? (this.landingId && next.indexOf.has(this.landingId) ? this.landingId : anchor);
    const velocity = this.pos.v;
    // 새로 꽂는 책은 다 떨어진 뒤에 펼친다
    this.goTo(goal, this.drops.has(goal));
    this.pos.v = velocity;
  }

  /** 올라서는 높이를 바꾼다. 펼친 책은 지금 높이에서 새 높이로 이어 간다 */
  relift(next: ShelfGeometry) {
    const prev = this.geometry;
    this.geometry = next;
    // 책장의 높이가 바뀌면 책 이름도 그 순간 옮겨 간다. 책만 늦게 따라가면 겹친다
    if (prev.ceiling !== next.ceiling) return this.rises.clear();
    for (const id of this.opens.keys()) {
      const [from, to] = [prev, next].map((geometry) => geometry.lifts[geometry.indexOf.get(id) ?? -1]);
      if (from === undefined || to === undefined || from === to) continue;
      const rise = this.rises.get(id) ?? { x: 0, v: 0 };
      rise.x += from - to;
      this.rises.set(id, rise);
    }
  }

  private resizesTo(next: ShelfGeometry) {
    const prev = this.geometry;
    const out = new Map<string, Resize>();
    prev.ids.forEach((id, i) => {
      const k = next.indexOf.get(id);
      if (k === undefined) return;
      // 바뀌던 도중이면 지금 보이는 크기에서 이어 간다
      const old = this.resizes.get(id);
      const now = (change = 0) => 1 + change * this.slide.x;
      const resize = {
        thickness: (prev.thicknesses[i]! * now(old?.thickness)) / next.thicknesses[k]! - 1,
        cover: (prev.coverWidths[i]! * now(old?.cover)) / next.coverWidths[k]! - 1,
        height: (prev.heights[i]! * now(old?.height)) / next.heights[k]! - 1,
      };
      if (Object.values(resize).some((v) => Math.abs(v) > 0.0005)) out.set(id, resize);
    });
    return out;
  }

  /** 사라진 책 대신 붙잡을 이웃 */
  private survivor(prev: ShelfGeometry, next: ShelfGeometry, id: string | null): string | null {
    const from = id === null ? -1 : (prev.indexOf.get(id) ?? -1);
    if (from < 0) return null;
    for (let d = 0; d < prev.ids.length; d++) {
      for (const i of [from + d, from - d]) {
        const candidate = prev.ids[i];
        if (candidate !== undefined && next.indexOf.has(candidate)) return candidate;
      }
    }
    return null;
  }

  // ── 시간 ──

  /** dt(ms) 만큼 나아간다. 아직 움직이는 것이 있으면 true */
  step(dt: number): boolean {
    const jump = this.reduced;
    let moving = false;
    const run = (s: Spring, target: number, omega: number, eps: number) => {
      if (jump) {
        s.x = target;
        s.v = 0;
        return;
      }
      advance(s, target, omega, dt);
      if (!settled(s, target, eps)) moving = true;
    };

    if (!this.held) run(this.pos, this.target, this.omega, 0.3);
    run(this.row, this.rowTarget, this.rowTarget ? ROW_IN : ROW_OUT, 0.004);
    run(this.slide, 0, SETTLE, 0.001);
    if (this.slide.x === 0) {
      this.residuals.clear();
      this.resizes.clear();
    }
    for (const [id, s] of this.rises) {
      run(s, 0, SETTLE, 0.1);
      if (s.x === 0) this.rises.delete(id);
    }
    for (const [id, s] of this.drops) {
      run(s, 0, DROP, 0.001);
      if (s.x === 0) this.drops.delete(id);
    }
    for (const s of this.leaving.values()) run(s, 1, LEAVE, 0.01);

    const landing = this.landingId;
    if (
      landing !== null &&
      this.openId !== landing &&
      this.rowTarget === 1 &&
      Math.abs(this.target - this.pos.x) < OPEN_DIST &&
      Math.abs(this.pos.v) < 0.9 &&
      (this.drops.get(landing)?.x ?? 0) < 0.03
    ) {
      this.openId = landing;
    }
    if (this.openId !== null && !this.opens.has(this.openId)) this.opens.set(this.openId, { x: 0, v: 0 });
    for (const [id, s] of this.opens) {
      const opening = id === this.openId;
      run(s, opening ? 1 : 0, opening ? OPEN : CLOSE, 0.0015);
      if (!opening && s.x === 0) this.opens.delete(id);
    }
    // 떨어지는 책을 기다렸다 펼쳐야 하므로, 펼칠 책이 남아 있으면 계속 돈다
    return moving || (!this.held && landing !== null && this.openId !== landing && this.rowTarget === 1);
  }
}
