import { io } from "next/cache";
import { T } from "@/i18n/client";
import { isDemoMode, usesDemoBooks } from "@/lib/demo";

/** 예시 데이터로 보고 있음을 모든 화면에서 알린다. 실제 서비스에서는 아무것도 그리지 않는다 */
export async function DemoBadge() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  if (!isDemoMode()) return null;
  return (
    <p className="shrink-0 bg-primary-container px-3 py-1 text-center text-xs font-semibold text-primary-container-foreground">
      <T k={usesDemoBooks() ? "app.demo" : "app.demoRealBooks"} />
    </p>
  );
}
