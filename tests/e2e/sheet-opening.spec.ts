import { expect, test, type Page } from "@playwright/test";
import { currentYear } from "./years";

// 바텀시트는 언제 열어도 아래에서 올라온다. 중간 없이 다 열린 자리에 나타나지 않는다
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/**
 * 시트의 자리를 매 프레임 적는다(1 은 화면 아래, 0 은 다 열린 자리).
 * 그린 다음에 재야 한다. 그리기 전에 재면 스타일이 앞당겨 계산되어 없던 전환이 생길 수 있다
 */
const record = () => {
  const places: (number | null)[] = [];
  Object.assign(window, { places });
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    const sheet = [...document.querySelectorAll<HTMLElement>("[data-slot=dialog-content]")].find(
      (el) => el.offsetHeight > 0,
    );
    places.push(sheet ? new DOMMatrix(getComputedStyle(sheet).transform).m42 / sheet.offsetHeight : null);
  };
  const tick = () => {
    channel.port2.postMessage(null);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const places = (page: Page) =>
  page.evaluate(() => (window as unknown as { places: (number | null)[] }).places);

/** open 으로 연 시트가 올라오는 중간의 자리들을 거쳐 다 열린다 */
async function expectRise(page: Page, open: () => Promise<void>) {
  await page.evaluate(() => ((window as unknown as { places: unknown[] }).places.length = 0));
  await open();
  await expect.poll(async () => (await places(page)).at(-1)).toBe(0);
  const between = (await places(page)).filter((at) => at !== null && at > 0.02 && at < 0.98);
  expect(between.length).toBeGreaterThanOrEqual(3);
}
const close = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
const actAs = async (page: Page, user: string) => {
  await page.addInitScript(record);
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
};
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).tap();

test("어워드의 시트는 화면을 연 뒤 처음 누를 때도, 연도를 바꾸거나 연 채로 떠났다 와도 아래에서 올라온다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-9");
  const card = (n: number) => page.locator("[data-rank-book]:visible").nth(n);
  await page.goto(`/awards?year=${currentYear - 1}`);
  await page.waitForLoadState("networkidle");
  await expectRise(page, () => card(0).tap());
  await close(page);
  await expectRise(page, () => card(1).tap());
  await close(page);

  await page.getByRole("button", { name: /연도 고르기$/ }).tap();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`^${currentYear - 2}년`) })
    .tap();
  await expect(page.getByText(`${currentYear - 2}년에 많이 읽은 책`)).toBeAttached();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectRise(page, () => card(0).tap());
  await close(page);

  // 연 채로 떠나면 닫힌다. 돌아왔을 때 저절로 떠 있지 않다
  await tab(page, "내 서재");
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await tab(page, "어워드");
  await expect(card(0)).toBeVisible();
  await page.waitForTimeout(300);
  await card(0).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await page.goForward();
  await expect(card(0)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectRise(page, () => card(2).tap());
});

test("독서기록부의 목록 시트도 처음 열 때와 연 채로 떠났다 왔을 때 아래에서 올라온다", async ({ page }) => {
  await actAs(page, "demo-reader-9");
  // 어워드에서 시작해야 뒤로 갔을 때 기록부가 가려진 채 남는다
  await page.goto("/awards");
  await expect(page.locator("[data-rank-book]").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await tab(page, "독서기록부");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1000);
  const list = page.getByRole("button", { name: "목록 열기" });
  await expectRise(page, () => list.tap());
  await close(page);
  await expectRise(page, () => list.tap());
  await page.goBack();
  await expect(page.locator("[data-rank-book]:visible").first()).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/view=list/);
  await expectRise(page, () => list.tap());
});

test("아이콘 버튼, 연도 버튼, 어워드의 카드는 손가락을 댄 순간 눌린 색이 되고 떼면 돌아온다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-9");
  const cdp = await page.context().newCDPSession(page);
  const press = async (selector: string, pseudo?: string) => {
    const target = page.locator(selector).filter({ visible: true }).first();
    await expect(target).toBeVisible();
    const alpha = () =>
      target.evaluate((el, pseudo) => {
        const { backgroundColor } = getComputedStyle(el, pseudo);
        return backgroundColor === "rgba(0, 0, 0, 0)" ? 0 : 1;
      }, pseudo);
    expect(await alpha()).toBe(0);
    const { x, y, width, height } = (await target.boundingBox())!;
    const at = { x: x + width / 2, y: y + height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    // 브라우저의 :active 는 100ms 쯤 뒤에야 켜진다
    expect(await target.getAttribute("data-pressed"), selector).toBe("");
    expect(await alpha(), selector).toBe(1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect.poll(alpha).toBe(0);
  };
  await page.goto("/");
  await press('[aria-label="목록 열기"]', "::before");
  await press('[aria-label$="연도 고르기"]');
  await tab(page, "내 서재");
  await press('[aria-label="정렬하기"]', "::before");
  await tab(page, "어워드");
  await press("[data-rank-book]");
  await page.goto("/login");
  await press('[aria-label="언어 고르기"]', "::before");
});

