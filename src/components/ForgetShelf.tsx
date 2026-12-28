"use client";

import { useLayoutEffect } from "react";
import { announceViewer, myShelf } from "./my-shelf";
import { endSplash } from "./entry";

/**
 * 로그인하지 않은 사람의 화면에 둔다. 로그아웃하거나 탈퇴하고 왔으면 떠난 책장이 가려진 채 남아 있어
 * 뒤로 가면 다시 보인다. 문서를 새로 받아 통째로 버리고, 다른 탭에도 알린다. 처음 열었을 때는 아무 일도 하지 않는다
 */
export function ForgetShelf() {
  useLayoutEffect(() => {
    announceViewer(null);
    endSplash(); // 로그인 쿠키는 있었지만 쓸 수 없는 것이었다
    if (myShelf()) window.location.reload();
  }, []);
  return null;
}
