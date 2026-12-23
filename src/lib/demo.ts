import "server-only";

/**
 * 예시 데이터 모드.
 * - 개발 서버: MBS_DEMO=1 이면 켜진다(`pnpm demo`).
 * - 운영 빌드: 프레임 측정용으로만, MBS_DEMO_PROD_CHECK=1 을 함께 줘야 켜진다. MBS_DEMO 만 있으면 오류로 멈춘다.
 * - Vercel: 어떤 경우에도 켜지지 않고 오류로 멈춘다.
 */
export function resolveDemoMode(env: {
  MBS_DEMO?: string;
  MBS_DEMO_PROD_CHECK?: string;
  NODE_ENV?: string;
  VERCEL?: string;
}): boolean {
  if (env.MBS_DEMO !== "1") return false;
  if (env.VERCEL) throw new Error("배포 환경에서는 예시 데이터 모드(MBS_DEMO)를 켤 수 없습니다");
  if (env.NODE_ENV === "production" && env.MBS_DEMO_PROD_CHECK !== "1") {
    throw new Error("운영 빌드에서 MBS_DEMO 가 켜져 있습니다. 환경 변수를 지우세요");
  }
  return true;
}

export const isDemoMode = () =>
  resolveDemoMode({
    MBS_DEMO: process.env.MBS_DEMO,
    MBS_DEMO_PROD_CHECK: process.env.MBS_DEMO_PROD_CHECK,
    NODE_ENV: process.env.NODE_ENV,
    VERCEL: process.env.VERCEL,
  });

/**
 * 예시 책장에 예스24의 실제 책을 꽂아 볼 때 쓰는 ISBN 목록 파일(git 에서 제외). 로그인과 저장은 여전히 예시다.
 * 이미지가 실제로 오갈 때의 움직임을 재는 데 쓴다.
 */
export const demoIsbnFile = () => (isDemoMode() ? process.env.MBS_DEMO_ISBNS || null : null);

/** 책 정보까지 지어낸 예시인지 */
export const usesDemoBooks = () => isDemoMode() && demoIsbnFile() === null;
