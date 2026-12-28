import "server-only";
import { cacheLife, io } from "next/cache";
import { z } from "zod";
import { isDevelopment } from "@/lib/env";
import { getRepository } from "@/lib/repository";

// 공지는 누구에게나 같지만, 빌드할 때 읽어 굳지 않고 새 글이 곧 보이게 요청마다 읽는다. 브라우저의 메모리에만 5분 남는다

async function readNotices() {
  await io();
  return (await getRepository()).listNotices();
}

async function readNoticesAhead() {
  "use cache: private";
  cacheLife("screen");
  return readNotices();
}

/** 공개한 공지의 목록 */
export const loadNotices = isDevelopment ? readNotices : readNoticesAhead;

async function readNotice(id: string) {
  await io();
  return z.uuid().safeParse(id).success ? (await getRepository()).findNotice(id) : null;
}

async function readNoticeAhead(id: string) {
  "use cache: private";
  cacheLife("screen");
  return readNotice(id);
}

/** 공개한 공지. 공개하지 않은 글과 없는 글은 똑같이 null */
export const loadNotice = isDevelopment ? readNotice : readNoticeAhead;
