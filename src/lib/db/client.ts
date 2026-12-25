import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseUrl } from "@/lib/env";
import { SUPABASE_CA } from "./supabase-ca";

const createPrismaClient = () => {
  // pg 는 ssl 을 정하지 않으면 암호화 없이 붙는다
  const pool = new Pool({ connectionString: databaseUrl(), ssl: { ca: SUPABASE_CA } });
  // 함수가 멈추기 전에 쓰지 않는 연결을 정리한다
  attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool) });
};

// 개발 환경 HMR 때 연결이 겹쳐 생기지 않게 전역에 하나만 둔다
const globalForPrisma = globalThis as typeof globalThis & { prisma?: ReturnType<typeof createPrismaClient> };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
