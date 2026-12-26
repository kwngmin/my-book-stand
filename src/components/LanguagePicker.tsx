"use client";

import { useEffect, useState, useTransition } from "react";
import { useToast } from "@/features/bookshelf/use-toast";
import { chooseLanguage } from "@/i18n/actions";
import { useLocale, useT } from "@/i18n/client";
import { LOCALES, type Locale } from "@/i18n/locales";
import { ChoicePicker } from "./ChoicePicker";
import { LanguageIcon } from "./icons";
import { Toast } from "./Toast";

const OPTIONS = LOCALES.map((locale) => ({ ...locale, lang: locale.value }));

/** 앱바의 언어 고르기. 보던 화면은 그대로 두고 글자만 바꾼다 */
export function LanguagePicker() {
  const t = useT();
  const locale = useLocale();
  /** 골랐지만 아직 화면에 오지 않은 언어 */
  const [picked, setPicked] = useState<Locale | null>(null);
  const [moving, setMoving] = useState(false);
  const [, start] = useTransition();
  const { toast, notify } = useToast();

  // 시트나 메뉴가 다 닫힌 뒤에 바꾼다. 새 글이 다 올 때까지는 지금 화면이 그대로 있다
  const failed = t("error.offline");
  useEffect(() => {
    if (moving || !picked) return;
    start(async () => {
      const done = await chooseLanguage(picked).catch(() => false);
      start(() => {
        setPicked((latest) => (latest === picked ? null : latest));
        if (!done) notify(failed);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 고른 것이 바뀌거나 다 닫힌 때에만 보낸다
  }, [moving, picked]);

  return (
    <>
      <ChoicePicker
        value={picked ?? locale}
        options={OPTIONS}
        onPick={(value) => setPicked(value === locale ? null : value)}
        onMoving={setMoving}
        names={{ button: t("language.choose"), title: t("language.title"), close: t("language.close") }}
        // 보이는 높이는 프로필 버튼과 같은 40px, 누르는 자리는 48px. 이웃한 누르는 자리와 겹치지 않게 띄운다
        className="touch-target mx-1 grid size-[40px] shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground aria-expanded:bg-accent"
      >
        <LanguageIcon />
      </ChoicePicker>
      <Toast text={toast} className="fixed! top-16 z-20" />
    </>
  );
}
