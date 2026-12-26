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

let warmed = false;
/**
 * 한자 이름은 기기의 중국어 · 일본어 글꼴을 처음 불러온다. 메뉴가 열리는 순간에 부르면 프레임이 밀리므로
 * 보이지 않는 곳에서 한 번 재어 미리 불러 둔다
 */
function warmFonts() {
  if (warmed) return;
  warmed = true;
  const box = document.createElement("div");
  box.ariaHidden = "true";
  box.className = "pointer-events-none invisible fixed top-0 left-0 text-base";
  for (const { value, label } of LOCALES) {
    const name = document.createElement("span");
    name.lang = value;
    name.textContent = label;
    box.append(name);
  }
  document.body.append(box);
  box.getBoundingClientRect();
  box.remove();
}

/** 앱바와 로그인 화면의 언어 고르기. 보던 화면은 그대로 두고 글자만 바꾼다 */
export function LanguagePicker() {
  const t = useT();
  const locale = useLocale();
  /** 골랐지만 아직 화면에 오지 않은 언어 */
  const [picked, setPicked] = useState<Locale | null>(null);
  const [moving, setMoving] = useState(false);
  const [, start] = useTransition();
  const { toast, notify } = useToast();

  // 첫 화면이 자리를 잡은 뒤 한가할 때 한다. Safari 에는 requestIdleCallback 이 없다
  useEffect(() => {
    let idle = 0;
    const timer = setTimeout(() => {
      if ("requestIdleCallback" in window) idle = requestIdleCallback(warmFonts);
      else warmFonts();
    }, 500);
    return () => {
      clearTimeout(timer);
      if (idle) cancelIdleCallback(idle);
    };
  }, []);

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