test("목록은 열 때마다 첫 프레임부터 맨 위이고, 연 동안에는 보던 자리를 지킨다", async ({ page }) => {
  await actAs(page, "demo-me");
  // 목록이 드러나 있는 모든 프레임의 스크롤 자리. 그린 다음에 적는다
  await page.addInitScript(() => {
    const tops: number[] = [];
    Object.assign(window, { tops });
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      const list = document.querySelector("[role=dialog] [tabindex='-1']:has([data-row])");
      if (list && list.clientHeight > 0) tops.push(list.scrollTop);
    };
    const tick = () => {
      channel.port2.postMessage(null);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const list = page.locator("[role=dialog] [tabindex='-1']:has(ul)");
  const top = () => list.evaluate((el) => el.scrollTop);
  const forget = () => page.evaluate(() => void ((window as unknown as { tops: number[] }).tops.length = 0));
  /** 지금까지 드러난 프레임이 모두 맨 위였다 */
  const expectTop = async (name: string) => {
    await expect(list, name).toHaveAttribute("data-awake", "");
    await page.waitForTimeout(500);
    const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
    expect(tops.length, name).toBeGreaterThan(5);
    expect(Math.max(...tops), name).toBe(0);
  };
  const button = page.getByRole("button", { name: "목록 열기" });
  const open = async (name: string) => {
    await forget();
    await button.tap();
    await expectTop(name);
  };
  const scroll = async () => {
    await list.evaluate((el) => el.scrollTo({ top: 3000 }));
    await page.waitForTimeout(300);
    expect(await top()).toBe(3000);
  };

  await page.goto("/");
  await page.getByRole("listbox").focus();
  await page.keyboard.press("End");
  await page.locator("[data-row]").nth(99).waitFor({ state: "attached" });
  await open("끝의 책을 펼친 채");
  await scroll();
  await close(page);
  await open("스크롤하고 닫은 뒤");

  // 닫히는 중에 다시 열 때
  await scroll();
  await page.keyboard.press("Escape");
  await expect(list).toBeVisible();
  await button.evaluate((el: HTMLElement) => {
    el.click();
    (window as unknown as { tops: number[] }).tops.length = 0;
  });
  await expectTop("닫히는 중에");

  // 연 동안에는 별점을 주거나 확인 창을 여닫아도 그 자리다
  await scroll();
  const rows = page.locator("[data-row]");
  const seen = await rows.evaluateAll((all) => all.findIndex((row) => row.getBoundingClientRect().top > 300));
  await rows.nth(seen).getByRole("button", { name: /^4점/ }).tap();
  await rows.nth(seen).locator("[data-remove]").tap();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(await top()).toBe(3000);

  // 연 채로 연도가 바뀌면 새 연도의 맨 위다
  await page.evaluate((thisYear) => {
    const at = (year: number) => `${window.location.pathname}?view=list&year=${year}`;
    window.history.replaceState(null, "", at(thisYear - 1));
    window.history.pushState(null, "", at(thisYear));
  }, currentYear);
  await page.goBack();
  await expect(rows).toHaveCount(36);
  expect(await top()).toBe(0);

  // 목록이 열린 주소를 새로 열 때
  await page.goto(`${new URL(page.url()).pathname}?view=list&year=${currentYear}`);
  await expectTop("새로 열 때");
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`목록의 첫 책과 마지막 책은 그라데이션과 출처 알약에 덮이지 않고, 알약의 옆은 목록이 받는다 (${width}×${height})`, async ({
    page,
  }) => {
    await actAs(page, "demo-me");
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.getByRole("button", { name: "목록 열기" }).click();
    const list = page.locator("[role=dialog] [tabindex='-1']:has(ul)");
    await expect(list).toHaveAttribute("data-awake", "");
    await page.waitForTimeout(500);
    const pill = page.getByRole("dialog").getByText("예시 책 정보", { exact: true });
    // 예시 데이터에는 링크가 없다. 실제 화면과 같은 글과 링크를 넣는다
    await pill.evaluate((el) => {
      const link = Object.assign(document.createElement("a"), { href: "#", textContent: "예스24" });
      link.dataset.source = "";
      el.replaceChildren("도서 정보 제공: ", link);
    });
    const look = () =>
      list.evaluate((el) => {
        const [above, below] = [...el.parentElement!.querySelectorAll(":scope > [aria-hidden]")].map((edge) =>
          edge.getBoundingClientRect(),
        );
        const rows = [...el.querySelectorAll("[data-row]")];
        const pill = document.querySelector("[data-source]")!.parentElement!.getBoundingClientRect();
        const at = (x: number) => {
          const hit = document.elementFromPoint(x, pill.y + pill.height / 2);
          return hit?.closest("[data-source]") ? "link" : el.contains(hit) ? "list" : hit?.tagName;
        };
        return {
          fadeTop: above!.bottom,
          fadeEnd: below!.top,
          pill: pill.top,
          first: Math.min(...[...rows[0]!.children].map((each) => each.getBoundingClientRect().top)),
          last: rows.at(-1)!.getBoundingClientRect().bottom,
          hits: [pill.left + 4, pill.right - 4, pill.left - 6, pill.right + 6].map(at),
        };
      });
    const start = await look();
    expect(start.fadeTop).toBeGreaterThan(0);
    expect(start.first).toBeGreaterThanOrEqual(start.fadeTop - 0.5);
    expect(start.hits).toEqual(["link", "link", "list", "list"]);
    // 줄이 그려지며 높이가 정해지면 끝도 달라질 수 있다
    await expect
      .poll(async () => {
        await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
        const { last, fadeEnd, pill } = await look();
        return last <= Math.min(fadeEnd, pill) + 0.5;
      })
      .toBe(true);
  });

test("목록을 위로 스크롤해도 보던 줄이 밀리지 않는다. 그리기 전의 줄과 그린 뒤의 높이가 같다", async ({
  page,
}) => {
  await actAs(page, "demo-me");
  // 제목이 두 줄이 되는 책도 있게 좁힌다
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.locator("[data-row]").nth(99).waitFor({ state: "attached" });
  // 줄마다 처음 높이와, 다 그린 뒤의 높이를 견준다. 처음 높이는 목록이 드러난 첫 프레임을 그린 바로 뒤에 잰다
  await page.evaluate(() => {
    const list = document.querySelector("[data-row]")!.parentElement!.parentElement!;
    const rows = [...list.querySelectorAll<HTMLElement>("[data-row]")];
    const measure = () => rows.map((row) => row.getBoundingClientRect().height);
    Object.assign(window, { measure });
    const channel = new MessageChannel();
    const watch = () => {
      if (list.clientHeight === 0) requestAnimationFrame(watch);
      else channel.port2.postMessage(null);
    };
    channel.port1.onmessage = () => {
      const left = rows.filter((row) => row.dataset.drawn === undefined).length;
      Object.assign(window, { before: { heights: measure(), left } });
    };
    requestAnimationFrame(watch);
  });
  await page.getByRole("button", { name: "목록 열기" }).tap();
  await expect(page.locator("[data-row]").first()).toBeInViewport();
  // 화면 밖의 줄도 스크롤해 다가가기 전에 미리 그려진다
  const list = page.locator("[role=dialog] [tabindex='-1']:has(ul)");
  const ready = () =>
    list.evaluate((el) => {
      const { top, bottom, height } = el.getBoundingClientRect();
      return [...el.querySelectorAll<HTMLElement>("[data-row]")]
        .filter((row) => row.getBoundingClientRect().bottom > top - height)
        .filter((row) => row.getBoundingClientRect().top < bottom + height)
        .every((row) => row.dataset.drawn !== undefined);
    });
  await expect.poll(ready).toBe(true);
  await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight / 2 }));
  await expect.poll(ready).toBe(true);
  await page.addStyleTag({ content: "[data-row] { content-visibility: visible !important }" });
  const { before, after } = await page.evaluate(() => {
    const w = window as unknown as { before: { heights: number[]; left: number }; measure: () => number[] };
    return { before: w.before, after: w.measure() };
  });
  expect(before.left).toBeGreaterThan(50);
  expect(after).toHaveLength(100);
  // 제목이 한 줄인 책과 두 줄인 책이 다 있어야 뜻이 있다
  expect(new Set(after.map(Math.round)).size).toBeGreaterThan(1);
  before.heights.forEach((height, i) => expect(Math.abs(height - after[i]!)).toBeLessThan(0.1));
});

