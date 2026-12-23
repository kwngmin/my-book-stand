import { notFound } from "next/navigation";
import sharp from "sharp";
import { demoBook, demoBookIndex } from "@/features/demo/books";
import { isDemoMode } from "@/lib/demo";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** 예시 표지 · 책등을 예스24와 같은 크기(세로 400px JPEG)로 그린다. 예시 데이터 모드가 아니면 404 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; isbn: string }> },
) {
  const { kind, isbn } = await params;
  const book = isDemoMode() ? demoBook(isbn) : null;
  if (!book || (kind !== "cover" && kind !== "spine")) notFound();

  const index = demoBookIndex(isbn);
  // 깨진 이미지와 늦게 오는 이미지를 일부러 섞는다
  if (index % 17 === 9) return new Response(null, { status: 404 });
  if (index % 11 === 5) await new Promise((resolve) => setTimeout(resolve, 1500));

  const h = 400;
  const w = Math.round((h * (kind === "cover" ? book.widthMm : book.thicknessMm)) / book.heightMm);
  const { color, ink } = book.plate;
  const seed = index * 47;
  const art =
    kind === "cover"
      ? `<circle cx="${(seed % w) * 0.8 + 20}" cy="${220 + (seed % 90)}" r="${70 + (seed % 60)}" fill="${ink}" opacity=".16"/>
         <rect x="0" y="${290 + (seed % 60)}" width="${w}" height="120" fill="#000" opacity=".16"/>
         <text x="22" y="62" font-size="${Math.min(30, (w - 44) / Math.max(4, book.title.length * 0.92))}" font-weight="700" fill="${ink}">${escape(book.title)}</text>
         <text x="22" y="92" font-size="13" fill="${ink}" opacity=".85">${escape(book.author)}</text>
         <text x="22" y="378" font-size="11" fill="${ink}" opacity=".7">예시 표지</text>`
      : `<rect y="34" width="${w}" height="3" fill="${ink}" opacity=".5"/><rect y="352" width="${w}" height="3" fill="${ink}" opacity=".5"/>
         <text transform="translate(${w / 2 - Math.min(7, w * 0.22)} 52) rotate(90)" font-size="${Math.min(20, w * 0.56)}" font-weight="700" fill="${ink}">${escape(book.title)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif"><rect width="100%" height="100%" fill="${color}"/>${art}</svg>`;
  const jpeg = await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" },
  });
}
