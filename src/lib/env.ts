import "server-only";
import { z } from "zod";

// 이름을 하나씩 적어 읽는다 — `use cache` 의 캐시 키가 관계없는 환경 변수에 흔들리지 않게 한다.

const required = (name: string) => z.string({ error: `환경 변수 ${name} 이(가) 없습니다` }).min(1);

export const databaseUrl = () => required("DATABASE_URL").parse(process.env.DATABASE_URL);

export const yes24ApiKey = () => required("YES24_API_KEY").parse(process.env.YES24_API_KEY);

export const supabaseSecretKey = () => required("SUPABASE_SECRET_KEY").parse(process.env.SUPABASE_SECRET_KEY);

export const siteUrl = () =>
  z
    .url({ error: "환경 변수 SITE_URL 이 올바른 주소가 아닙니다" })
    .transform((url) => new URL(url).origin)
    .parse(process.env.SITE_URL);

/**
 * 개발 서버는 'use cache: private' 의 결과를 서버에 두고 옛것부터 보여 준다. 고친 것이 한 번 늦게 보이므로
 * 개발할 때는 그 캐시를 거치지 않는다
 */
export const isDevelopment = process.env.NODE_ENV === "development";
