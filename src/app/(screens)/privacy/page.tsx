import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { PreviousIcon } from "@/components/icons";
import { TitledScreen } from "@/components/TitledScreen";
import { KoreanOnly } from "@/features/privacy/KoreanOnly";
import { PrivacyPolicy } from "@/features/privacy/PrivacyPolicy";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { SupportBar } from "../support/SupportBar";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("privacy.title"),
});

/** 개인정보처리방침. 로그인하지 않아도 본다. 생김새는 고객센터의 글과 같다 */
export default function PrivacyPage() {
  return (
    <>
      <Suspense fallback={<AppBar />}>
        <SupportBar />
      </Suspense>
      <TitledScreen
        title={
          <Link
            href="/support"
            className="-ml-[12px] inline-flex h-12 items-center gap-1 rounded-md pr-3 pl-1 -outline-offset-2"
          >
            <PreviousIcon />
            <T k="profile.support" />
          </Link>
        }
        plainTitle
      >
        <article className="pt-2">
          <h1 className="border-b pb-4 text-xl leading-snug font-bold">
            <T k="privacy.title" />
          </h1>
          <KoreanOnly />
          <PrivacyPolicy />
        </article>
      </TitledScreen>
    </>
  );
}
