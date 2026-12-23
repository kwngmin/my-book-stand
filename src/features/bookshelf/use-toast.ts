"use client";

import { useEffect, useState } from "react";

/** 잠깐 떴다 사라지는 한 줄 알림 */
export function useToast() {
  const [toast, setToast] = useState({ text: "", at: 0 });
  useEffect(() => {
    if (!toast.text) return;
    const timer = setTimeout(() => setToast({ text: "", at: 0 }), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return { toast: toast.text, notify: (text: string) => setToast({ text, at: Date.now() }) };
}
