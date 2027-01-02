import { expect, test, type Page } from "@playwright/test";
import { currentYear } from "./years";

/** 어워드에 보이는 그림. 책등과 표지 모두 다 받았고 투명하지 않은지 */
const shown = (page: Page) =>
  page.locator("[data-stand]").evaluateAll((stands) =>
    stands.map((stand) => {
      const seen = (img: HTMLImageElement) => img.naturalWidth > 0 && getComputedStyle(img).opacity === "1";
      const spine = stand.querySelector<HTMLImageElement>("[data-spine] img");
      const cover = stand.querySelector<HTMLImageElement>("[data-front] img");
      return { spine: spine && seen(spine), cover: cover && seen(cover) };
    }),
  );
/** 예시의 작년 1위에는 책등 그림이 없다 */
const ALL_SHOWN = [
  { spine: null, cover: true },
  { spine: true, cover: true },
  { spine: true, cover: true },
];

/** 그림이 모두 오거나 실패한 뒤에야 스크립트를 보낸다. load 와 error 는 hydration 전에 끝난다 */
async function hydrateLate(page: Page) {
  let settled: Promise<unknown> | undefined;
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    settled ??= page.waitForFunction(() => {
      const images = [...document.querySelectorAll<HTMLImageElement>("[data-stand] img")];
      return images.length > 0 && images.every((img) => img.complete);
    });
    await settled;
    await route.continue();
  });
}

test("어워드를 새로 고쳐 그림이 캐시에서 바로 와도 책등과 표지가 보인다", async ({ page }) => {
  await page.goto(`/awards?year=${currentYear - 1}`);
  await expect.poll(() => shown(page)).toEqual(ALL_SHOWN);
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect.poll(() => shown(page)).toEqual(ALL_SHOWN);
  }
});

test("그림이 hydration 보다 먼저 와도 책등과 표지가 보인다", async ({ page }) => {
  await hydrateLate(page);
  await page.goto(`/awards?year=${currentYear - 1}`, { waitUntil: "commit" });
  await expect.poll(() => shown(page)).toEqual(ALL_SHOWN);
});

for (const late of [false, true])
  test(`그림을 받지 못하면 글자로 그린 책등과 표지가 나온다${late ? "(hydration 보다 먼저 실패)" : ""}`, async ({
    page,
  }) => {
    await page.route("**/demo-image/**", (route) => route.fulfill({ status: 404 }));
    if (late) await hydrateLate(page);
    await page.goto(`/awards?year=${currentYear - 1}`, { waitUntil: "commit" });
    const second = page.locator("[data-stand]").nth(1);
    await expect(second.locator("[data-spine]")).toHaveText("데미안");
    await expect(second.locator("[data-front]")).toHaveText("데미안");
    await expect(second.locator("[data-spine] img")).toHaveCount(0);
  });
