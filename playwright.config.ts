import { defineConfig } from "@playwright/test";

// 예시 데이터로 띄운 운영 빌드에서 돌린다: pnpm demo:build && pnpm test:e2e
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 20_000,
  workers: 4,
  fullyParallel: true,
  use: { baseURL: "http://127.0.0.1:3113", channel: "chrome", locale: "ko-KR", colorScheme: "dark" },
  webServer: {
    command: "pnpm demo:start -p 3113",
    url: "http://127.0.0.1:3113/login",
    reuseExistingServer: false,
  },
});
