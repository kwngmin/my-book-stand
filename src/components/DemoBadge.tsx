import { io } from "next/cache";
import { isDemoMode, usesDemoBooks } from "@/lib/demo";

/** 예시 데이터로 보고 있음을 모든 화면에서 알린다. 실제 서비스에서는 아무것도 그리지 않는다 */
export async function DemoBadge() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  if (!isDemoMode()) return null;
  return (
    <p className="shrink-0 bg-gold px-3 py-1 text-center text-xs font-semibold text-background">
      {usesDemoBooks()
        ? "예시 데이터입니다. 책 이미지 · 기록 · 순위는 지어낸 값입니다"
        : "예시 책장입니다. 책은 예스24의 실제 정보이고 기록은 지어낸 값입니다"}
    </p>
  );
}
