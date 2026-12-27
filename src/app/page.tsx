import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { DemoBadge } from "@/components/DemoBadge";
import { buttonVariants } from "@/components/ui/button";
import { currentYear } from "@/features/bookshelf/limits";
import { AwardShelf } from "@/features/intro/AwardShelf";
import { Ending } from "@/features/intro/Ending";
import { FriendShelves } from "@/features/intro/FriendShelves";
import styles from "@/features/intro/hero.module.css";
import { IntroShelf } from "@/features/intro/IntroShelf";
import { MemoScene } from "@/features/intro/MemoScene";
import { TitleText } from "@/features/intro/TitleText";
import { YearShelves } from "@/features/intro/YearShelves";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { cn } from "@/lib/utils";

/** 줄바꿈을 정하려고 넣은 글자를 뺀다. 탭과 검색 결과에는 필요 없다 */
const plain = (text: string) => text.replaceAll("\u00a0", " ").replaceAll("\u200b", "");

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { absolute: `${t("app.name")} · ${plain(t("intro.title"))}` },
    description: t("intro.description"),
  };
}

/** 로그인했으면 내 책장으로 보내고, 아니면 소개 화면을 보인다. 누구인지 알기 전에는 아무것도 그리지 않는다 */
export default function Home() {
  return (
    <Suspense>
      <HomeOrShelf />
    </Suspense>
  );
}

function Start() {
  return (
    <Link href="/login" className={cn(buttonVariants(), "h-12 px-6 text-base")}>
      <T k="intro.start" />
    </Link>
  );
}

async function HomeOrShelf() {
  await io();
  const viewer = await getViewer();
  if (viewer) redirect(`/s/${viewer.publicId}`);
  const year = currentYear();
  return (
    <div className={cn(styles.page, "flex min-h-svh flex-col")}>
      <DemoBadge />
      <AppBar languageOnly />
      <main className="contents">
        <div className={styles.hero}>
          <h1 className={styles.words}>
            <TitleText k="intro.title" />
          </h1>
          <div className={styles.shelf}>
            <IntroShelf year={year} />
          </div>
          <div className={styles.counter}>
            <div className={styles.start}>
              <Start />
              <p className="[&:lang(ko)]:break-keep">
                <T k="intro.lead" />
              </p>
            </div>
          </div>
        </div>
        <div className={styles.below}>
          <YearShelves year={year} />
          <MemoScene />
          <AwardShelf year={year} />
          <FriendShelves />
          <Ending>
            <Start />
          </Ending>
        </div>
        <footer className={styles.foot}>
          <p>
            <T k="intro.public" />
          </p>
          <p>
            <T k="intro.madeUp" />
          </p>
          <nav>
            <Link href="/rank">
              <T k="login.awards" />
            </Link>
            <Link href="/support">
              <T k="profile.support" />
            </Link>
            <Link href="/privacy" className={styles.policy}>
              <T k="privacy.title" />
            </Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
