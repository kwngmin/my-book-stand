import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": path("./src"), "server-only": path("./tests/stubs/server-only.ts") } },
  test: {
    // 실제 예스24 API 를 부르는 시험은 `pnpm test:yes24` 로만 돌린다
    include: process.env.YES24_LIVE ? ["tests/live/**/*.test.ts"] : ["tests/unit/**/*.test.ts"],
    testTimeout: 60_000,
  },
});
