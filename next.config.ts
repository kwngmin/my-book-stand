import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // 저장소에 AGENTS.md 를 만들지 않게 한다
  agentRules: false,
  // 개발 서버가 메모와 문의의 내용을 터미널에 적지 않게 한다
  logging: { serverFunctions: false },
  cacheLife: {
    // 화면에 그릴 기록. 'use cache: private' 와만 쓴다 — 서버에는 남지 않고 그 브라우저의 메모리에만 5분 있다.
    // 미리 받기에 담기려면 stale 이 5분은 되어야 한다
    screen: { stale: 300, revalidate: 300, expire: 600 },
    // 예스24 책 정보: 7일이 지나면 옛 정보를 먼저 보여 주고 뒤에서 갱신, 30일 동안 갱신이 없으면 버린다
    bookInfo: { stale: 300, revalidate: 60 * 60 * 24 * 7, expire: 60 * 60 * 24 * 30 },
    // 찾지 못한 책은 하루 뒤에 다시 물어본다
    bookMissing: { stale: 300, revalidate: 60 * 60 * 24, expire: 60 * 60 * 24 * 2 },
    bookSearch: { stale: 300, revalidate: 60 * 60, expire: 60 * 60 * 6 },
  },
  redirects: async () => [
    // 없어진 둘러보기 화면. 로그인한 사람은 / 에서 제 책장으로 간다
    { source: "/friends", destination: "/", permanent: false },
    // 어워드의 옛 주소. 쿼리는 그대로 따라간다
    { source: "/rank/:path*", destination: "/awards/:path*", permanent: true },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Content-Security-Policy",
          value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
        },
      ],
    },
    {
      source: "/fonts/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
};

export default nextConfig;
