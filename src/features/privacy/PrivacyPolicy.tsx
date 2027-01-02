import { GAME_SERVICE_NAME, SERVICE_NAME } from "@/i18n/messages/service-name";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 시행일(YYYY-MM-DD). 여기서만 바꾼다. 방침이 바뀌면 이 값도 함께 바꾼다 */
export const PRIVACY_EFFECTIVE_DATE = "2027-01-02";

const effectiveDate = new Intl.DateTimeFormat("ko", { dateStyle: "long", timeZone: "UTC" }).format(
  new Date(PRIVACY_EFFECTIVE_DATE),
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 pt-9">
      <h2 className="text-[17px] leading-snug font-bold">{title}</h2>
      {children}
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => (
  <ul className="grid list-disc gap-1.5 pl-5 marker:text-muted-foreground">{children}</ul>
);

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
      className="text-tertiary underline underline-offset-4"
    >
      {children}
    </a>
  );
}

/**
 * 좁은 자리에서는 한 줄을 항목별로 쌓고, 넓은 자리에서는 표로 편다. 칸이 많은 표(stacked)는 늘 쌓는다.
 * display 를 바꾸면 표의 뜻이 사라지는 브라우저가 있어 role 을 직접 적는다
 */
function Table({
  name,
  head,
  rows,
  stacked = false,
}: {
  name: string;
  head: string[];
  rows: ReactNode[][];
  stacked?: boolean;
}) {
  const wide = (className: string) => !stacked && className;
  return (
    <table
      role="table"
      aria-label={name}
      className={cn("block w-full border-t text-sm leading-relaxed", wide("@min-[600px]:table"))}
    >
      <thead
        role="rowgroup"
        className={cn("sr-only", wide("@min-[600px]:not-sr-only @min-[600px]:table-header-group"))}
      >
        <tr role="row" className={cn(wide("@min-[600px]:border-b"))}>
          {head.map((label) => (
            <th
              key={label}
              role="columnheader"
              scope="col"
              className="py-2.5 pr-4 text-left font-medium whitespace-nowrap text-muted-foreground last:pr-0"
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className={cn("block", wide("@min-[600px]:table-row-group"))}>
        {rows.map((cells, row) => (
          <tr key={row} role="row" className={cn("grid gap-2 border-b py-4", wide("@min-[600px]:table-row"))}>
            {cells.map((cell, i) => (
              <td
                key={i}
                role="cell"
                className={cn(
                  "block",
                  i === 0 ? "text-[15px] font-semibold" : "grid grid-cols-[5.5rem_1fr] gap-x-3",
                  wide(
                    "@min-[600px]:table-cell @min-[600px]:py-3 @min-[600px]:pr-4 @min-[600px]:align-top @min-[600px]:text-sm @min-[600px]:last:pr-0",
                  ),
                )}
              >
                {i > 0 && (
                  <span aria-hidden className={cn("text-muted-foreground", wide("@min-[600px]:hidden"))}>
                    {head[i]}
                  </span>
                )}
                <span className="min-w-0">{cell}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 개인정보처리방침의 본문. 한국어로만 둔다. 저장하는 것이나 보이는 범위를 바꾸면 여기도 함께 고친다 */
export function PrivacyPolicy() {
  return (
    <div lang="ko" className="@container pt-5 leading-[1.75] break-keep wrap-anywhere">
      <p>
        김광민(이하 &ldquo;운영자&rdquo;)은 {SERVICE_NAME}(https://mybookstand.app)를 운영하면서 이용자의
        개인정보를 「개인정보 보호법」에 따라 처리합니다. 어떤 정보를 왜 다루고 언제 지우는지 이 방침으로
        알립니다.
      </p>
      <p className="pt-3">
        {SERVICE_NAME}와 {GAME_SERVICE_NAME}(https://mygamestand.app)는 모두 운영자가 운영하며, 로그인 계정을
        함께 씁니다. 이 방침은 {SERVICE_NAME}에서 다루는 정보를 알립니다. {GAME_SERVICE_NAME}에서 다루는
        정보는 {GAME_SERVICE_NAME}의 개인정보처리방침에서 알립니다.
      </p>

      <Section title="1. 처리하는 개인정보, 목적, 보유 기간">
        <Table
          name="처리하는 개인정보"
          head={["언제", "항목", "목적", "보유 기간"]}
          rows={[
            [
              "카카오로 가입하고 로그인할 때",
              "카카오 회원번호",
              `본인 확인, ${SERVICE_NAME}와 ${GAME_SERVICE_NAME} 로그인`,
              "탈퇴할 때까지",
            ],
            [
              "로그인할 때 자동으로",
              "로그인 시각, 접속 IP 주소, 브라우저와 기기 정보",
              "로그인 유지, 부정 이용 방지",
              "로그인 기록은 로그아웃하거나 탈퇴할 때까지, 로그인 서비스의 접속 기록은 Supabase가 정한 기간",
            ],
            [
              "서비스를 이용할 때",
              "독서기록부를 구분하는 무작위 코드, 닉네임(직접 정한 경우만), 가입일, 추가한 책과 연도·순서·별점·추가한 시각, 책 메모",
              "독서기록부, 서재, 어워드 제공",
              "직접 지우거나 탈퇴할 때까지",
            ],
            [
              "문의할 때",
              "문의 내용, 보낸 시각, 이메일(적은 경우만), 보낸 계정",
              "문의 확인과 답변",
              "1년. 탈퇴하면 바로 지웁니다",
            ],
            [
              "사이트에 접속할 때 자동으로",
              "IP 주소, 접속 시각, 요청한 주소, 브라우저 정보",
              "서비스 제공, 오류 확인, 보안",
              "오류 확인용 실행 기록은 하루 이내, 그 밖의 접속 기록은 호스팅 회사(Vercel)가 정한 기간",
            ],
          ]}
        />
        <List>
          <li>
            카카오 회원번호와 로그인 기록은 {GAME_SERVICE_NAME}와 함께 씁니다. 닉네임과 독서기록부의 기록은
            함께 쓰지 않습니다.
          </li>
          <li>보유 기간의 &ldquo;탈퇴&rdquo;에는 {GAME_SERVICE_NAME}에서 탈퇴하는 것도 들어갑니다.</li>
          <li>
            처리 근거는 이용자와 맺은 서비스 이용계약의 이행(「개인정보 보호법」 제15조 제1항 제4호)입니다.
            접속 기록은 서비스의 안전한 운영을 위한 정당한 이익(같은 항 제6호)에 따릅니다.
          </li>
          <li>
            닉네임은 이용자가 내 정보에서 직접 정합니다. 정하지 않으면 &ldquo;익명의 사용자&rdquo;로
            표시합니다. 닉네임은 본인 화면에만 쓰고 다른 이용자에게 보여주지 않습니다.
          </li>
          <li>닉네임, 이메일, 전화번호, 프로필 사진은 카카오에서 받지 않습니다.</li>
        </List>
      </Section>

      <Section title="2. 다른 사람에게 보이는 정보">
        <List>
          <li>
            <strong>누구나 볼 수 있음:</strong> 어워드에 나오는 책별 인원과 평균 별점. 누가 추가했는지는
            나오지 않습니다.
          </li>
          <li>
            <strong>나만 볼 수 있음:</strong> 독서기록부와 서재(추가한 책, 연도, 순서, 별점), 책 메모, 닉네임,
            가입일.
          </li>
        </List>
        <p>
          추가한 책과 메모로 생각이나 신념이 짐작될 수 있습니다. 그래서 다른 이용자에게 보여주지 않습니다.
          저장하고 싶지 않은 책은 추가하지 않거나 독서기록부에서 빼 주세요.
        </p>
      </Section>

      <Section title="3. 만 14세 미만 아동">
        <p>
          만 14세 미만은 가입할 수 없습니다. 만 14세 미만이 가입한 사실을 알게 되면 해당 계정과 정보를 지체
          없이 지웁니다.
        </p>
      </Section>

      <Section title="4. 제3자 제공">
        <p>
          운영자는 이용자의 개인정보를 제3자에게 팔거나 제공하지 않습니다. 법률에 특별한 규정이 있는 경우만
          예외입니다.
        </p>
        <p>
          책 표지와 책등 사진은 이용자의 브라우저가 예스24 서버에서 직접 받습니다. 이때 접속 IP 주소, 브라우저
          정보, 보고 있는 책의 이미지 주소가 예스24에 전달됩니다. 닉네임이나 계정 정보는 보내지 않습니다.
          예스24나 알라딘 링크를 눌러 옮겨 간 뒤에는 그 회사의 방침이 적용됩니다.
        </p>
        <p>
          책을 찾을 때 적은 검색어는 {SERVICE_NAME} 서버가 예스24에 보내 결과를 받아 옵니다. 누가 찾았는지는
          보내지 않습니다.
        </p>
      </Section>

      <Section title="5. 처리 위탁과 국외 이전">
        <Table
          stacked
          name="처리 위탁과 국외 이전"
          head={["맡긴 곳", "맡긴 일", "항목", "국가", "보유 기간", "연락처"]}
          rows={[
            [
              "Supabase Pte. Ltd.",
              "로그인과 데이터베이스 운영",
              "1번의 정보 가운데 사이트 접속 기록을 뺀 전부",
              "저장은 한국(서울). 싱가포르 회사이며 운영과 지원 과정에서 싱가포르, 미국 등 국외에서 처리될 수 있음",
              "1번의 보유 기간이 지나거나 위탁이 끝날 때까지",
              <Out key="contact" href="mailto:privacy@supabase.com">
                privacy@supabase.com
              </Out>,
            ],
            [
              "Vercel Inc.",
              "웹사이트 호스팅",
              "접속 기록과 서비스 이용 중 오가는 정보",
              "처리 서버는 한국(서울). 미국 회사이며 접속 기록은 미국 등에서 처리될 수 있음",
              "위탁이 끝날 때까지 또는 회사의 보관 기간",
              <Out key="contact" href="mailto:privacy@vercel.com">
                privacy@vercel.com
              </Out>,
            ],
          ]}
        />
        <List>
          <li>이전 시기와 방법: 서비스를 이용할 때마다 암호화된 통신으로 전송합니다.</li>
          <li>근거: 이용계약을 이행하기 위한 처리위탁과 보관(「개인정보 보호법」 제28조의8 제1항 제3호).</li>
          <li>
            거부 방법: 가입하지 않거나 탈퇴하면 됩니다. 두 회사 없이는 서비스를 제공할 수 없어 거부하면 이용할
            수 없습니다.
          </li>
        </List>
        <p>카카오 로그인에는 주식회사 카카오의 개인정보처리방침이 함께 적용됩니다.</p>
      </Section>

      <Section title="6. 파기">
        <List>
          <li>프로필 메뉴의 내 정보에서 탈퇴하면 계정, 독서기록부, 메모, 보낸 문의를 바로 지웁니다.</li>
          <li>
            {SERVICE_NAME}와 {GAME_SERVICE_NAME}는 계정을 함께 씁니다. 한쪽에서 탈퇴하면 두 서비스의 기록을
            모두 지웁니다.
          </li>
          <li>
            탈퇴 이유와 간편 로그인 방식은 달마다 따로 센 개수만 남깁니다. 누구의 것인지는 남기지 않습니다.
          </li>
          <li>
            전자 파일은 되살릴 수 없는 방법으로 지웁니다. 백업에 남은 사본은 백업 보관 기간이 지나면
            지워집니다.
          </li>
          <li>문의는 1년이 지나면 자동으로 지웁니다.</li>
        </List>
      </Section>

      <Section title="7. 이용자의 권리">
        <List>
          <li>
            닉네임은 내 정보에서 바꾸고, 독서기록부의 기록은 화면에서 고치거나 지울 수 있습니다. 탈퇴도 직접
            할 수 있습니다.
          </li>
          <li>
            가입하지 못했거나 탈퇴한 사람은 10번의 이메일(
            <Out href="mailto:kwngmink@gmail.com">kwngmink@gmail.com</Out>)로 연락할 수 있습니다.
          </li>
          <li>
            그 밖의 열람, 정정, 삭제, 처리 정지는 로그인한 뒤 프로필 메뉴의 문의하기나 아래 연락처로 요구할 수
            있습니다. 받은 날부터 10일 안에 답합니다. 법정대리인이나 위임받은 사람도 요구할 수 있습니다.
          </li>
        </List>
      </Section>

      <Section title="8. 쿠키">
        <Table
          name="쿠키"
          head={["쿠키", "쓰는 곳", "기간"]}
          rows={[
            [
              "로그인 쿠키(sb-로 시작)",
              "로그인과 로그인 유지",
              "로그아웃하거나 만료될 때까지(길어도 마지막으로 이용한 뒤 400일)",
            ],
            ["lang", "고른 언어 기억", "1년"],
            ["theme", "고른 화면모드 기억", "1년"],
          ]}
        />
        <p>
          광고나 방문 분석을 위한 쿠키는 쓰지 않습니다. 브라우저 설정에서 쿠키를 막을 수 있지만, 그러면
          로그인할 수 없습니다.
        </p>
        <p>
          별점 안내를 닫으면 언제까지 띄우지 않을지의 시각만 이 기기의 브라우저에 저장하고, 서버로 보내지
          않습니다.
        </p>
      </Section>

      <Section title="9. 안전하게 지키기 위한 조치">
        <List>
          <li>모든 통신을 암호화합니다.</li>
          <li>데이터베이스는 외부에서 직접 읽지 못하게 막고, 관리자 접근은 운영자로 한정합니다.</li>
          <li>독서기록부, 서재, 메모는 로그인한 본인에게만 보냅니다.</li>
          <li>비밀번호는 받지도 저장하지도 않습니다.</li>
        </List>
      </Section>

      <Section title="10. 개인정보 보호책임자">
        <List>
          <li>이름: 김광민</li>
          <li>
            연락처: <Out href="mailto:kwngmink@gmail.com">kwngmink@gmail.com</Out>
          </li>
        </List>
        <p>다른 기관의 도움이 필요하면 아래에 문의할 수 있습니다.</p>
        <List>
          <li>
            개인정보침해신고센터: 국번 없이 118,{" "}
            <Out href="https://privacy.kisa.or.kr">privacy.kisa.or.kr</Out>
          </li>
          <li>
            개인정보분쟁조정위원회: 1833-6972, <Out href="https://www.kopico.go.kr">www.kopico.go.kr</Out>
          </li>
          <li>대검찰청: 국번 없이 1301</li>
          <li>경찰청: 국번 없이 182</li>
        </List>
      </Section>

      <Section title="11. 방침 변경">
        <p>
          내용이 바뀌면 시행 7일 전부터 더 보기의 공지사항으로 알립니다. 이용자에게 불리하거나 중요한 변경은
          30일 전에 알립니다.
        </p>
        <p>
          시행일: <time dateTime={PRIVACY_EFFECTIVE_DATE}>{effectiveDate}</time>
        </p>
      </Section>
    </div>
  );
}
