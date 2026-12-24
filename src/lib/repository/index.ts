import "server-only";
import { isDemoMode } from "@/lib/demo";
import type { Repository } from "./types";

export async function getRepository(): Promise<Repository> {
  if (isDemoMode()) return (await import("@/features/demo/repository")).demoRepository;
  const [{ createPrismaRepository }, { prisma }] = await Promise.all([
    import("./prisma"),
    import("@/lib/db/client"),
  ]);
  return createPrismaRepository(prisma);
}
