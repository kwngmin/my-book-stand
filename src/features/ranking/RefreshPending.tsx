"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GaveUp } from "@/components/Loading";

const RETRY_MS = 3000;
const RETRIES = 12;

/** 예스24에서 아직 받지 못한 책이 있으면 다 받을 때까지 몇 번 더 물어본다 */
export function RefreshPending({ pending, children }: { pending: boolean; children: ReactNode }) {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!pending) return;
    let left = RETRIES;
    const timer = setInterval(() => {
      if (left-- > 0) return router.refresh();
      clearInterval(timer);
      setGaveUp(true);
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [router, pending]);
  return <GaveUp value={gaveUp}>{children}</GaveUp>;
}
