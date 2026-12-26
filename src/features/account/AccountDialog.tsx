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
import { cn } from "@/lib/utils";
import { changeNickname, deleteAccount, getMyInfo } from "./actions";
import { ANONYMOUS } from "./nickname";

const OFFLINE = "연결이 끊겼습니다. 다시 시도해 주세요";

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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent ref={followVisibleArea} finalFocus={finalFocus} className={cn("gap-5 p-5", phoneTop)}>
        <DialogHeader>
          <DialogTitle>내 정보</DialogTitle>
          <DialogDescription>닉네임과 가입일은 나에게만 보입니다</DialogDescription>
        </DialogHeader>
        <MyInfo onRenamed={onRenamed} />
      </DialogContent>
    </Dialog>
  );
}

/** 창을 열 때마다 서버에서 새로 읽는다. */
function MyInfo({ onRenamed }: { onRenamed: (nickname: string) => void }) {
  const [info, setInfo] = useState<{ nickname: string | null; joinedOn: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    getMyInfo()
      .catch(() => null)
      .then((result) => {
        if (!live) return;
        if (result?.ok) setInfo(result);
        else setError(result?.message ?? OFFLINE);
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
            <dt className="text-muted-foreground">가입일</dt>
            <dd className="tabular-nums">{info.joinedOn}</dd>
          </dl>
        </>
      ) : error ? (
        <p role="alert" className="py-8 text-center text-destructive">
          {error}
        </p>
      ) : (
        <p role="status" className="grid h-[121px] place-items-center text-muted-foreground">
          <ProgressIcon className="size-5 animate-spin" />
          <span className="sr-only">불러오는 중</span>
        </p>
      )}
      <DeleteAccount />
    </>
  );
}

function NicknameForm({ initial, onRenamed }: { initial: string; onRenamed: (nickname: string) => void }) {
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
        setResult({ ok: true, message: "닉네임을 바꿨습니다" });
      } else setResult({ ok: false, message: answer?.message ?? OFFLINE });
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor="nickname" className="text-muted-foreground">
        닉네임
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
          placeholder={ANONYMOUS}
          autoComplete="nickname"
          aria-invalid={result?.ok === false}
          aria-describedby="nickname-result"
          className="h-10 min-w-0 flex-1 basis-40 rounded-lg border border-input bg-background px-3 text-base sm:text-sm phone:text-base"
        />
        <Button type="submit" className="h-10 px-3" disabled={saving || value === saved}>
          {saving && <ProgressIcon onLight className="animate-spin" />}
          닉네임 변경하기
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
        탈퇴하기
      </Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>정말 탈퇴할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              모든 연도의 책장과 평점, 메모, 책장 주소, 로그인해서 보낸 문의가 바로 지워지고 되돌릴 수
              없습니다
            </AlertDialogDescription>
          </AlertDialogHeader>
          {message && (
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>그대로 두기</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => start(async () => setMessage((await deleteAccount()).message))}
            >
              {pending ? "지우는 중" : "탈퇴하기"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
