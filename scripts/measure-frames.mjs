// 100권 책장의 프레임을 잰다. 서버를 먼저 띄운다: pnpm demo:build && pnpm demo:start -p 3112
//   BASE=http://127.0.0.1:3112 node scripts/measure-frames.mjs
// 라이트에서 재려면 SCHEME=light 를 붙인다
// 두 가지를 함께 잰다.
//  - rAF 간격: 메인 스레드가 막혀 늦어진 프레임(설계 문서와 같은 34ms 기준)
//  - 화면 프레임(PipelineReporter): 브라우저가 실제로 버린 프레임. 그리기 · 합성이 밀린 것까지 잡힌다
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://127.0.0.1:3112";
const THROTTLE = Number(process.env.THROTTLE ?? 4);
const DEVICES = {
  휴대폰: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  태블릿: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2 },
  데스크톱: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  "세로 모니터": { viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 },
  "데스크톱 2x": { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};

const recorder = () => {
  const state = { on: false, deltas: [], last: 0, sharp: 0 };
  window.__frames = state;
  // 커버플로우에 XL 이 겹쳐진 횟수
  new MutationObserver((records) => {
    for (const { addedNodes } of records)
      for (const node of addedNodes) if (state.on && node.src?.endsWith("/XL")) state.sharp++;
  }).observe(document, { childList: true, subtree: true });
  const tick = (now) => {
    if (state.on && state.last) state.deltas.push(now - state.last);
    state.last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const wait = (page, ms) => page.waitForTimeout(ms);

/**
 * 손가락으로 미는 것과 같은 간격(16ms)으로 끈다. path 는 [거리, 걸음 수] 의 목록.
 * start 를 주면 그 자리에서 세로로 끌고, 놓기 전에 hold(ms) 만큼 머문다
 */
async function drag(page, path, touch, { start, hold = 0 } = {}) {
  const { width, height } = page.viewportSize();
  const cdp = page.cdp;
  let x = start?.x ?? width / 2;
  let y = start?.y ?? height * 0.62;
  const send = (type) =>
    touch
      ? cdp.send("Input.dispatchTouchEvent", {
          type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[type],
          touchPoints: type === "up" ? [] : [{ x, y }],
        })
      : cdp.send("Input.dispatchMouseEvent", {
          type: { down: "mousePressed", move: "mouseMoved", up: "mouseReleased" }[type],
          x,
          y,
          button: "left",
          buttons: type === "up" ? 0 : 1,
          clickCount: type === "move" ? 0 : 1,
        });
  await send("down");
  for (const [distance, steps] of path) {
    for (let i = 0; i < steps; i++) {
      if (start) y += distance / steps;
      else x += distance / steps;
      await Promise.all([send("move"), wait(page, 14)]);
    }
  }
  if (hold) await wait(page, hold);
  await send("up");
}

/** 끝까지 내려 1000권을 다 그린다. 정렬을 바꾸기에 가장 무거운 상태다 */
const drawWholeLibrary = async (page) => {
  await page.waitForFunction(
    () => {
      const list = document.querySelector("[data-library]");
      list.scrollTop = list.scrollHeight;
      return list.querySelectorAll("[data-library-book]").length === 1000;
    },
    undefined,
    { timeout: 60_000 },
  );
  await wait(page, 600);
};

const yearButton = (page, year) =>
  page.locator("[data-year-bar]").getByRole("button", { name: `${year}년`, exact: true });
const openList = (page) => page.getByRole("button", { name: "목록 열기" }).click();
/** 데스크톱은 닫기 버튼, 휴대폰은 바텀시트의 손잡이 */
const closeList = (page) => page.getByRole("dialog").getByRole("button", { name: "닫기" }).click();
const pullSheet = async (page, distance, steps, hold) => {
  const { x, y, width } = await page
    .locator("[data-sheet-handle]")
    .filter({ visible: true })
    .last() // 시트 위에 시트가 있으면 맨 위 것
    .boundingBox();
  await drag(page, [[distance, steps]], true, { start: { x: x + width / 2, y: y + 24 }, hold });
};

const SCENARIOS = {
  "펼치고 멈추기": async (page) => {
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("ArrowRight");
      await wait(page, 1800);
    }
  },
  "XL 을 받는 중에 넘기기": async (page) => {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(i < 4 ? "ArrowRight" : "ArrowLeft");
      await wait(page, 750 + i * 60);
    }
  },
  "방향키로 20권 넘기기": async (page) => {
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("ArrowRight");
      await wait(page, 110);
    }
    await wait(page, 500);
  },
  // 돈키호테(225mm)에서 앞뒤로 오간다. 옆 책들과 키가 37mm 까지 다르다
  "키 차이가 큰 책 넘기기": async (page) => {
    await page.keyboard.press("Home");
    for (let i = 0; i < 17; i++) await page.keyboard.press("ArrowRight");
    await wait(page, 800);
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowRight", "ArrowLeft"])
      for (const gap of [650, 90]) {
        await page.keyboard.press(key);
        await wait(page, gap);
      }
    await wait(page, 700);
  },
  "캐시가 빈 채로 20권 넘기기": async (page) => {
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("ArrowRight");
      await wait(page, i % 5 === 4 ? 900 : 300);
    }
  },
  "빠르게 끌기 · 방향 바꾸기": async (page, touch) => {
    for (let i = 0; i < 4; i++) {
      await drag(page, [[-170, 6]], touch);
      await wait(page, 160);
    }
    await drag(
      page,
      [
        [-160, 8],
        [300, 10],
        [-150, 6],
      ],
      touch,
    );
    await wait(page, 700);
  },
  "펼치는 중 다시 밀기": async (page, touch) => {
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("ArrowLeft");
      await wait(page, 170);
      await drag(page, [[60, 5]], touch);
      await wait(page, 240);
    }
    await wait(page, 500);
  },
  "연도 줄 연타": async (page) => {
    // 휴대폰에는 이 줄이 없다
    if (!(await page.locator("[data-year-bar]").first().isVisible())) return;
    for (const [years, gap] of [
      [[2025, 2024], 700],
      [[2025, 2026], 90],
      [[2025, 2024, 2025, 2026, 2025, 2024], 90],
      [[2025, 2026, 2025, 2024, 2025, 2026], 60],
      [[2025], 90],
      [[2026], 90],
    ]) {
      for (const year of years) {
        await yearButton(page, year).click();
        await wait(page, gap);
      }
      await wait(page, 700);
    }
  },
  "연도 시트 열고 닫기": async (page) => {
    const open = page.getByRole("button", { name: /연도 고르기$/ });
    // 휴대폰에만 있다
    if ((await open.count()) === 0) return;
    for (let i = 0; i < 3; i++) {
      await open.click();
      await wait(page, 600);
      await page.keyboard.press("Escape");
      await wait(page, 450);
    }
    // 골라서 닫는 것까지
    for (const name of [/^2025년/, /^2026년/]) {
      await open.click();
      await wait(page, 500);
      await page
        .getByRole("menuitemradio", { name })
        .or(page.getByRole("dialog").getByRole("button", { name }))
        .click();
      await wait(page, 1000);
    }
  },
  // 여닫는 동안과, 골라서 화면의 글자가 모두 바뀌는 순간. 끝나면 한국어로 돌아온다
  "언어 여닫고 고르기": async (page) => {
    const open = async () => {
      const buttons = page.locator("header button").filter({ visible: true });
      // 넓은 화면에서는 앱바의 첫 버튼이 언어다
      if ((await buttons.count()) > 1) return buttons.first().click();
      await buttons.click();
      await wait(page, 450);
      // 이름은 고른 언어로 바뀐다. 항목의 차례로 찾는다
      await page.locator("[data-menu-body] li button").nth(2).click();
    };
    for (let i = 0; i < 3; i++) {
      await open();
      await wait(page, 600);
      await page.keyboard.press("Escape");
      await wait(page, 450);
    }
    for (const name of ["English", "日本語", "한국어"]) {
      await open();
      await wait(page, 500);
      await page.locator(`:is([role=menuitemradio], [role=dialog] li button):text-is("${name}")`).click();
      await wait(page, 1200);
    }
  },
  "목록 창 열고 닫기": async (page) => {
    for (let i = 0; i < 4; i++) {
      await openList(page);
      await wait(page, 500);
      await closeList(page);
      await wait(page, 350);
    }
  },
  "바텀시트 끌어 닫기": async (page, touch) => {
    if (!touch) return;
    for (let i = 0; i < 3; i++) {
      await openList(page);
      await wait(page, 450);
      await pullSheet(page, 120, 10, 120); // 조금 끌면 돌아온다
      await wait(page, 350);
      await pullSheet(page, 300, 12, 0);
      await wait(page, 400);
    }
  },
  "프로필 시트 끌어 닫기": async (page, touch) => {
    if (!touch) return;
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "프로필 메뉴" }).click();
      await wait(page, 450);
      await pullSheet(page, 50, 6, 120); // 조금 끌면 돌아온다
      await wait(page, 350);
      await pullSheet(page, 160, 10, 0);
      await wait(page, 400);
    }
  },
  "책 열고 닫기(메모)": async (page) => {
    await page.getByRole("listbox").focus();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("Enter");
      await wait(page, 850);
      await page.keyboard.press("Escape");
      await wait(page, 750);
    }
    // 도는 도중에 되돌리기
    for (const [key, gap] of [
      ["Enter", 250],
      ["Escape", 180],
      ["Enter", 220],
      ["Escape", 750],
    ]) {
      await page.keyboard.press(key);
      await wait(page, gap);
    }
  },
  // 뒤집히는 동안 자판이 올라오고, 닫히는 동안 내려간다(창 높이까지 바뀌는 브라우저)
  "메모 여닫는 중 자판": async (page) => {
    const { width, height } = page.viewportSize();
    for (let i = 0; i < 3; i++) {
      await page.getByRole("listbox").focus();
      await page.keyboard.press("Enter");
      await wait(page, 150);
      await page.setViewportSize({ width, height: Math.round(height * 0.6) });
      await wait(page, 900);
      await page.keyboard.press("Escape");
      await wait(page, 120);
      await page.setViewportSize({ width, height });
      await wait(page, 900);
    }
  },
  "문의 창 여닫기": async (page) => {
    const inquiry = page.getByRole("dialog", { name: "문의하기" });
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "프로필 메뉴" }).click();
      await wait(page, 400);
      await page.getByRole("dialog").getByRole("button", { name: "문의하기" }).click();
      await inquiry.waitFor();
      await wait(page, 350);
      await page.keyboard.press("Escape");
      await wait(page, 350);
    }
  },
  "책 추가 창 여닫기": async (page) => {
    const dialog = page.getByRole("dialog", { name: "책 추가" });
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "책 추가", exact: true }).click();
      await dialog.waitFor();
      await wait(page, 450);
      await dialog.getByRole("button", { name: "닫기" }).click();
      await wait(page, 400);
    }
  },
  "창 크기 바꾸기": async (page) => {
    const { width, height } = page.viewportSize();
    for (let i = 1; i <= 12; i++) {
      await page.setViewportSize({ width: width - i * 4, height: height - i * 6 });
      await wait(page, 30);
    }
    await page.setViewportSize({ width, height });
    await wait(page, 400);
  },
  "화살표 연타": async (page) => {
    const next = page.getByRole("button", { name: "다음 책", exact: true });
    if ((await next.count()) === 0) return;
    for (let i = 0; i < 20; i++) {
      await next.click();
      await wait(page, 70);
    }
    for (let i = 0; i < 6; i++) {
      await page.getByRole("button", { name: "이전 책", exact: true }).click();
      await wait(page, 260);
    }
    await wait(page, 500);
  },
  "별점(누르고 바로 넘기기 포함)": async (page) => {
    for (let i = 0; i < 6; i++) {
      const stars = page.locator("main").getByRole("group", { name: /별점$/ }).first();
      await stars
        .getByRole("button")
        .nth(i % 5)
        .click();
      await wait(page, i % 2 ? 60 : 650);
      await page.getByRole("listbox").focus();
      await page.keyboard.press("ArrowRight");
      await wait(page, 700);
    }
  },
  "레일 펼치고 접기": async (page) => {
    const menu = page.getByRole("button", { name: "메뉴", exact: true });
    // 휴대폰과 옛 빌드에는 없다
    if ((await menu.count()) === 0) return;
    for (let i = 0; i < 6; i++) {
      await menu.click();
      await wait(page, 700);
    }
    // 도중에 되돌리기
    for (const gap of [90, 60, 140, 40, 90, 700]) {
      await menu.click();
      await wait(page, gap);
    }
  },
  "내 서재 · 어워드 스크롤": async (page, touch) => {
    const { width, height } = page.viewportSize();
    for (const name of ["내 서재", /어워드/]) {
      await page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();
      await wait(page, 900);
      // 위쪽 줄이 숨고 나오는 것이 여러 번 섞이게 오르내린다
      for (const yDistance of [-500, 200, -400, 300, -200, 900])
        await page.cdp.send("Input.synthesizeScrollGesture", {
          x: width / 2,
          y: yDistance < 0 ? height * 0.8 : height * 0.3,
          yDistance: Math.max(-height * 0.6, Math.min(height * 0.5, yDistance)),
          speed: 1200,
          gestureSourceType: touch ? "touch" : "mouse",
        });
    }
    await page.getByRole("navigation", { name: "화면" }).getByRole("link", { name: "기록부" }).click();
    await wait(page, 900);
  },
  "내 서재 열고 닫기": async (page) => {
    const library = page.getByRole("link", { name: "내 서재" });
    for (let i = 0; i < 3; i++) {
      await library.click();
      await wait(page, 500);
      await page
        .locator("[data-library-book]")
        .nth(3 + i * 4)
        .click();
      await wait(page, 900);
    }
  },
  // 시트 · 메뉴가 열리고 닫히는 동안과, 골라서 목록이 바뀌는 순간. 책은 1000권이다(PREPARE).
  // 천 줄에서 이름으로 버튼을 찾으면(getByRole) 찾는 일이 화면을 막으므로 CSS 로 찾는다
  "정렬 여닫고 고르기": async (page) => {
    const open = page.locator('button[aria-label="정렬하기"]');
    for (let i = 0; i < 3; i++) {
      await open.click();
      await wait(page, 500);
      await page.keyboard.press("Escape");
      await wait(page, 400);
    }
    for (const name of ["제목순", "저자순", "별점 높은 순", "최근 추가순"]) {
      // 고르면 처음 몇 줄만 남는다. 천 줄을 다시 그려 두는 동안은 재지 않는다
      await page.evaluate(() => (window.__frames.on = false));
      await drawWholeLibrary(page);
      await page.evaluate(() => (window.__frames.on = true));
      await open.click();
      await wait(page, 500);
      await page.locator(`:is([role=menuitemradio], [role=dialog] li button):text-is("${name}")`).click();
      await wait(page, 1000);
    }
  },
  "화면 오가기": async (page) => {
    for (const name of [/어워드/, "기록부", "내 서재", "기록부", "내 서재", /어워드/, "내 서재", "기록부"]) {
      await page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();
      await wait(page, 650);
    }
    // 연달아 누르기
    for (const name of ["내 서재", "기록부", /어워드/, "내 서재", /어워드/, "기록부"]) {
      await page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();
      await wait(page, 90);
    }
    await wait(page, 700);
  },
  // 응답을 1.5초씩 늦춘다. 표시가 나타나고, 도는 동안과, 내용으로 바뀌는 순간
  "기다리는 표시": async (page) => {
    const late = async (route) => {
      const headers = route.request().headers();
      if (("rsc" in headers && !("next-router-prefetch" in headers)) || /\/api\//.test(route.request().url()))
        await wait(page, 1500);
      await route.continue().catch(() => {});
    };
    await page.route("**/*", late);
    const nav = page.getByRole("navigation", { name: "화면" });
    for (const name of [/어워드/, "기록부", "내 서재"]) {
      await nav.getByRole("link", { name }).click();
      await wait(page, 2400);
    }
    await page.unroute("**/*", late);
    await nav.getByRole("link", { name: "기록부" }).click();
    await wait(page, 900);
  },
  "어워드 연도 바꾸기": async (page) => {
    const nav = page.getByRole("navigation", { name: "화면" });
    await nav.getByRole("link", { name: /어워드/ }).click();
    await wait(page, 900);
    const sheet = page.getByRole("button", { name: /연도 고르기$/ });
    for (const year of [2025, 2024, 2026]) {
      if ((await sheet.count()) > 0) {
        await sheet.click();
        await wait(page, 500);
        await page
          .getByRole("dialog")
          .getByRole("button", { name: new RegExp(`^${year}년`) })
          .click();
      } else {
        await yearButton(page, year).filter({ visible: true }).click();
      }
      await wait(page, 1100);
    }
    await nav.getByRole("link", { name: "기록부" }).click();
    await wait(page, 900);
  },
  "어워드 책 여닫기": async (page, touch) => {
    const nav = page.getByRole("navigation", { name: "화면" });
    await nav.getByRole("link", { name: /어워드/ }).click();
    await wait(page, 900);
    for (let i = 0; i < 4; i++) {
      await page.locator("[data-rank-book]").nth(i).click();
      await wait(page, 600);
      if (touch && i % 2) await pullSheet(page, 220, 10, 0);
      else await page.keyboard.press("Escape");
      await wait(page, 450);
    }
    await nav.getByRole("link", { name: "기록부" }).click();
    await wait(page, 900);
  },
  // 책 창은 열어 둔 채 연도의 시트(메뉴)만 여닫는다. 고르기와 뒤로 가기, 끌어내리기까지
  "어워드 책의 연도 여닫기": async (page, touch) => {
    const nav = page.getByRole("navigation", { name: "화면" });
    await nav.getByRole("link", { name: /어워드/ }).click();
    await wait(page, 900);
    await page.locator("[data-rank-book]").first().click();
    await wait(page, 600);
    const open = () => page.getByRole("dialog").getByRole("group").getByRole("button").first().click();
    const closings = [() => page.keyboard.press("Escape"), () => page.keyboard.press("Escape")];
    if (touch)
      closings.push(
        () => page.goBack(),
        () => pullSheet(page, 220, 10, 0),
      );
    for (const close of closings) {
      await open();
      await wait(page, 550);
      await close();
      await wait(page, 450);
    }
    for (const name of [/^2025년/, /^2026년/]) {
      await open();
      await wait(page, 550);
      await page
        .getByRole("menuitemradio", { name })
        .or(page.getByRole("dialog").last().getByRole("button", { name }))
        .click();
      await wait(page, 500);
    }
    await page.keyboard.press("Escape");
    await wait(page, 450);
    await nav.getByRole("link", { name: "기록부" }).click();
    await wait(page, 900);
  },
  "100권 목록에서 끌어 옮기기": async (page, touch) => {
    await openList(page);
    await wait(page, 400);
    const box = await page.locator("[role=dialog] [tabindex='-1']:has(ul)").boundingBox();
    // 가운데로 짧게, 아래 끝까지 저절로 스크롤, 다시 위로
    for (const [to, hold] of [
      [0.6, 200],
      [0.98, 1500],
      [0.08, 1200],
    ]) {
      const grips = page.locator("[data-grip]");
      const visible = await grips.evaluateAll((els) =>
        els.findIndex((el) => el.getBoundingClientRect().top > 170),
      );
      const grip = await grips.nth(visible).boundingBox();
      const start = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
      await drag(page, [[box.y + box.height * to - start.y, 14]], touch, { start, hold });
      await wait(page, 500);
    }
    await closeList(page);
    await wait(page, 300);
  },
  "책 빼기 · 여러 권 추가": async (page) => {
    await openList(page);
    for (let i = 0; i < 6; i++) {
      await page
        .locator("[data-row]")
        .getByRole("button", { name: /독서기록부에서 빼기$/ })
        .first()
        .click();
      await page.getByRole("button", { name: "책 빼기" }).click();
      await page.getByRole("alertdialog").waitFor({ state: "detached" });
      await wait(page, 350);
    }
    await closeList(page);
    await wait(page, 300);
    await page.getByRole("button", { name: "책 추가" }).click();
    await page.getByRole("searchbox").fill(process.env.ADD_QUERY ?? "4");
    await page.keyboard.press("Enter");
    const found = page.getByRole("list", { name: "검색 결과" }).getByRole("button");
    await found.first().waitFor();
    for (let i = 0; i < Math.min(6, await found.count()); i++) await found.nth(i).click();
    await page.getByRole("button", { name: /권 추가$/ }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await wait(page, 1300);
  },
};

/** 화면을 끝까지 내린다. 휴대폰은 손가락, 데스크톱은 휠과 같은 속도로 */
const scrollThrough = async (page, touch) => {
  const { width, height } = page.viewportSize();
  const rest = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
  for (let left = await rest(), tries = 0; left > 2 && tries < 60; left = await rest(), tries++)
    await page.cdp.send("Input.synthesizeScrollGesture", {
      x: width / 2,
      y: height * 0.8,
      yDistance: -Math.min(left, height * 0.6),
      speed: 1600,
      gestureSourceType: touch ? "touch" : "mouse",
    });
};

/** 로그인하기 전의 소개 화면에서 잰다 */
const INTRO = {
  // 책장이 밀려 와 첫 책이 펼쳐질 때까지
  "소개 첫 등장": async (page) => {
    await page.reload({ waitUntil: "commit" });
    await page.getByRole("option").first().waitFor();
    await page.evaluate(() => Object.assign(window.__frames, { on: true, deltas: [], last: 0, sharp: 0 }));
    await wait(page, 2500);
  },
  "소개 책장 밀기": async (page, touch) => {
    for (const distance of [-170, -170, 220, -120, 260]) {
      await drag(page, [[distance, 8]], touch);
      await wait(page, 750);
    }
    await page.getByRole("listbox").focus();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press(i < 5 ? "ArrowRight" : "ArrowLeft");
      await wait(page, i % 3 ? 120 : 700);
    }
  },
  "소개 화면 끝까지 스크롤": async (page, touch) => {
    await page.evaluate(() => scrollTo(0, 0));
    await wait(page, 300);
    await scrollThrough(page, touch);
    await wait(page, 500);
  },
  "소개 메모 여닫기": async (page) => {
    const [open, close] = [/메모 열기$/, "메모 닫기"].map((name) => page.getByRole("button", { name }));
    if ((await open.count()) === 0) return;
    await open.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await wait(page, 1800);
    for (let i = 0; i < 3; i++) {
      await close.click();
      await wait(page, 900);
      await open.click();
      await wait(page, 1000);
    }
  },
};

