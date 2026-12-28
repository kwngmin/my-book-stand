"use client";

import { useState, useTransition, type FormEvent, type RefObject } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { followVisibleArea, phoneStill, phoneTop } from "@/components/phone-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLocale, useT } from "@/i18n/client";
import { NICKNAME_EXAMPLES } from "@/i18n/messages/nickname-examples";
import { cn } from "@/lib/utils";
import { changeNickname, deleteAccount } from "./actions";
import { KakaoSymbol } from "./KakaoSymbol";
import type { MenuViewer } from "./ProfileMenu";

/** 내 정보: 닉네임 변경, 로그인, 가입일. 탈퇴는 선 아래에 따로 둔다 */
export function AccountDialog({
  viewer,
  open,
  onOpenChange,
  finalFocus,
  onRenamed,
}: {
  viewer: MenuViewer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
  onRenamed: (nickname: string) => void;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={followVisibleArea}
        finalFocus={finalFocus}
        overlayClassName={phoneStill.overlay}
        className={cn("gap-5 p-5", phoneTop, phoneStill.scroller)}
      >
        <DialogHeader>
          <DialogTitle>{t("profile.info")}</DialogTitle>
          <DialogDescription className="[&:lang(ko)]:break-keep">{t("account.private")}</DialogDescription>
        </DialogHeader>
        <MyInfo viewer={viewer} onRenamed={onRenamed} />
      </DialogContent>
    </Dialog>
  );
}

/** 앱바와 함께 이미 받은 값이라 기다리지 않는다 */
function MyInfo({ viewer, onRenamed }: { viewer: MenuViewer; onRenamed: (nickname: string) => void }) {
  const t = useT();
  const joinedOn = new Intl.DateTimeFormat(useLocale(), { timeZone: "Asia/Seoul", dateStyle: "long" }).format(
    viewer.joinedAt,
  );
  return (
    <>
      <div className="grid gap-4">
        <NicknameForm shelfId={viewer.publicId} saved={viewer.nickname ?? ""} onRenamed={onRenamed} />
        {/* 이름표 칸은 가장 긴 이름표만큼이라, 값은 모두 같은 세로선에서 시작한다 */}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3">
          {viewer.provider && (
            <div className="contents">
              <dt className="text-muted-foreground">{t("account.provider")}</dt>
              <dd className="flex items-center gap-1.5">
                {viewer.provider === "kakao" && <KakaoMark />}
                {t(`account.provider.${viewer.provider}`)}
              </dd>
            </div>
          )}
          <div className="contents">
            <dt className="text-muted-foreground">{t("account.joined")}</dt>
            <dd className="tabular-nums">{joinedOn}</dd>
          </div>
        </dl>
      </div>
      <div className="border-t pt-3">
        <DeleteAccount shelfId={viewer.publicId} />
      </div>
    </>
  );
}

/** 로그인 버튼과 같은 노랑 바탕에 검은 말풍선. 높이가 글자 한 줄과 같아 줄의 높이가 바뀌지 않는다 */
const KakaoMark = () => (
  <span aria-hidden className="grid size-[1lh] shrink-0 place-items-center rounded-[6px] bg-[#FEE500]">
    <KakaoSymbol className="h-[0.65lh]!" />
  </span>
);

function NicknameForm({
  shelfId,
  saved,
  onRenamed,
}: {
  shelfId: string;
  /** 지금 닉네임. 정하지 않았으면 빈 글 */
  saved: string;
  onRenamed: (nickname: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  // 창은 눌러야 만들어지므로 서버에서 그리지 않는다. 열 때마다 새로 고르고 열려 있는 동안은 그대로다
  const [pick] = useState(Math.random);
  const examples = NICKNAME_EXAMPLES[locale];
  const [value, setValue] = useState(saved);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  /** 마지막 결과. 자리가 접히는 동안에도 글이 남아 있어야 높이가 한 번에 줄지 않는다 */
  const [last, setLast] = useState(result);
  if (result && result !== last) setLast(result);
  const [saving, start] = useTransition();

  // 앞의 결과는 새 답이 올 때까지 둔다. 지웠다가 같은 글이 다시 나오면 창이 접혔다 펴진다
  const submit = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      const answer = await changeNickname(shelfId, value).catch(() => null);
      if (answer?.ok) {
        setValue(answer.nickname);
        onRenamed(answer.nickname);
        setResult({ ok: true, message: t("account.renamed") });
      } else setResult({ ok: false, message: answer?.message ?? t("error.offline") });
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor="nickname" className="text-muted-foreground">
        {t("account.nickname")}
      </label>
      <div>
        <div className="flex flex-wrap gap-2">
          {/* 휴대폰에서 16px 보다 작으면 초점을 받을 때 화면이 확대된다. 가로로 들어도 그렇다 */}
          <div className="min-w-0 flex-1 basis-40">
            <input
              id="nickname"
              name="nickname"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setResult(null);
              }}
              placeholder={examples[Math.floor(pick * examples.length)]}
              autoComplete="nickname"
              aria-invalid={result?.ok === false}
              aria-describedby={result ? "nickname-result" : undefined}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-base placeholder:text-muted-foreground sm:text-sm phone:text-base"
            />
          </div>
          {/* 낭독기에는 무엇을 바꾸는지까지 읽힌다 */}
          <Button
            type="submit"
            aria-label={t("account.rename")}
            className="h-10 px-3"
            busy={saving}
            disabled={value === saved}
          >
            {t("account.change")}
          </Button>
        </div>
        {/* 결과가 있을 때만 자리가 열린다. 글이 두 줄이어도 그만큼 열린다 */}
        <div
          role="status"
          className={cn(
            "grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none",
            result ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <p
              id="nickname-result"
              className={cn(
                "pt-2 transition-[opacity,visibility] duration-200 max-[371px]:text-xs max-[371px]:leading-5 motion-reduce:transition-none",
                last?.ok === false ? "text-destructive" : "text-tertiary",
                !result && "invisible opacity-0",
              )}
            >
              {last?.message}
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}

function DeleteAccount({ shelfId }: { shelfId: string }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <Button
        variant="ghost"
        className="-mb-1 -ml-2.5 w-fit text-destructive hover:text-destructive"
        onClick={() => setAsking(true)}
      >
        {t("account.leave")}
      </Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("account.leaveTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("account.leaveBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          {message && (
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("common.keep")}</AlertDialogCancel>
            <Button
              variant="destructive"
              size="dialog"
              busy={pending}
              onClick={() => start(async () => setMessage((await deleteAccount(shelfId)).message))}
            >
              {t("account.leave")}
            </Button>
            <span role="status" className="sr-only">
              {pending ? t("account.leaving") : ""}
            </span>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
