/**
 * 예스24 이미지는 주소 끝으로 크기를 고른다: M(세로 220) · L(400) · XL(최대 1200).
 * API 문서에는 L 만 나온다. 다른 크기는 언제든 없어질 수 있어 L 을 바탕에 두고 그 위에만 쓴다.
 */
export const L_HEIGHT = 400;

export const imageAt = (url: string, size: "M" | "XL") =>
  url.endsWith("/L") ? url.slice(0, -1) + size : null;

/** L 을 눈에 띄게(10% 넘게) 늘려 그리는 크기인지 */
export const needsSharp = (cssHeight: number, dpr: number) => cssHeight * dpr > L_HEIGHT * 1.1;

interface Size {
  naturalWidth: number;
  naturalHeight: number;
}

/** XL 자리에 온 것이 L 과 같은 그림인지. 대체 이미지(420×600)와 모양이 다른 것은 쓰지 않는다 */
export function isSharperCopy(sharp: Size, base: Size) {
  if (sharp.naturalWidth === 420 && sharp.naturalHeight === 600) return false;
  if (sharp.naturalHeight <= L_HEIGHT || base.naturalHeight === 0) return false;
  const widthAtL = ({ naturalWidth, naturalHeight }: Size) => (naturalWidth / naturalHeight) * L_HEIGHT;
  return Math.abs(widthAtL(sharp) - widthAtL(base)) <= 2;
}

/** 이보다 오래 걸리면 L 로 둔다 */
const TIMEOUT_MS = 10_000;
/** 받지 못했거나 쓸 수 없는 XL. 다시 묻지 않는다 */
const unusable = new Set<string>();

/** base(L)의 XL 을 화면 밖에서 받아 해독까지 마친다. 쓸 수 없거나 늦거나 그만두면 null */
export async function loadSharp(base: HTMLImageElement, url: string, signal: AbortSignal) {
  const src = imageAt(url, "XL");
  if (!src || unusable.has(src) || signal.aborted) return null;
  const image = new Image();
  const stop = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
  // 주소를 지우면 받던 것도 멈춘다. 다 받은 뒤에는 화면에 쓰이므로 더 듣지 않는다
  const cancel = () => image.removeAttribute("src");
  stop.addEventListener("abort", cancel);
  image.alt = "";
  image.draggable = false;
  image.referrerPolicy = "no-referrer";
  image.className = base.className;
  image.src = src;
  try {
    await image.decode();
  } catch {
    if (!stop.aborted) unusable.add(src);
    return null;
  } finally {
    stop.removeEventListener("abort", cancel);
  }
  if (stop.aborted) return null;
  if (isSharperCopy(image, base)) return image;
  unusable.add(src);
  return null;
}