/** 재기 전에 할 일 */
const PREPARE = {
  "정렬 여닫고 고르기": async (page) => {
    await page.route("**/api/library/*", async (route) => {
      const response = await route.fetch();
      const { books } = await response.json();
      const many = Array.from({ length: 1000 }, (_, i) => {
        const book = books[i % books.length];
        return { ...book, id: `${book.id}-${i}`, title: `${book.title} ${i}`, rating: i % 6 || null };
      });
      await route.fulfill({ response, json: { books: many } });
    });
    await page.getByRole("link", { name: "내 서재" }).click();
    await page.locator("[data-library-book]").first().waitFor();
    await drawWholeLibrary(page);
  },
  // 표지와 제목 글꼴이 넘기는 동안 도착하게 한다(4G 정도의 통신)
  "캐시가 빈 채로 20권 넘기기": async (page) => {
    await page.cdp.send("Network.enable");
    await page.cdp.send("Network.clearBrowserCache");
    await page.cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 60,
      downloadThroughput: (9 * 1024 * 1024) / 8,
      uploadThroughput: (3 * 1024 * 1024) / 8,
    });
    await page.reload();
    await page.getByRole("option").first().waitFor();
    await wait(page, 300);
  },
};

const summarize = (deltas, trace, sharp) => {
  const sorted = deltas.toSorted((a, b) => a - b);
  const late = deltas.filter((d) => d > 34).length;
  const reports = trace
    .filter((e) => e.name === "PipelineReporter" && e.args?.frame_reporter)
    .map((e) => e.args.frame_reporter)
    .filter((r) => r.state !== "STATE_NO_UPDATE_DESIRED");
  const dropped = reports.filter((r) => r.state === "STATE_DROPPED").length;
  const blank = reports.filter((r) => r.has_missing_content).length;
  return {
    프레임: deltas.length,
    "34ms 초과": `${late} (${((late / Math.max(1, deltas.length)) * 100).toFixed(1)}%)`,
    "95%": `${(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1)}ms`,
    최대: `${(sorted.at(-1) ?? 0).toFixed(1)}ms`,
    "버린 화면 프레임": `${dropped}/${reports.length} (${((dropped / Math.max(1, reports.length)) * 100).toFixed(1)}%)`,
    "덜 그려진 프레임": blank,
    XL: sharp,
  };
};

