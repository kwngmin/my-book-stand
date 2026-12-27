import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/ui/button";
import { signIn } from "@/features/account/actions";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { isDemoMode } from "@/lib/demo";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("login.title") });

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
      {/* 앱바가 없어도 앱바의 오른쪽 끝 버튼과 같은 자리에 선다. 높이가 없어 가운데 내용을 밀지 않는다 */}
      <div className="relative z-[4] h-0 shrink-0">
        <div className="absolute top-[env(safe-area-inset-top)] right-[calc(4px+env(safe-area-inset-right))] flex h-(--app-bar) items-center">
          <LanguagePicker />
        </div>
      </div>
      <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-10 text-center">
        <div aria-hidden className="flex items-end border-b-4 border-[#4a4038] px-4">
          {SPINES.map(([color, height, width]) => (
            <span key={color} style={{ background: color, height, width }} />
          ))}
        </div>
        <div className="grid gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight">
            <T k="app.name" />
          </h1>
          <p className="text-muted-foreground">
            <T k="app.description" />
          </p>
        </div>
        <form action={signIn} className="grid w-full max-w-xs gap-3">
          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>
          <Button type="submit" className="h-12 bg-[#fee500] text-base text-[#191600] hover:bg-[#f2da00]">
            <Suspense fallback={<T k="login.kakao" />}>
              <SignInLabel />
            </Suspense>
          </Button>
          <div className="grid gap-1 text-[13px] text-muted-foreground [&:lang(ko)]:break-keep">
            <p>
              <T k="login.public" />
            </p>
            <p>
              <T k="login.age" />
            </p>
          </div>
        </form>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm underline underline-offset-4">
          <Link href="/rank" className="text-muted-foreground">
            <T k="login.awards" />
          </Link>
          <Link href="/privacy" className="font-bold">
            <T k="privacy.title" />
          </Link>
        </div>
      </main>
    </Screen>
  );
}

async function SignInLabel() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  return <T k={isDemoMode() ? "login.demo" : "login.kakao"} />;
}

async function Notice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, bye } = await searchParams;
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        <T k="login.failed" />
      </p>
    );
  }
  return bye ? (
    <p role="status">
      <T k="login.bye" />
    </p>
  ) : null;
}
