/** 지금 보는 화면의 공개 주소를 건넨다. 따로 링크를 만들지 않는다. keep 은 주소에 남길 값의 이름, 나머지는 뺀다 */
export async function sharePage(notify: (message: string) => void, keep?: string) {
  const { origin, pathname, searchParams } = new URL(window.location.href);
  const kept = keep && searchParams.get(keep);
  const url = origin + pathname + (kept ? `?${new URLSearchParams({ [keep]: kept })}` : "");
  try {
    if (navigator.share) await navigator.share({ title: "마이북스탠드", url });
    else {
      await navigator.clipboard.writeText(url);
      notify("주소를 복사했습니다");
    }
  } catch (error) {
    // 공유 창을 그냥 닫은 것은 실패가 아니다
    if (!(error instanceof DOMException && error.name === "AbortError")) notify("공유하지 못했습니다");
  }
}
