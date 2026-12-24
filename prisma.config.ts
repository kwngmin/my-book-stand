import { defineConfig } from "prisma/config";

// 마이그레이션은 세션 연결(5432)로, 앱은 트랜잭션 풀러(6543)로 붙는다.
// 값이 없어도 `prisma generate` 는 돌아야 하므로 env() 로 강제하지 않는다.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DIRECT_URL ?? "" },
});
