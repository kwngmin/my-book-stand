import "server-only";
import { yes24ApiKey } from "@/lib/env";
import { createRateLimiter, type Priority } from "./rate-limiter";
import type { BookOrigin } from "./types";
import { parseItems, yes24ResponseSchema, type Yes24Item } from "./yes24-schema";

// https://developers.yes24.com/docs · https://github.com/yes24-AX/yes24-openapi-samples
const BASE_URL = "https://apis.yes24.com/v1/goods";

// 개발자센터는 초당 10회, 공식 샘플 저장소는 초당 5회라고 적고 있다. 낮은 쪽보다 조금 느리게 부른다
const limiter = createRateLimiter(250);
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 8000;

/** 결과 없음을 뜻하는 오류 코드 — 오류가 아니라 빈 결과다 */
const EMPTY_CODES = new Set(["SEARCH_001", "GOODS_001", "GOODS_002"]);

export class Yes24Error extends Error {}

async function request(
  path: string,
  params: Record<string, string>,
  priority: Priority,
): Promise<Yes24Item[]> {
  const url = `${BASE_URL}/${path}?${new URLSearchParams(params)}`;
  for (let attempt = 1; ; attempt++) {
    await limiter.acquire(priority);
    const response = await fetch(url, {
      headers: { "X-Api-Key": yes24ApiKey(), Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = yes24ResponseSchema.safeParse(await response.json().catch(() => null));
    const errorCode = body.data?.errorCode ?? "";

    if (response.ok && body.success && body.data.success) return parseItems(body.data.data?.items);
    if (EMPTY_CODES.has(errorCode)) return [];
    // 초당 한도만 기다렸다 다시 한다. 하루 한도(RATE_002)는 기다려도 풀리지 않는다
    if (response.status === 429 && errorCode !== "RATE_002" && attempt < MAX_ATTEMPTS) {
      const retryAfter = Number(response.headers.get("retry-after"));
      limiter.pause(Math.min(5000, (retryAfter > 0 ? retryAfter * 1000 : 500) * attempt));
      continue;
    }
    throw new Yes24Error(`예스24 응답 ${response.status} ${errorCode}`.trim());
  }
}

export const fetchItemByIsbn = async (isbn13: string, priority: Priority) =>
  (await request("itemDetail", { searchType: "ISBN13", query: isbn13, detail: "Y" }, priority))[0] ?? null;

export const searchItems = (query: string, category: BookOrigin) =>
  request("itemList", { query, category, pageSize: "20" }, "user");
