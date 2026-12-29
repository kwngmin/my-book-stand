import { describe, expect, test } from "vitest";
import {
  buildGeometry,
  fitStage,
  getShelfWindow,
  nearestIndex,
  preferThinNeighbor,
  raise,
  type SizedBook,
} from "@/features/bookshelf/shelf-geometry";
import { faceScales, ShelfMotion } from "@/features/bookshelf/shelf-motion";

const makeBooks = (n: number, seed = 1): SizedBook[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `b${i}`,
    widthMm: 120 + ((i * 13 * seed) % 40),
    heightMm: 180 + ((i * 7 * seed) % 45),
    thicknessMm: 6 + ((i * 11 * seed) % 46),
  }));

/** 제목이 한 줄인 책과 두 줄인 책이 섞여, 책마다 올라서는 높이가 다르다 */
const buildRaised = (books: readonly SizedBook[], scale: number) =>
  raise(
    buildGeometry(books, scale),
    fitStage(1440, 800),
    books.map((book) => 1 + (book.id.length % 2)),
  );

function shelf(n = 100) {
  const books = makeBooks(n);
  const motion = new ShelfMotion(buildRaised(books, 2));
  motion.replaceAll(motion.geometry, null, null);
  motion.showRow();
  return { books, motion };
}

function run(motion: ShelfMotion, ms: number, dt = 16) {
  let moving = true;
  for (let t = 0; t < ms; t += dt) moving = motion.step(dt);
  return moving;
}

/** 화면에 보이는 모습(책 줄의 위치까지 더한 자리) */
function snapshot(motion: ShelfMotion) {
  const { ids } = motion.geometry;
  const poses = motion.poses({ first: 0, end: ids.length });
  return new Map(
    ids.map((id, i) => [id, { ...poses[i]!, x: poses[i]!.x - motion.position + motion.rowPose.x }]),
  );
}

function maxJump(a: ReturnType<typeof snapshot>, b: ReturnType<typeof snapshot>) {
  let jump = 0;
  for (const [id, pose] of a) {
    const next = b.get(id);
    if (!next || Math.abs(pose.x) > 900) continue; // 화면 밖은 보지 않는다
    jump = Math.max(
      jump,
      Math.abs(next.x - pose.x),
      Math.abs(next.lift - pose.lift),
      Math.abs(next.open - pose.open) * 200,
    );
  }
  return jump;
}

