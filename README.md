# 마이북스탠드

읽은 책을 연도별로 기록하고 커버플로우로 넘겨 보는 온라인 책장입니다.

## 시작하기

Node.js 22 이상과 pnpm 이 필요합니다.

```bash
pnpm install
pnpm demo        # 키 없이 예시 데이터로 보기 → http://127.0.0.1:3000
```

실제 서비스로 띄우려면 `.env.example` 을 `.env.local` 로 복사해 값을 채운 뒤 실행합니다.

```bash
node --env-file=.env.local node_modules/prisma/build/index.js migrate deploy   # 처음 한 번
pnpm dev
```

## 명령

| 명령                                         | 하는 일                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm demo`                                  | 예시 데이터 모드(개발 서버). 운영 빌드와 Vercel 에서는 켜지지 않습니다    |
| `pnpm typecheck` · `pnpm lint` · `pnpm test` | 타입 검사 · 린트와 포맷 · 단위 테스트(메모리 Postgres 포함)               |
| `pnpm demo:build && pnpm test:e2e`           | 예시 데이터로 띄운 운영 빌드에서 화면 테스트(Chrome 필요)                 |
| `pnpm demo:start -p 3112` 후 `pnpm measure`  | 100권 책장의 프레임 측정(CPU 4배 감속)                                    |
| `node scripts/measure-navigation.mjs`        | 화면을 옮길 때 스켈레톤이 보인 시간 측정(`demo:start -p 3112` 로 띄운 뒤) |
| `node scripts/measure-sharpness.mjs`         | 펼친 표지가 선명해지기까지의 시간 측정(실제 책으로 띄운 서버 필요)        |
| `pnpm test:yes24`                            | 실제 예스24 API 로 응답 모양과 책등 등록률 확인(키 필요, 약 60회 호출)    |

실제 예스24 책으로 예시 책장을 보려면 ISBN 목록을 받아 함께 넘깁니다. 받은 파일은 git 에서 제외됩니다.

```bash
node --env-file=.env.local scripts/collect-demo-isbns.mjs
MBS_DEMO_ISBNS=.local/demo-isbns.json pnpm demo
```

## 구조

- `src/features/bookshelf` — 책장. `shelf-geometry.ts`(자리 계산) → `shelf-motion.ts`(움직임 계산) → `shelf-controller.ts`(화면과 입력) → `CoverFlow.tsx`(생김새). 목록의 순서 바꾸기는 `row-drag.ts`, 100권을 나눠 그리는 것은 `row-drawing.ts`, 늦게 온 제목 때문에 보던 줄이 밀리지 않게 하는 것은 `keep-place.ts`, 휴대폰의 바텀시트(목록 창 · 프로필 메뉴)는 `src/components/BottomSheet.tsx`. 메모는 `MemoDialog.tsx` 에 있다. 펼친 책을 누르면 표지 한 장이 뒤집히며 메모 창(휴대폰은 전체 화면)이 되는 움직임과 그 시간 · 곡선은 `memo-opening.ts` 에 있다. 메모와 문의하기의 내용이 차례로 나타나는 박자는 `src/components/steps.ts` 에 함께 있다. 표지의 큰 이미지는 `cover-loader.ts` 가 미리 받는다. 내 서재의 정렬 순서는 `library-sort.ts` 에 있다
- 다른 앱이나 탭에서 돌아올 때 — iOS Safari 는 떠난 지 1초쯤이면 준비해 둔 스크립트를 버려, 돌아와 처음 여는 메모만 늦다. `MemoRehearsal.tsx` 가 돌아온 직후(`components/coming-back.ts`)와 처음 연 뒤에 메모 창을 보이지 않게 한 번 열어 다시 준비해 둔다. 초점 · 주소 · 책장은 건드리지 않고, 창이 열려 있거나 글을 쓰는 중이면 그 뒤로 미룬다
- `src/components/entry.ts` · `Splash.tsx` — 로고 화면. 로그인한 사람이 다른 사이트의 링크 · 주소창 · 즐겨찾기로 `/` 나 독서기록부에 새로 들어올 때만 뜬다. 첫 HTML 의 스크립트가 첫 그림 전에 정하고, 펼친 책의 그림과 메모 창이 준비되면(적어도 0.5초, 길어도 2.5초) 걷힌다. 다른 앱 · 탭에서 돌아오거나 새로고침, 뒤로 가기, 사이트 안의 이동, 로그인에서 돌아온 것에는 뜨지 않는다
- `src/app/page.tsx` · `src/features/intro` — 로그인하지 않은 사람이 보는 소개 화면. 실제 커버플로우에 지어낸 책(`sample-books/`, 표지는 코드로 그린 SVG)을 꽂았고 서버에 묻지 않는다
- `src/app/(screens)/layout.tsx` — 독서기록부(코드에서는 stand · home) · 내 서재(library) · 어워드(rank) · 더 보기(support)의 공통 틀. 앱바(`ScreenBar.tsx`)와 내비게이션(`Navigation.tsx`, 휴대폰은 아래의 막대, 넓은 화면과 가로로 든 휴대폰은 왼쪽의 레일)과 책 추가 버튼(레일이 있으면 그 안) · 출처 문구는 화면을 오가도 그대로 남는다. 앱바는 어느 화면에서나 같다. 화면마다 따로 그리면 옮길 때 버튼이 깜빡인다. 독서기록부와 내 서재는 한 주소의 두 모습(`?view=library`)이다. 책 추가 창(`book-search/AddBooks.tsx`)은 여기 하나만 있고, 내 책장과는 `add-books.ts` 로 이어진다. 독서기록부와 내 서재는 로그인한 본인에게만 보인다. 화면(`s/[shelfId]/page.tsx`)과 API(`lib/auth/own-shelf.ts`)가 저마다 확인하고, 남의 주소와 없는 주소에는 똑같이 답한다. 내비게이션 · 위쪽 줄 · 책 추가 버튼의 크기와 자리는 `globals.css` 의 `--nav-*` · `--rail` · `--fab` · `--bar` · `--dock` 에서, 위쪽 줄의 제목과 연도의 글자는 `bar-title` 에서 정한다. 연도는 위쪽 줄의 버튼(`YearSelect.tsx`)에서 고른다. 레일은 폭과 상관없이 내용 위에 겹쳐 펼쳐지고 내용은 움직이지 않는다. 그 움직임은 `rail-motion.ts`, 스크롤하면 숨는 위쪽 줄은 `tuck-bar.ts` 에 있다
- 화면을 옮길 때 — 화면이 DB 에서 읽는 것은 `load…Screen` 같은 함수(`shelf-data.ts` · `ranking-data.ts` · `notice-data.ts`)에 모아 `'use cache: private'` 로 감쌌다. 서버와 CDN 에는 남지 않고 그 브라우저의 메모리에만 5분 있어, 내비게이션이 다음 화면을 통째로 미리 받고 다시 갈 때도 스켈레톤 없이 뜬다. 여기에 `io()` 만 두고 감싸지 않은 읽기를 더하면 그 화면은 다시 기다리게 된다. 받아 둔 순위를 옛것으로 만드는 저장(별점 등) 뒤에는 `components/fresh-screens.ts` 의 `noteChanged()` 를 부른다. 책장과 내 서재는 고친 것을 브라우저의 메모리에서 바로 맞춘다(`use-shelf-year.ts` · `library-memory.ts`). 받아 둔 화면은 서버를 거치지 않으므로, 옮길 때마다 `api/viewer` 로 보는 사람이 그대로인지 묻고 바뀌었으면 문서를 새로 받아 모두 버린다
- `src/components/icons.tsx` — 아이콘. Material Symbols Rounded(Apache License 2.0) 중 쓰는 것만 SVG 로 옮겼다
- `src/components/Loading.tsx` — 기다리는 동안의 표시(스켈레톤, loading indicator, 버튼 안의 도는 표시). 200ms 안에 끝나면 보이지 않는다
- `src/components/material-shapes.ts` — loading indicator 와 메달의 모양. Material 3 의 MaterialShapes(Apache License 2.0)에서 옮겼다
- `src/features/books` — 예스24 연동, 이미지 판별, 책 크기와 색. 책 정보는 Next.js 캐시에만 둡니다
- `src/features/ranking` · `book-search` · `account` — 어워드(순위) · 책 추가 · 로그인과 프로필 메뉴(내려받기 · 내 정보 · 언어 · 화면모드). 카카오에서는 회원번호만 받는다. 닉네임은 본인이 내 정보에서 정하고 본인에게만 보인다. 정하지 않으면 "익명의 사용자"다. 빈 닉네임 칸의 예시는 `src/i18n/messages/nickname-examples.ts` 에 있다. 내 정보의 값은 앱바와 함께 받아(`(screens)/layout.tsx`) 창을 열 때 서버에 묻지 않는다. 어워드의 카드를 누르면 그 책의 창(`RankBookDialog.tsx`, 휴대폰은 바텀시트)이 뜬다. 책마다 있어야 하는 예스24 상품 링크는 이 창에 있다
- `src/features/rating-hint` — 별점을 준 적 없는 사람에게 별점을 안내하는 창. 누구에게 띄울지와 닫은 뒤 7일은 `rating-hint.ts` 에서만 정하고, 창과 움직임이 모두 끝나기를 기다리는 것은 `when-calm.ts`, 별을 누르는 시범은 `StarDemo.tsx` 에 있다. 별점을 준 적이 있는지는 받아 둔 내 서재의 목록(`ratedYears`)으로 알아 서버에 따로 묻지 않는다
- `src/features/export` — 내려받기(프로필 메뉴 안). 기록을 엑셀 파일(.xlsx) 하나로 만든다. 책 이름은 몇 초씩 나눠 묻고(`api/export/[shelfId]`) 파일은 브라우저가 만들어 서버에 남지 않는다. 엑셀 라이브러리 없이 필요한 만큼만 `xlsx.ts` 에서 직접 적는다
- `src/features/inquiry` — 문의하기. 로그인한 사람만 보낼 수 있고 `inquiries` 표에 쌓인다. 읽는 화면이나 API 는 없어 DB 에서 직접 본다. 도배를 막는 상한은 `limits.ts` 에 있다
- `src/features/more` · `src/app/(screens)/(more)` — 더 보기 · 공지 상세 · 개인정보처리방침의 틀. 840px 부터는 목록과 고른 글이 나란히 서고, 그보다 좁으면 하나씩 보인다
- `src/features/account/leave-counts.ts` — 탈퇴할 때 고르는 이유. `leave_counts` 표에 달(한국 시간)마다 이유와 간편 로그인 방식의 개수를 따로 더한다. 누구인지는 남기지 않는다
- `src/features/notices` · `src/app/(screens)/(more)/support` — "더 보기" 화면의 공지사항. Supabase 의 표 편집기에서 `notices` 에 `title` · `body` 를 적고 `published` 를 true 로 바꾸면 배포 없이 보인다. 날짜는 `created_at` 이다
- `src/features/privacy` · `src/app/(screens)/(more)/privacy` — 개인정보처리방침. 본문은 한국어만 둔다. 저장하는 항목이나 보이는 범위, 쿠키를 바꾸면 함께 고친다. 1년이 지난 문의는 `src/app/api/cron/inquiries` 가 하루 한 번(Vercel Cron) 지운다
- `src/components/color-mode.ts` · `ColorModeDialog.tsx` — 화면 모드(시스템 · 다크 · 라이트). 고르지 않으면 다크다. 고른 것은 쿠키(`theme`)에 남고 서버가 `html` 의 `data-theme` 으로 적어 첫 그림부터 그 색이다. 시스템은 CSS 의 `prefers-color-scheme` 이 따른다. 색은 모두 `globals.css` 의 변수이고 라이트의 값은 그 안의 `@variant light` 에 있다. 새 색은 두 테마의 값을 함께 정한다. 버튼 · 고른 것 · 부각할 곳은 Material 3 의 역할(`--primary` · `--secondary` · `--tertiary` 와 그 `-container`)을 쓴다. 책 자체의 색만 그 자리에 적는다
- `src/i18n` — 다국어(한국어 · 영어 · 중국어 간체 · 번체 · 일본어). 문구는 `messages/` 에 언어마다 한 파일이고, 한국어에 있는 이름이 다른 언어에 빠지면 타입 오류가 난다. 화면은 `useT()` 나 `<T>`, 서버는 `getT()` 로 쓴다. 고른 언어는 쿠키(`lang`)에 남고 주소는 그대로다. 서버가 요청마다 쿠키를 읽어 그 언어로 그리므로 HTML 은 언어끼리 섞이지 않고, 브라우저에는 고른 언어의 문구만 간다. `use cache` 안에는 화면 문구를 넣지 않는다. 책 정보와 사용자가 쓴 글은 옮기지 않는다
- `src/features/demo` — 예시 데이터
- `public/fonts` — 책 제목 글꼴(나눔스퀘어네오를 조각으로 나누고 이름을 바꾼 것, SIL OFL 1.1). `scripts/build-title-font.py` 로 만들고 `src/lib/fonts.ts` 에서 쓴다. 본문은 기기 글꼴이다
- `src/lib/repository` — 저장소. 실제(Prisma)와 예시(메모리)가 같은 규칙을 따릅니다
