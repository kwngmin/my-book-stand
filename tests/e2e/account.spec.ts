import { expect, test } from "@playwright/test";

// 예시 계정을 지우므로 다른 시험과 섞이지 않게 따로 띄운 서버가 필요하다. 로그아웃만 여기서 본다.
test("가입 화면에 공개 안내가 있고, 로그아웃하면 고칠 수 없다", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("누구나 볼 수 있게 공개됩니다")).toBeVisible();
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const shelf = page.url();
  await page.getByRole("button", { name: "계정" }).click();
  await page.getByRole("menuitem", { name: "로그아웃" }).click();
  await page.waitForURL(/\/login/);
  await page.goto(shelf);
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "책 꽂기" })).toHaveCount(0);
});
