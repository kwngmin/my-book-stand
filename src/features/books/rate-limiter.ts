export type Priority = "user" | "background";

/**
 * 요청을 일정한 간격으로 내보낸다. 사람이 기다리는 요청(검색 · 추가)이 뒤에서 채우는 요청보다 먼저 나간다.
 * 서버 인스턴스마다 따로 세므로, 여러 인스턴스가 겹칠 때는 429 재시도가 받쳐 준다.
 */
export function createRateLimiter(intervalMs: number) {
  const queues: Record<Priority, (() => void)[]> = { user: [], background: [] };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let nextAt = 0;

  const pump = () => {
    timer = undefined;
    const release = queues.user.shift() ?? queues.background.shift();
    if (!release) return;
    nextAt = Date.now() + intervalMs;
    release();
    schedule();
  };
  const schedule = () => {
    if (timer || (!queues.user.length && !queues.background.length)) return;
    timer = setTimeout(pump, Math.max(0, nextAt - Date.now()));
  };

  return {
    acquire: (priority: Priority) =>
      new Promise<void>((resolve) => {
        queues[priority].push(resolve);
        schedule();
      }),
    /** 429 를 받았다. 이만큼 쉬었다가 다시 내보낸다 */
    pause(ms: number) {
      nextAt = Math.max(nextAt, Date.now() + ms);
      clearTimeout(timer);
      timer = undefined;
      schedule();
    },
  };
}