describe("움직임", () => {
  test("멈추면 가운데 책이 펼쳐지고 엔진이 쉰다", () => {
    const { motion } = shelf();
    expect(run(motion, 3000)).toBe(false);
    expect(motion.openness("b0")).toBe(1);
    motion.goTo("b40");
    expect(run(motion, 3000)).toBe(false);
    expect(motion.openness("b40")).toBe(1);
    expect(motion.openness("b0")).toBe(0);
    expect(Number.isInteger(motion.position)).toBe(true);
  });

  test("어떤 순간에 무엇을 시켜도 보이는 책이 튀지 않는다", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const { books, motion } = shelf();
    let list = books;
    let dragging = false;
    for (let step = 0; step < 6000; step++) {
      const before = snapshot(motion);
      const dice = random();
      const id = motion.geometry.ids[Math.min(motion.geometry.ids.length - 1, Math.floor(random() * 100))]!;
      const near = motion.geometry.indexOf.get(motion.nearestId() ?? "") ?? 0;
      if (dice < 0.03) motion.goTo(motion.geometry.ids[Math.max(0, near - 1)]!);
      else if (dice < 0.06)
        motion.goTo(motion.geometry.ids[Math.min(motion.geometry.ids.length - 1, near + 1)]!);
      else if (dice < 0.065) motion.goTo(id);
      else if (dice < 0.08) motion.nudge((random() - 0.5) * 200);
      else if (dice < 0.09) {
        motion.grab();
        motion.beginDrag();
        dragging = true;
      } else if (dice < 0.12 && dragging) {
        motion.release((random() - 0.5) * 4);
        dragging = false;
      } else if (dice < 0.124) motion.hideRow(random() < 0.5 ? 1 : -1);
      else if (dice < 0.14) motion.showRow();
      else if (dice < 0.15 && list.length > 60) {
        // 보이는 책을 뺀다
        list = list.filter((_, i) => i !== near);
        motion.update(buildRaised(list, 2));
      } else if (dice < 0.16) {
        const added = { ...books[step % 100]!, id: `new${step}` };
        list = [...list.slice(0, near), added, ...list.slice(near)];
        motion.update(buildRaised(list, 2), random() < 0.5 ? added.id : null);
      }
      // 명령을 받은 순간에는 아무것도 움직이지 않는다
      expect(maxJump(before, snapshot(motion))).toBeLessThan(0.6);
      const start = snapshot(motion);
      motion.step(8);
      // 8ms 동안 움직인 거리는 가장 빠른 던지기의 빠르기 안에 있다
      expect(maxJump(start, snapshot(motion))).toBeLessThan(130);
    }
  });

  test("도는 동안에도 책끼리 겹치지 않는다", () => {
    const { motion } = shelf();
    run(motion, 2000);
    for (const target of ["b1", "b2", "b3", "b2", "b1", "b4"]) {
      motion.goTo(target);
      for (let k = 0; k < 6; k++) {
        motion.step(16);
        const poses = motion.poses({ first: 0, end: 12 });
        poses.slice(1).forEach((pose, i) => {
          const left = poses[i]!;
          const { spine, cover } = faceScales(left.open);
          const right =
            left.x + motion.geometry.thicknesses[i]! * spine + motion.geometry.coverWidths[i]! * cover;
          expect(pose.x).toBeGreaterThanOrEqual(right - 0.01);
        });
      }
    }
  });

  test("놓는 순간의 빠르기가 그대로 이어진다", () => {
    const { motion } = shelf();
    run(motion, 1000);
    motion.goTo("b50");
    run(motion, 3000);
    motion.grab();
    motion.beginDrag();
    motion.release(1.5);
    const from = motion.position;
    motion.step(1);
    expect(motion.position - from).toBeCloseTo(1.5, 1);
  });

  test("새 책은 위에서 떨어지고, 다 꽂힌 뒤에 펼쳐진다", () => {
    const { books, motion } = shelf(10);
    run(motion, 2000);
    motion.update(buildRaised([{ ...books[3]!, id: "new" }, ...books], 2), "new");
    expect(snapshot(motion).get("new")!.lift).toBeGreaterThan(300);
    expect(motion.openId).not.toBe("new");
    expect(run(motion, 3000)).toBe(false);
    expect(motion.openId).toBe("new");
  });

  test("펼친 책을 빼면 이웃이 이어받는다", () => {
    const { books, motion } = shelf(10);
    motion.goTo("b4");
    run(motion, 3000);
    motion.dismiss("b4");
    run(motion, 600);
    expect(motion.hasLeft("b4")).toBe(true);
    motion.update(
      buildRaised(
        books.filter((b) => b.id !== "b4"),
        2,
      ),
    );
    expect(run(motion, 3000)).toBe(false);
    expect(motion.openId).toBe("b5");
  });

  test("연도를 바꾸면 치운 뒤 새 책장이 들어온다", () => {
    const { motion } = shelf();
    run(motion, 2000);
    motion.hideRow(1);
    run(motion, 400);
    expect(motion.isRowHidden).toBe(true);
    expect(motion.openId).toBeNull();
    motion.replaceAll(buildRaised(makeBooks(5, 2), 2), null, null);
    motion.showRow();
    expect(run(motion, 3000)).toBe(false);
    expect(motion.rowPose.opacity).toBe(1);
    expect(motion.openId).toBe("b0");
  });

  test("끄는 도중에 목록이 바뀌어도 손을 따라 이어진다", () => {
    const { books, motion } = shelf();
    motion.goTo("b30");
    run(motion, 3000);
    motion.grab();
    motion.beginDrag();
    motion.dragBy(12);
    const before = snapshot(motion);
    motion.update(
      buildRaised(
        books.filter((b) => b.id !== "b2"),
        2,
      ),
    );
    expect(motion.isHeld).toBe(true);
    expect(maxJump(before, snapshot(motion))).toBeLessThan(0.6);
    const from = motion.position;
    motion.dragBy(10);
    expect(motion.position - from).toBeCloseTo(10, 5);
  });

  test("뒤늦게 크기를 알게 된 책은 튀지 않고 새 크기로 커진다", () => {
    const { books, motion } = shelf(10);
    run(motion, 2000);
    const shownHeight = () => {
      const pose = motion.poses({ first: 3, end: 4 })[0]!;
      return pose.scaleY * motion.geometry.heights[3]!;
    };
    const height = shownHeight();
    const before = snapshot(motion);
    motion.update(
      buildRaised(
        books.map((b) => (b.id === "b3" ? { ...b, heightMm: 240, thicknessMm: 50 } : b)),
        2,
      ),
    );
    expect(maxJump(before, snapshot(motion))).toBeLessThan(0.6);
    expect(shownHeight()).toBeCloseTo(height, 3);
    run(motion, 3000);
    expect(shownHeight()).toBe(480);
  });

  test("빈 책장은 돌지 않는다", () => {
    const { motion } = shelf(0);
    motion.land();
    motion.nudge(50);
    run(motion, 1500);
    expect(motion.step(16)).toBe(false);
    // 첫 책을 꽂으면 살아난다
    motion.update(buildRaised(makeBooks(1), 2), "b0");
    run(motion, 3000);
    expect(motion.openId).toBe("b0");
  });

  test("동작 줄이기에서는 한 번에 끝난다", () => {
    const { motion } = shelf();
    motion.reduced = true;
    motion.step(16);
    motion.goTo("b30");
    motion.step(16);
    motion.step(16);
    expect(motion.openness("b30")).toBe(1);
    expect(motion.openness("b0")).toBe(0);
    expect(motion.step(16)).toBe(false);
  });
});

