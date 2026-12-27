import type { Metadata } from "next";
import { io } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { BackIcon } from "@/components/icons";
import { LanguagePicker } from "@/components/LanguagePicker";
import { Screen } from "@/components/Screen";
import { Button } from "@/components/ui/button";
import { signIn } from "@/features/account/actions";
import { KakaoSymbol } from "@/features/account/KakaoSymbol";
import { SigningIn } from "@/features/account/SigningIn";
import { Lamp } from "@/features/intro/Lamp";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { isDemoMode } from "@/lib/demo";
import symbol from "../icon.svg";
import styles from "./login.module.css";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("login.title") });

/** 선반에 선 책들. 색, 높이, 두께. 가장 큰 책(168)을 자리에 맞추고 나머지는 그 비율로 그린다 */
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

/** 아직 열지 않은 로그인. 회사의 로고와 색은 열 때 공식 버튼으로 바꾸면서 넣는다 */
const SOON = ["login.naver", "login.google", "login.apple"] as const;

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Screen grow>
      <div className={styles.page}>
        {/* 언어 버튼은 앱바가 있는 화면과 같은 자리에 선다 */}
        <div className={styles.bar}>
          {/* 어디에서 왔든 소개 화면으로 간다 */}
          <Link
            href="/"
            prefetch={false}
            className="grid size-[48px] touch-manipulation place-items-center rounded-full hover:bg-accent"
          >
            <BackIcon />
            <span className="sr-only">
              <T k="common.back" />
            </span>
          </Link>
          <LanguagePicker />
        </div>
        <div aria-hidden className={styles.scene}>
          <div className={styles.wall} />
          <div className={styles.beam} />
          <div className={styles.spines}>
            {SPINES.map(([color, height, width]) => (
              <span key={color} style={{ background: color, "--h": height, "--w": width } as CSSProperties} />
            ))}
          </div>
          <div className={styles.shade} />
          <Lamp className={styles.lamp} />
          <div className={styles.plank} />
        </div>
        <main className={styles.panel}>
          {/* 이름이 바로 아래에 있어 그림은 읽지 않는다 */}
          <Image src={symbol} alt="" width={64} height={64} unoptimized priority className={styles.symbol} />
          <h1 className={styles.name}>
            <T k="app.name" />
          </h1>
          <p className="mt-1 text-base text-muted-foreground [&:lang(ko)]:break-keep">
            <T k="app.description" />
          </p>
          <Suspense>
            <Notice searchParams={searchParams} />
          </Suspense>
          <div className="mt-5 grid gap-3">
            <form action={signIn} className="grid">
              <Button
                type="submit"
                className="relative h-auto min-h-[48px] rounded-[12px] border-0 bg-[#fee500] px-[47px] py-2 text-base whitespace-normal text-black/85 hover:bg-[#f2da00]"
              >
                <Suspense fallback={<KakaoLabel />}>
                  <SignInLabel />
                </Suspense>
              </Button>
              <SigningIn />
            </form>
            {/* 폼 밖에 두어 무엇을 눌러도 로그인을 보내지 않는다 */}
            {SOON.map((name) => (
              <button key={name} type="button" disabled className={styles.soon}>
                <span>
                  <T k={name} />
                </span>{" "}
                <span className={styles.badge}>
                  <T k="login.soon" />
                </span>
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-1 text-[0.8125rem] leading-[1.1875rem] text-muted-foreground [&:lang(ko)]:break-keep">
            <p>
              <T k="login.public" />
            </p>
            <p>
              <T k="login.age" />
            </p>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-x-6 text-sm underline underline-offset-4 *:flex *:min-h-12 *:items-center">
            <Link href="/rank" className="text-muted-foreground">
              <T k="login.awards" />
            </Link>
            <Link href="/privacy" className="font-bold">
              <T k="privacy.title" />
            </Link>
          </div>
        </main>
      </div>
    </Screen>
  );
}

function KakaoLabel() {
  return (
    <>
      <KakaoSymbol className="absolute top-1/2 left-[20px] -translate-y-1/2" />
      <T k="login.kakao" />
    </>
  );
}

async function SignInLabel() {
  await io(); // 빌드한 때가 아니라 요청받은 때의 설정을 읽는다
  return isDemoMode() ? <T k="login.demo" /> : <KakaoLabel />;
}

async function Notice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, bye } = await searchParams;
  if (error) {
    return (
      <p role="alert" className="mt-4 text-sm text-destructive">
        <T k="login.failed" />
      </p>
    );
  }
  return bye ? (
    <p role="status" className="mt-4 text-sm">
      <T k="login.bye" />
    </p>
  ) : null;
}
