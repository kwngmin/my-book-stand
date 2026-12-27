import { inquiryCutoff } from "@/features/inquiry/limits";
import { getRepository } from "@/lib/repository";

/**
 * 로그인하지 않고 보낸 문의 가운데 1년이 지난 것을 지운다. Vercel Cron 이 하루 한 번 부른다(vercel.json).
 * 기한이 지난 것만 지우고 결과를 알려 주지 않으므로 누가 몇 번을 불러도 해가 없다. CRON_SECRET 이 있으면 확인한다
 */
export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (secret && authorization !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  try {
    await (await getRepository()).deleteOldInquiries(inquiryCutoff(new Date()));
  } catch (error) {
    const { name, code } = error as { name?: string; code?: string };
    console.error("오래된 문의를 지우지 못했습니다", name, code);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
