"use client";

import { Ellipsis } from "lucide-react";
import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteAccount, signOut } from "./actions";

export function AccountMenu() {
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-lg" aria-label="계정" title="계정" className="rounded-full" />
          }
        >
          <Ellipsis className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-36">
          <DropdownMenuItem className="h-9" onClick={() => start(() => signOut())}>
            로그아웃
          </DropdownMenuItem>
          <DropdownMenuItem className="h-9" variant="destructive" onClick={() => setLeaving(true)}>
            탈퇴하기
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>정말 탈퇴할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              모든 연도의 책장과 평점, 책장 주소가 바로 지워지고 되돌릴 수 없습니다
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
