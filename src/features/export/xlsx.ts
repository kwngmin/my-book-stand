/**
 * 글자만 있는 작은 엑셀(.xlsx) 파일을 만든다. 탭마다 첫 줄을 고정하고 검은 바탕에 흰 글씨로 적는다.
 * 모든 칸을 글자로 저장하므로 "=" 로 시작하는 글도 수식이 되지 않는다.
 * 글자는 sharedStrings 에 모은다. 칸에 바로 적는 방법(inlineStr)은 휴대폰의 미리보기가 빈칸으로 보이기도 한다
 */
export interface Sheet {
  /** 31자까지. []:*?/\ 는 쓸 수 없다 */
  name: string;
  columns: { title: string; width: number }[];
  /** 빈 글은 빈칸으로 둔다 */
  rows: string[][];
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";
export const XLSX_MIME = `${TYPE}.sheet`;

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

/** XML 에 쓸 수 없는 제어 문자와 짝 잃은 서로게이트를 빼고, 줄바꿈은 하나로 맞춘다 */
export const xmlText = (value: string) =>
  value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/gu, "")
    // 엑셀은 _x000D_ 같은 글을 문자 번호로 읽는다. 그대로 보이게 앞의 밑줄을 번호로 적는다
    .replace(/_(?=x[\da-f]{4}_)/gi, "_x005F_")
    .replace(/[&<>"]/g, (letter) => ENTITIES[letter]!);

/** 스타일 0 은 기본, 1 은 첫 줄, 2 는 글자 칸(형식 49 "@", 긴 글은 줄을 바꾼다) */
const STYLES = `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Arial"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF000000"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function sheetXml({ columns, rows }: Sheet, first: boolean, indexOf: (text: string) => number) {
  const row = (cells: string[], r: number, style: number) =>
    `<row r="${r}">${cells
      .map((text, c) =>
        text ? `<c r="${letterOf(c)}${r}" s="${style}" t="s"><v>${indexOf(text)}</v></c>` : "",
      )
      .join("")}</row>`;
  const all = `A1:${letterOf(columns.length - 1)}${rows.length + 1}`;
  return [
    `${HEAD}<worksheet xmlns="${MAIN}"><dimension ref="${all}"/>`,
    `<sheetViews><sheetView${first ? ' tabSelected="1"' : ""} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>`,
    `<sheetFormatPr defaultRowHeight="15"/><cols>`,
    ...columns.map(({ width }, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`),
    "</cols><sheetData>",
    row(
      columns.map(({ title }) => title),
      1,
      1,
    ),
    ...rows.map((cells, i) => row(cells, i + 2, 2)),
    // "1984" 같은 제목에 "숫자가 글자로 저장됨" 표시가 붙지 않게 한다
    `</sheetData><ignoredErrors><ignoredError sqref="${all}" numberStoredAsText="1"/></ignoredErrors></worksheet>`,
  ].join("");
}

const letterOf = (column: number) => String.fromCharCode(65 + column);

/** 화면이 멈추지 않게 탭 하나를 만들 때마다 쉰다 */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

export async function buildXlsx(sheets: readonly Sheet[]): Promise<Blob> {
  const strings = new Map<string, number>();
  let used = 0;
  const indexOf = (text: string) => {
    used++;
    const known = strings.get(text);
    if (known !== undefined) return known;
    strings.set(text, strings.size);
    return strings.size - 1;
  };
  const files: [path: string, xml: string][] = [];
  for (const [i, sheet] of sheets.entries()) {
    files.push([`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet, i === 0, indexOf)]);
    await breathe();
  }
  const each = (write: (sheet: Sheet, n: number) => string) =>
    sheets.map((sheet, i) => write(sheet, i + 1)).join("");
  const styles = sheets.length + 1;
  files.push(
    [
      "xl/sharedStrings.xml",
      `${HEAD}<sst xmlns="${MAIN}" count="${used}" uniqueCount="${strings.size}">${[...strings.keys()]
        .map((text) => `<si><t xml:space="preserve">${xmlText(text)}</t></si>`)
        .join("")}</sst>`,
    ],
    ["xl/styles.xml", STYLES],
    [
      "xl/workbook.xml",
      `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets>${each(
        ({ name }, n) => `<sheet name="${xmlText(name)}" sheetId="${n}" r:id="rId${n}"/>`,
      )}</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${each(
        (_, n) => `<Relationship Id="rId${n}" Type="${OFFICE}/worksheet" Target="worksheets/sheet${n}.xml"/>`,
      )}<Relationship Id="rId${styles}" Type="${OFFICE}/styles" Target="styles.xml"/><Relationship Id="rId${styles + 1}" Type="${OFFICE}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    ],
    [
      "_rels/.rels",
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
  );
  const types = `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TYPE}.sharedStrings+xml"/>${each(
    (_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TYPE}.worksheet+xml"/>`,
  )}</Types>`;
  // 파일의 종류를 적은 것이 맨 앞에 온다
  return zip([["[Content_Types].xml", types], ...files]);
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const numbers = (...fields: [value: number, size: 2 | 4][]) => {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [, size]) => sum + size, 0)));
  let at = 0;
  for (const [value, size] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
};

/** 압축하지 않은 ZIP. 글뿐이라 작고, 압축을 지원하지 않는 브라우저를 따로 살피지 않아도 된다 */
async function zip(files: readonly [path: string, content: string][]): Promise<Blob> {
  const encoder = new TextEncoder();
  const body: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, content] of files) {
    const [name, bytes] = [encoder.encode(path), encoder.encode(content)];
    // 판 2.0 · UTF-8 이름 · 압축 안 함 · 1980-01-01 · CRC · 크기 둘 · 이름 길이 · 덧붙임 없음
    const shared: Parameters<typeof numbers> = [
      [20, 2],
      [0x0800, 2],
      [0, 2],
      [0, 2],
      [0x21, 2],
      [crc32(bytes), 4],
      [bytes.length, 4],
      [bytes.length, 4],
      [name.length, 2],
      [0, 2],
    ];
    const local = numbers([0x04034b50, 4], ...shared);
    const central = numbers([0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]);
    body.push(local, name, bytes);
    directory.push(central, name);
    offset += local.length + name.length + bytes.length;
    directorySize += central.length + name.length;
    await breathe();
  }
  const count = files.length;
  const end = numbers(
    [0x06054b50, 4],
    [0, 2],
    [0, 2],
    [count, 2],
    [count, 2],
    [directorySize, 4],
    [offset, 4],
    [0, 2],
  );
  return new Blob([...body, ...directory, end], { type: XLSX_MIME });
}