test("목록을 연 뒤에 제목이 와도 보던 줄이 움직이지 않고, 굴리는 중에는 스크롤 자리를 고치지 않는다", async ({
  page,
}) => {
  await actAs(page, "demo-me");
  await page.setViewportSize({ width: 320, height: 700 });
  // 처음에는 제목이 하나도 없고, 다시 물을 때마다 앞 50권, 100권의 제목이 온다. 두 번째부터는 보내라고 할 때 온다
  const go: (() => void)[] = [];
  const gates = [0, 1].map(() => new Promise<void>((resolve) => go.push(resolve)));
  let asked = 0;
  await page.route(`**/api/shelf/*/${currentYear}`, async (route) => {
    const turn = asked++;
    if (turn > 0) await gates[turn - 1];
    const response = await route.fetch();
    const body = (await response.json()) as { books: object[] };
    const unknown = {
      status: "pending",
      title: "",
      author: "",
      publisher: "",
      coverUrl: null,
      spineUrl: null,
    };
    const books = body.books.map((book, i) => (i < turn * 50 ? book : { ...book, ...unknown }));
    await route.fulfill({ response, json: { ...body, books } });
  });
  await page.goto("/");
  await page.waitForURL(/\/s\//);
  await page.goto(`${new URL(page.url()).pathname}?year=${currentYear - 1}`);
  await page.getByRole("button", { name: /연도 고르기$/ }).tap();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`^${currentYear}년`) })
    .tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator("[data-row]").nth(99).waitFor({ state: "attached" });
  await page.getByRole("button", { name: "목록 열기" }).tap();
  const list = page.locator("[role=dialog] [tabindex='-1']:has(ul)");
  // 맨 위로 옮기고 그리기 시작한 뒤라야 굴린 자리가 남는다
  await expect(list).toHaveAttribute("data-awake", "");

  // 위쪽 줄이 모두 바뀌도록 끝 가까이로 간다
  await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight * 0.9 }));
  await page.waitForTimeout(500);
  /** 화면에 다 들어온 첫 줄의 자리와 스크롤 자리 */
  const look = () =>
    list.evaluate((el) => {
      const view = el.getBoundingClientRect().top;
      const rows = [...el.querySelectorAll<HTMLElement>("[data-row]")];
      const i = rows.findIndex((row) => row.getBoundingClientRect().top >= view);
      return {
        i,
        at: rows[i]!.getBoundingClientRect().top - view,
        top: el.scrollTop,
        height: el.scrollHeight,
      };
    });
  /** 예상 높이가 다 그린 높이와 다른 줄 수 */
  const wrong = () =>
    list.evaluate((el) => {
      const rows = [...el.querySelectorAll<HTMLElement>("[data-row]")];
      const heights = () => rows.map((row) => row.getBoundingClientRect().height);
      const before = heights();
      const all = document.createElement("style");
      all.textContent = "[data-row] { content-visibility: visible !important }";
      document.head.append(all);
      const after = heights();
      all.remove();
      return before.filter((height, i) => Math.abs(height - after[i]!) > 0.1).length;
    });
  const near = (a: { i: number; at: number }, b: { i: number; at: number }) => {
    expect(a.i).toBe(b.i);
    expect(Math.abs(a.at - b.at)).toBeLessThan(1.5);
  };

  // 멎어 있을 때
  const start = await look();
  expect(start.i).toBeGreaterThan(50);
  go[0]!();
  await expect(page.locator("[data-row] h3").first()).not.toHaveText(/불러오는/);
  await expect.poll(async () => (await look()).height).toBeGreaterThan(start.height + 20);
  await expect.poll(wrong).toBe(0);
  const still = await look();
  near(still, start);
  expect(still.top).toBeGreaterThan(start.top + 20);

  // 손가락이 닿아 있을 때. 손을 떼고 멎은 뒤에 스크롤 자리를 고친다
  const touch = (type: string, touching: boolean) =>
    list.evaluate(
      (el, [type, touching]) => {
        const at = new Touch({ identifier: 1, target: el });
        el.dispatchEvent(new TouchEvent(type, { touches: touching ? [at] : [], bubbles: true }));
      },
      [type, touching] as const,
    );
  await touch("touchstart", true);
  go[1]!();
  await expect(page.locator("[data-row] h3").last()).not.toHaveText(/불러오는/);
  await expect.poll(wrong).toBe(0);
  const moving = await look();
  near(moving, start);
  expect(moving.top).toBe(still.top);
  await touch("touchend", false);
  await expect.poll(async () => (await look()).top).toBeGreaterThan(still.top + 20);
  near(await look(), start);
  expect(await list.locator("ul").evaluate((ul) => ul.style.marginTop)).toBe("");
});
