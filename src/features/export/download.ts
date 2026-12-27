// 내려받기를 누른 뒤에만 받는 코드. 기록과 책 이름을 모아 파일을 만든다
import { askOwn } from "@/features/bookshelf/shelf-client";
import { GIVE_UP_AFTER, MAX_TITLES, type ExportRecords, type TitleAnswer } from "./types";
import { fileNameOf, toSheets, type ExportLabels } from "./workbook";
import { buildXlsx } from "./xlsx";

export async function fetchRecords(shelfId: string, signal: AbortSignal): Promise<ExportRecords> {
  return (await askOwn(`/api/export/${shelfId}`, { signal })).json() as Promise<ExportRecords>;
}

/** 아직 모르는 이름을 names 에 채운다. 끝내 받지 못한 책은 그대로 남는다. 연결이 끊기면 던진다 */
export async function fillNames(
  shelfId: string,
  isbns: readonly string[],
  names: Map<string, string>,
  signal: AbortSignal,
  onProgress: () => void,
) {
  let left = isbns.filter((isbn13) => !names.has(isbn13));
  while (left.length > 0) {
    const response = await askOwn(`/api/export/${shelfId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isbns: left.slice(0, MAX_TITLES) }),
      signal,
    });
    const { titles, missing, failed } = (await response.json()) as TitleAnswer;
    const named = Object.entries(titles);
    for (const [isbn13, title] of named) names.set(isbn13, title);
    onProgress();
    const answered = new Set([...named.map(([isbn13]) => isbn13), ...missing, ...failed]);
    // 예스24가 답하지 않는 동안에는 나머지도 묻지 않는다
    if (answered.size === 0 || (named.length === 0 && failed.length >= GIVE_UP_AFTER)) return;
    left = left.filter((isbn13) => !answered.has(isbn13));
  }
}

export interface ExportFile {
  name: string;
  blob: Blob;
}

export async function makeFile(
  records: ExportRecords,
  names: ReadonlyMap<string, string>,
  labels: ExportLabels & { service: string },
): Promise<ExportFile> {
  return { name: fileNameOf(labels.service), blob: await buildXlsx(toSheets(records, names, labels)) };
}

export function saveFile({ name, blob }: ExportFile) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // 브라우저가 받아 적기 전에 지우면 저장되지 않는다
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
