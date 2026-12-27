import { z } from "zod";
import { loadExportRecords, loadExportTitles } from "@/features/export/export-data";
import { MAX_TITLES } from "@/features/export/types";
import { ownShelfJson } from "@/lib/auth/own-shelf";

interface Context {
  params: Promise<{ shelfId: string }>;
}

const askedSchema = z.object({
  isbns: z
    .array(z.string().regex(/^\d{13}$/))
    .min(1)
    .max(MAX_TITLES),
});

/** 내려받을 기록. 본인에게만 준다. 파일은 브라우저가 만들고 서버에는 남기지 않는다 */
export async function GET(_request: Request, { params }: Context) {
  const { shelfId } = await params;
  return ownShelfJson(shelfId, (owner) => loadExportRecords(owner.id));
}

/** 그 기록에 있는 책의 이름. 몇 초씩 나눠 답하므로 책이 많아도 함수의 시간 제한에 걸리지 않는다 */
export async function POST(request: Request, { params }: Context) {
  const { shelfId } = await params;
  return ownShelfJson(shelfId, async (owner) => {
    const asked = askedSchema.safeParse(await request.json().catch(() => null));
    return asked.success ? loadExportTitles(owner.id, asked.data.isbns, request.signal) : null;
  });
}
