import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { DemoBadge } from "@/components/DemoBadge";
import { AwardIcon, EditIcon, FriendsIcon, HomeIcon } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { currentYear } from "@/features/bookshelf/limits";
import styles from "@/features/intro/intro.module.css";
import { IntroShelf } from "@/features/intro/IntroShelf";
import { TitleText } from "@/features/intro/TitleText";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { absolute: `${t("app.name")} · ${t("intro.title").replaceAll("\u00a0", " ")}` },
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

const FEATURES = [
  { Icon: HomeIcon, title: "intro.years", body: "intro.yearsBody" },
  { Icon: EditIcon, title: "intro.notes", body: "intro.notesBody" },
  { Icon: AwardIcon, title: "nav.awards", body: "intro.awardsBody" },
  { Icon: FriendsIcon, title: "nav.friends", body: "intro.friendsBody" },
] as const;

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
  return (
    <div className="flex min-h-svh flex-col">
      <DemoBadge />
      <AppBar languageOnly />
      <main className="contents">
        <div className={styles.hero}>
          <div className={styles.words}>
            <h1 className="leading-tight font-extrabold tracking-tight text-balance [&:lang(ko)]:break-keep">
              <TitleText k="intro.title" />
            </h1>
            <p className="mt-1.5 text-muted-foreground [&:lang(ko)]:break-keep">
              <T k="intro.lead" />
            </p>
          </div>
          <div className={styles.shelf}>
            <IntroShelf year={currentYear()} />
          </div>
          <div className={styles.start}>
            <Start />
          </div>
        </div>
        <section className="mx-auto w-full max-w-3xl px-6 pt-4 pb-16">
          <h2 className="pb-5 text-muted-foreground">
            <T k="intro.features" />
          </h2>
          <ul className="border-b">
            {FEATURES.map(({ Icon, title, body }) => (
              <li
                key={title}
                className="grid grid-cols-[2.5rem_1fr] gap-y-1.5 border-t py-6 sm:grid-cols-[2.5rem_13rem_1fr]"
              >
                <Icon className="mt-0.5 text-gold" />
                <h3 className="text-xl leading-snug font-extrabold">
                  <TitleText k={title} />
                </h3>
                <p className="col-start-2 leading-relaxed text-muted-foreground sm:col-start-3 [&:lang(ko)]:break-keep">
                  <T k={body} />
                </p>
              </li>
            ))}
          </ul>
          <div className="grid justify-items-center gap-6 pt-10 text-center">
            <p className="text-sm text-balance text-muted-foreground [&:lang(ko)]:break-keep">
              <T k="intro.public" />
            </p>
            <Start />
            <nav className="flex flex-wrap justify-center gap-x-2 text-sm text-muted-foreground">
              <Link href="/rank" className="px-3 py-3 underline underline-offset-4">
                <T k="login.awards" />
              </Link>
              <Link href="/support" className="px-3 py-3 underline underline-offset-4">
                <T k="profile.support" />
              </Link>
            </nav>
          </div>
        </section>
      </main>
    </div>
  );
}
