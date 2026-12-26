"use client";

import { useEffect, useState, useTransition, type FormEvent, type RefObject } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProgressIcon } from "@/components/icons";
import { followVisibleArea, phoneTop } from "@/components/phone-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { changeNickname, deleteAccount, getMyInfo } from "./actions";

/** 내 정보: 닉네임 변경, 가입일, 탈퇴 */
export function AccountDialog({
  open,
  onOpenChange,
  finalFocus,
  onRenamed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
  onRenamed: (nickname: string) => void;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ref={followVisibleArea} finalFocus={finalFocus} className={cn("gap-5 p-5", phoneTop)}>
        <DialogHeader>
          <DialogTitle>{t("profile.info")}</DialogTitle>
          <DialogDescription>{t("account.private")}</DialogDescription>
        </DialogHeader>
        <MyInfo onRenamed={onRenamed} />
      </DialogContent>
    </Dialog>
  );
}

/** 창을 열 때마다 서버에서 새로 읽는다. */
function MyInfo({ onRenamed }: { onRenamed: (nickname: string) => void }) {
  const [info, setInfo] = useState<{ nickname: string | null; joinedOn: string } | null>(null);
  const t = useT();
  /** 서버가 알려 준 까닭. 연결이 끊겨 답이 없으면 빈 글 */
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getMyInfo()
      .catch(() => null)
      .then((result) => {
        if (!live) return;
        if (result?.ok) setInfo(result);
        else setError(result?.message ?? "");
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      {info ? (
        <>
          <NicknameForm initial={info.nickname ?? ""} onRenamed={onRenamed} />
          <dl className="flex justify-between border-t pt-4">
            <dt className="text-muted-foreground">{t("account.joined")}</dt>
            <dd className="tabular-nums">{info.joinedOn}</dd>
          </dl>
        </>
      ) : error !== null ? (
        <p role="alert" className="py-8 text-center text-destructive">
          {error || t("error.offline")}
        </p>
      ) : (
        <p role="status" className="grid h-[121px] place-items-center text-muted-foreground">
          <ProgressIcon className="size-5 animate-spin" />
          <span className="sr-only">{t("common.loading")}</span>
        </p>
      )}
      <DeleteAccount />
    </>
  );
}

function NicknameForm({ initial, onRenamed }: { initial: string; onRenamed: (nickname: string) => void }) {
  const t = useT();
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, start] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setResult(null);
    start(async () => {
      const answer = await changeNickname(value).catch(() => null);
      if (answer?.ok) {
        setSaved(answer.nickname);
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
      <div className="flex flex-wrap gap-2">
        {/* 휴대폰에서 16px 보다 작으면 초점을 받을 때 화면이 확대된다. 가로로 들어도 그렇다 */}
        <input
          id="nickname"
          name="nickname"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setResult(null);
          }}
          placeholder={t("profile.anonymous")}
          autoComplete="nickname"
          aria-invalid={result?.ok === false}
          aria-describedby="nickname-result"
          className="h-10 min-w-0 flex-1 basis-40 rounded-lg border border-input bg-background px-3 text-base sm:text-sm phone:text-base"
        />
        <Button type="submit" className="h-10 px-3" disabled={saving || value === saved}>
          {saving && <ProgressIcon onLight className="animate-spin" />}
          {t("account.rename")}
        </Button>
      </div>
      <p
        id="nickname-result"
        role="status"
        className={result?.ok === false ? "min-h-5 text-destructive" : "min-h-5 text-gold"}
      >
        {result?.message}
      </p>
    </form>
  );
}

function DeleteAccount() {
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
              disabled={pending}
              onClick={() => start(async () => setMessage((await deleteAccount()).message))}
            >
              {t(pending ? "account.leaving" : "account.leave")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