const browser = await chromium.launch({ channel: "chrome" });
console.log(`Chrome ${browser.version()} · CPU ${THROTTLE}배 감속 · ${BASE}`);
for (const [device, options] of Object.entries(DEVICES)) {
  if (process.env.DEVICE && process.env.DEVICE !== device) continue;
  const context = await browser.newContext({
    ...options,
    locale: "ko-KR",
  });
  await context.addCookies([{ name: "theme", value: process.env.SCHEME ?? "dark", url: BASE }]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(recorder);
  page.cdp = await context.newCDPSession(page);
  const throttle = (rate) => page.cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const rows = {};
  const measure = async (scenarios) => {
    for (const [name, run] of Object.entries(scenarios)) {
      if (process.env.ONLY && !process.env.ONLY.split(",").some((part) => name.includes(part))) continue;
      await PREPARE[name]?.(page);
      // 내 서재에서 재는 것도 있다
      if (await page.getByRole("listbox").isVisible()) await page.getByRole("listbox").focus();
      await wait(page, 200);
      await browser.startTracing(page, { categories: ["cc", "benchmark", "viz"] });
      await page.evaluate(() => Object.assign(window.__frames, { on: true, deltas: [], last: 0, sharp: 0 }));
      await run(page, options.hasTouch === true);
      const { deltas, sharp } = await page.evaluate(() => {
        window.__frames.on = false;
        return window.__frames;
      });
      const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
      // 그 기능이 없는 옛 빌드
      if (deltas.length < 5) continue;
      rows[name] = summarize(deltas, trace, sharp);
      if (PREPARE[name]) await page.cdp.send("Network.disable");
      if (name.startsWith("정렬")) {
        await page.unroute("**/api/library/*");
        await page.getByRole("link", { name: "기록부" }).click();
        await page.getByRole("listbox").waitFor();
      }
    }
  };
  await page.goto(BASE);
  await page.getByRole("option").first().waitFor();
  await wait(page, 1500);
  await throttle(THROTTLE);
  await measure(INTRO);
  await throttle(1);
  await page.goto(`${BASE}/login`);
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.getByRole("option").first().waitFor();
  await wait(page, 1500);
  await throttle(THROTTLE);
  await measure(SCENARIOS);
  console.log(
    `\n■ ${device} ${options.viewport.width}×${options.viewport.height} @${options.deviceScaleFactor}x`,
  );
  console.table(rows);
  await context.close();
}
await browser.close();
