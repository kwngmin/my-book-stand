/** 글에서 http(s) 주소를 찾아 나눈다. 주소에 쓸 수 없는 글자(한글 조사 등)와 끝의 문장 부호는 주소가 아니다 */
export function splitLinks(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  let from = 0;
  for (const { 0: found, index } of text.matchAll(/https?:\/\/[\w\-.~:/?#[\]@!$&'()*+,;=%]+/gi)) {
    let url = found.replace(/[.,;:!?'\]]+$/, "");
    // 괄호 안에 적은 주소의 닫는 괄호는 글의 것이다. 주소 안에서 연 괄호는 남긴다
    while (url.endsWith(")") && !url.includes("(")) url = url.slice(0, -1).replace(/[.,;:!?'\]]+$/, "");
    if (!URL.canParse(url)) continue;
    if (index > from) parts.push({ text: text.slice(from, index) });
    parts.push({ text: url, href: url });
    from = index + url.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
