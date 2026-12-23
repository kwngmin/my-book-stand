import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseUrl } from "@/lib/env";

const createPrismaClient = () => {
  const pool = new Pool({ connectionString: databaseUrl() });
  // 함수가 멈추기 전에 쓰지 않는 연결을 정리한다
  attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool) });
};

// 개발 환경 HMR 때 연결이 겹쳐 생기지 않게 전역에 하나만 둔다
const globalForPrisma = globalThis as typeof globalThis & { prisma?: ReturnType<typeof createPrismaClient> };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
