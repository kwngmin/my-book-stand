"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main
      data-dead-end
      className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-bold">화면을 불러오지 못했습니다</h1>
      <Button variant="outline" onClick={reset}>
        다시 시도
      </Button>
    </main>
  );
}