describe("자리 계산", () => {
  const geometry = buildGeometry(makeBooks(100), 1.2);

  test("화면 안의 책은 어느 자리에서든 그린다", () => {
    for (let pos = 0; pos <= geometry.centers.at(-1)!; pos += 37) {
      const { first, end } = getShelfWindow(geometry, pos, 720);
      geometry.centers.forEach((center, i) => {
        if (Math.abs(center - pos) <= 720 + 300) expect(i >= first && i < end).toBe(true);
      });
    }
  });

  test("가장 가까운 책", () => {
    expect(nearestIndex([], 10)).toBe(-1);
    expect(nearestIndex([10, 30, 60], 21)).toBe(1);
    expect(nearestIndex([10, 30, 60], 1000)).toBe(2);
  });

  test("얇은 책은 화면에서 18px 보다 좁아지지 않고, 옆을 눌러도 잡힌다", () => {
    const thin = buildGeometry(
      [
        { id: "a", widthMm: 130, heightMm: 200, thicknessMm: 40 },
        { id: "b", widthMm: 130, heightMm: 200, thicknessMm: 4 },
      ],
      1,
    );
    expect(thin.thicknesses).toEqual([40, 18]);
    expect(preferThinNeighbor(thin, 0, 38)).toBe(1);
    expect(preferThinNeighbor(thin, 0, 10)).toBe(0);
  });

  test.each([
    [390, 480],
    [1366, 430],
    [1440, 700],
    [320, 380],
  ])("%i×%i 에서 책과 책 이름이 함께 들어간다", (width, height) => {
    const books = makeBooks(20);
    // 지도책처럼 유난히 큰 책이 있어도 넘치지 않는다
    const all = [...books, { id: "atlas", widthMm: 300, heightMm: 420, thicknessMm: 30 }];
    const { scale, lift, maxHeight, maxWidth, below } = fitStage(width, height);
    const geometry = buildGeometry(all, scale, maxHeight, maxWidth);
    const tallest = Math.max(...geometry.heights);
    // 큰 책 한 권 때문에 다른 책이 작아지지 않는다
    expect(geometry.heights.slice(0, 20)).toEqual(buildGeometry(books, scale, maxHeight, maxWidth).heights);
    expect(below).toBe(0);
    const stage = fitStage(width, height);
    for (const lines of [1, 2]) {
      const { lifts, heights } = raise(geometry, stage, Array(all.length).fill(lines));
      // 책마다 윗변이 같은 높이에 오고, 그 위에 책 이름이 들어갈 자리가 남는다
      const tops = heights.map((h, i) => h + lifts[i]!);
      expect(new Set(tops).size).toBe(1);
      expect(tops[0]! + stage.caption.titleLine * lines).toBeLessThan(stage.height);
    }
    expect(tallest + lift / 2 + 165).toBeLessThanOrEqual(height);
    expect(Math.max(...geometry.coverWidths)).toBeLessThan(width * 0.75);
  });

  test.each([
    [1344, 844],
    [1184, 664],
    [928, 712],
    [672, 968],
  ])(
    "%i×%i 에서 아래의 연도 줄에 내준 만큼 책장이 위쪽 줄로 올라가 책이 거의 작아지지 않고, 책 이름은 앱바와 떨어진다",
    (width, height) => {
      // 예전의 출처(20) · 선반(6)과 위쪽 줄(64)을 뺀 자리, 그리고 지금의 출처(28) · 선반과 위쪽 줄 대신 연도 줄(48)을 뺀 자리
      const before = fitStage(width, height - 26 - 64, true);
      const after = fitStage(width, height - 34 - 48, true, true);
      expect(after.scale / before.scale).toBeGreaterThan(0.95);
      expect(after.captionTop).toBeGreaterThanOrEqual(12);
      // 위쪽 줄과 나란한 책 이름은 그 줄의 화면 이름과 목록 열기를 비켜난다
      expect(after.captionTop).toBeLessThan(56);
      expect(after.titleWidth).toBe(Math.min(672, width - 232));
    },
  );

  test.each([
    [320, 390],
    [390, 486],
    [390, 634],
  ])(
    "%i×%i 휴대폰에서 펼친 책이 떠 있는 책 추가 버튼에 가리지 않고, 보통 책은 줄지 않는다",
    (width, height) => {
      const stage = fitStage(width, height);
      const sizes = [
        [152, 225],
        [225, 225],
        [250, 200],
        [210, 297],
      ].map(([widthMm, heightMm], i) => ({
        id: String(i),
        widthMm: widthMm!,
        heightMm: heightMm!,
        thicknessMm: 10,
      }));
      const row = buildGeometry(sizes, stage.scale, stage.maxHeight, stage.maxWidth, stage.corner);
      const { lifts } = raise(row, stage, [2, 2, 2, 2]);
      expect(row.heights[0]).toBe(Math.round(225 * stage.scale));
      for (const [i, cover] of row.coverWidths.entries()) {
        const beside = width / 2 + cover / 2 <= width - 72 + 1;
        // 버튼의 윗변은 내비게이션 바에서 72px, 책장의 바닥은 30px 위다
        const above = 30 + stage.below + lifts[i]! >= 72 - 1;
        expect(beside || above, `${i}`).toBe(true);
      }
    },
  );

  test("레일이 있으면 책장이 좁아져도 휴대폰의 배치를 쓰지 않는다", () => {
    expect(fitStage(544, 674, true).corner).toBeNull();
    expect(fitStage(488, 228, true).side).toBe(true);
  });

  test("세로로 긴 모니터에서는 책장이 최대 높이를 넘지 않고, 남는 자리를 위아래로 똑같이 나눈다", () => {
    const [tall, taller] = [fitStage(1080, 1756), fitStage(1080, 2396)];
    expect(tall.height).toBe(808);
    expect(taller.height).toBe(808);
    expect(taller.scale).toBe(tall.scale);
    for (const [stage, height] of [
      [tall, 1756],
      [taller, 2396],
    ] as const) {
      expect(stage.captionTop).toBe(stage.below);
      expect(stage.captionTop + stage.height + stage.below).toBe(height);
    }
  });

  test.each([
    [390, 642],
    [390, 478],
    [320, 700],
    [280, 900],
    [1080, 1756],
    [2560, 1330],
  ])("%i×%i 에서 최대 높이 때문에 보통 단행본이 줄지 않는다", (width, height) => {
    const { scale, maxHeight } = fitStage(width, height);
    expect(maxHeight).toBeGreaterThanOrEqual(Math.floor(225 * scale));
  });

  test("펼친 책의 올라설 높이가 바뀌면 이어서 옮기고, 책장의 높이가 바뀌면 책 이름과 함께 곧장 옮긴다", () => {
    const { motion } = shelf(5);
    run(motion, 3000);
    const lift = () => snapshot(motion).get("b0")!.lift;
    const { geometry } = motion;
    const from = lift();
    motion.relift({ ...geometry, lifts: geometry.lifts.map((v) => v - 39) });
    expect(lift()).toBe(from);
    let last = from;
    for (let i = 0; i < 100; i++) {
      motion.step(16);
      expect(lift()).toBeLessThanOrEqual(last);
      expect(last - lift()).toBeLessThan(5);
      last = lift();
    }
    expect(last).toBe(from - 39);
    motion.relift({ ...geometry, ceiling: geometry.ceiling + 10 });
    expect(lift()).toBe(from);
  });

  test("다 펼쳐져 멈춘 책만 눌린 것으로 본다", () => {
    const motion = new ShelfMotion(buildGeometry(makeBooks(5), 1));
    motion.replaceAll(motion.geometry, null, null);
    motion.showRow();
    expect(motion.restingId).toBeNull();
    for (let i = 0; i < 200; i++) motion.step(16);
    const [first, , third] = motion.geometry.ids;
    expect(motion.restingId).toBe(first);
    motion.goTo(third!);
    expect(motion.restingId).toBeNull();
    motion.step(16);
    expect(motion.restingId).toBeNull();
    for (let i = 0; i < 200; i++) motion.step(16);
    expect(motion.restingId).toBe(third);
    motion.grab();
    expect(motion.restingId).toBeNull();
  });
});
