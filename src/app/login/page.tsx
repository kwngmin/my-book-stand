import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/ui/button";
import { signIn } from "@/features/account/actions";
import { isDemoMode } from "@/lib/demo";

export const metadata: Metadata = { title: "로그인" };

const SPINES = [
  ["#c8553d", 150, 26],
  ["#e9c46a", 128, 16],
  ["#38506b", 168, 34],
  ["#f1ece4", 140, 20],
  ["#3f6b57", 158, 28],
  ["#8c4a5a", 132, 14],
  ["#b0803a", 162, 38],
  ["#5b4e77", 146, 18],
] as const;

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Screen>
      <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-10 text-center">
        <div aria-hidden className="flex items-end border-b-4 border-[#4a4038] px-4">
          {SPINES.map(([color, height, width]) => (
            <span key={color} style={{ background: color, height, width }} />
          ))}
        </div>
        <div className="grid gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight">마이북스탠드</h1>
          <p className="text-muted-foreground">읽은 책을 연도별로 꽂아 두는 나만의 책장</p>
        </div>
        <form action={signIn} className="grid w-full max-w-xs gap-3">
          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>
          <Button type="submit" className="h-12 bg-[#fee500] text-base text-[#191600] hover:bg-[#f2da00]">
            <Suspense fallback="카카오로 시작하기">
              <SignInLabel />
            </Suspense>
          </Button>
          <p className="text-[13px] break-keep text-muted-foreground">
            가입하면 내 책장은 누구나 볼 수 있게 공개됩니다
          </p>
        </form>
        <Link href="/rank" className="text-sm text-muted-foreground underline underline-offset-4">
          북 오브 더 이어 보기
        </Link>
      </main>
    </Screen>
  );
}

async function SignInLabel() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  return isDemoMode() ? "예시 계정으로 시작하기" : "카카오로 시작하기";
}

async function Notice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, bye } = await searchParams;
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        로그인하지 못했습니다. 다시 시도해 주세요
      </p>
    );
  }
  return bye ? <p role="status">탈퇴했습니다. 기록을 모두 지웠습니다</p> : null;
}
