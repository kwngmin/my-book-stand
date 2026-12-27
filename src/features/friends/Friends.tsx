"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { DeleteIcon, EditIcon, ProgressIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { addFriend } from "./actions";
import { FriendMemoDialog } from "./FriendMemoDialog";
import { FriendName } from "./FriendName";
import { RemoveFriendDialog } from "./RemoveFriendDialog";

/** 목록의 한 줄 */
export interface FriendRow {
  publicId: string;
  /** 닉네임이 없으면 null */
  nickname: string | null;
  memo: string | null;
}

/** 내가 저장한 친구. 목록은 늘 서버가 준 것을 그린다 */
export function Friends({ friends }: { friends: FriendRow[] }) {
  const t = useT();
  const [editing, setEditing] = useState<FriendRow | null>(null);
  const [removing, setRemoving] = useState<FriendRow | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <AddFriend />
      <div ref={listRef} tabIndex={-1} className="outline-none">
        {friends.length === 0 ? (
          <div className="grid gap-1.5 py-16 text-center text-balance [&:lang(ko)]:break-keep">
            <p className="font-medium">{t("friends.empty")}</p>
            <p className="text-sm text-muted-foreground">{t("friends.emptyHelp")}</p>
          </div>
        ) : (
          <ul aria-label={t("nav.friends")}>
            {friends.map((friend) => {
              const name = friend.memo ?? friend.nickname ?? t("profile.anonymous");
              return (
                <li key={friend.publicId} className="flex items-center border-b">
                  <Link
                    href={`/s/${friend.publicId}`}
                    data-friend-row
                    className="flex min-h-16 min-w-0 flex-1 items-center rounded-md py-2 pr-2 text-[15px] -outline-offset-2 hover:bg-accent/50"
                  >
                    <FriendName nickname={friend.nickname} memo={friend.memo} />
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("friends.editMemo", { name })}
                    title={t("friends.memoLabel")}
                    className="text-muted-foreground"
                    onClick={() => setEditing(friend)}
                  >
                    <EditIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("friends.remove", { name })}
                    title={t("friends.removeConfirm")}
                    className="-mr-3 text-muted-foreground"
                    onClick={() => setRemoving(friend)}
                  >
                    <DeleteIcon />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <FriendMemoDialog friend={editing} onClose={() => setEditing(null)} />
      <RemoveFriendDialog friend={removing} onClose={() => setRemoving(null)} listRef={listRef} />
    </>
  );
}

function AddFriend() {
  const t = useT();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [adding, start] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (adding || !code.trim()) return;
    setResult(null);
    start(async () => {
      const answer = await addFriend(code).catch(() => null);
      start(() => {
        if (answer?.ok) {
          setCode("");
          setResult({ ok: true, message: t("friends.added") });
        } else setResult({ ok: false, message: answer?.message ?? t("error.offline") });
      });
    });
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-2 pt-2 pb-3">
      <label htmlFor="friend-code" className="text-sm text-muted-foreground">
        {t("friends.code")}
      </label>
      <div className="flex gap-2">
        <input
          id="friend-code"
          name="friend-code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setResult(null);
          }}
          readOnly={adding}
          placeholder="abcde-23456"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={result?.ok === false}
          aria-describedby="friend-code-result"
          className="h-12 min-w-0 flex-1 rounded-lg bg-field px-3 text-base outline-hidden placeholder:text-muted-foreground/60 focus:bg-field-focus"
        />
        <Button type="submit" className="h-12 px-5" disabled={adding || !code.trim()}>
          {adding && <ProgressIcon onLight className="animate-spin" />}
          {t("friends.add")}
        </Button>
      </div>
      <p
        id="friend-code-result"
        role="status"
        className={cn("min-h-5 text-sm", result?.ok === false ? "text-destructive" : "text-gold")}
      >
        {result?.message}
      </p>
    </form>
  );
}
