import "server-only";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { plateFromRgb } from "./color";

const MAX_BYTES = 3_000_000;
const TIMEOUT_MS = 5000;

/** 예스24 이미지 서버의 주소만 받는다. 응답에 다른 주소가 섞여도 서버가 대신 요청하지 않는다. */
export function toYes24ImageUrl(value: string | null | undefined): string | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === "image.yes24.com" ? url.href : null;
}

/**
 * 책등이 없는 상품에는 표지 모양의 대체 이미지가 내려온다(2026-12 확인: 280×400, 상품 번호가 틀리면 154×220).
 * 실제 책등은 34×400, 46×400 처럼 훨씬 좁다. 두께가 키의 절반에 가까운 책은 없으므로 비율로 가른다.
 */
export const isSpineShape = (ratio: number) => ratio > 0.01 && ratio < 0.45;

/** "이미지 없음" 대체 이미지의 SHA-256(280×400). 표지 자리에도 같은 파일이 내려온다 */
const PLACEHOLDER_HASH = "8ce49c510667331380923946071031f929a28b028fe337d095861f6d840d0a6e";

/** 색과 비율만 재고 바이트는 버린다(이미지를 보관하지 않는다). 등록된 이미지가 아니면 null */
async function load(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // 없는 상품은 /momo/Noimg_M.jpg 로 돌려보낸다
  if (response.status >= 300 && response.status < 500) return null;
  if (!response.ok) throw new Error(`이미지 응답 ${response.status}`);
  // 등록된 이미지에는 수정 시각이 붙고, 서버가 채워 주는 대체 이미지에는 없다(2026-12 확인)
  if (!response.headers.has("last-modified")) return null;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return null;
  const buffer = Buffer.from(bytes);
  if (createHash("sha256").update(buffer).digest("hex") === PLACEHOLDER_HASH) return null;
  const image = sharp(buffer);
  const { width, height } = await image.metadata();
  if (!width || !height) return null;
  return { image, ratio: width / height };
}

export async function probeSpine(url: string): Promise<{ ratio: number } | null> {
  const loaded = await load(url);
  return loaded && isSpineShape(loaded.ratio) ? { ratio: loaded.ratio } : null;
}

export async function probeCover(url: string) {
  const loaded = await load(url);
  if (!loaded) return null;
  const { dominant } = await loaded.image
    .resize(48, 72, { fit: "fill" })
    .flatten({ background: "#fff" })
    .stats();
  return { ratio: loaded.ratio, ...plateFromRgb([dominant.r, dominant.g, dominant.b]) };
}
