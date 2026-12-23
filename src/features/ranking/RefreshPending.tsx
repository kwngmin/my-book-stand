"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const RETRY_MS = 3000;
const RETRIES = 12;

/** 예스24에서 아직 받지 못한 책이 있을 때만 둔다. 다 받을 때까지 몇 번 더 물어본다 */
export function RefreshPending() {
  const router = useRouter();
  useEffect(() => {
    let left = RETRIES;
    const timer = setInterval(() => {
      if (--left <= 0) clearInterval(timer);
      router.refresh();
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
