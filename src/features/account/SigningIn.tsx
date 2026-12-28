"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { LeavingIndicator } from "@/components/Loading";
import { noteSigningIn } from "@/components/entry";

/** 로그인 폼 안에 둔다. 카카오로 넘어가기를 기다리는 동안 화면 가운데에 표시가 뜬다. 버튼은 카카오 규격 그대로 둔다 */
export function SigningIn() {
  const { pending } = useFormStatus();
  /** 카카오에서 뒤로 돌아왔다. 브라우저가 떠나던 화면을 그대로 되살리면(bfcache) 기다리던 것도 되살아난다 */
  const [returned, setReturned] = useState(false);
  useEffect(() => {
    const back = (event: PageTransitionEvent) => event.persisted && setReturned(true);
    const again = () => {
      noteSigningIn();
      setReturned(false);
    };
    window.addEventListener("pageshow", back);
    window.addEventListener("submit", again, true);
    return () => {
      window.removeEventListener("pageshow", back);
      window.removeEventListener("submit", again, true);
    };
  }, []);
  return pending && !returned ? <LeavingIndicator /> : null;
}
