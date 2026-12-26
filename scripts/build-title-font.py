"""책 제목 글꼴 조각을 만든다. 글꼴을 바꿀 때만 쓴다.

    pip install fonttools brotli
    python scripts/build-title-font.py NanumSquareNeo-dEb.ttf pretendardvariable-dynamic-subset.css public/fonts/title-1

나눔스퀘어네오 ExtraBold(네이버, SIL OFL 1.1)를 웹 글꼴에서 흔히 쓰는 구간(함께 나오는 글자끼리 묶은
92조각, 프리텐다드 1.3.9 의 CSS 에서 읽는다)으로 나눈다. 고친 글꼴에는 예약된 이름을
쓸 수 없으므로(OFL 3조) 이름을 "MBS Title" 로 바꾸고, 저작권과 라이선스 표시는 그대로 둔다.
"""

import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

FAMILY = "MBS Title"
source, plan, folder = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])


def ranges(codes):
    runs = []
    for code in sorted(codes):
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ",".join(f"U+{a:x}" if a == b else f"U+{a:x}-{b:x}" for a, b in runs)


def parse(text):
    for part in text.split(","):
        a, _, b = part.strip()[2:].partition("-")
        yield from range(int(a, 16), int(b or a, 16) + 1)


# 직접 정의한 글자(사설 영역)와 조합용 자모는 책 제목에 쓰이지 않는다
drawn = {c for c in TTFont(source).getBestCmap() if c >= 0x20 and not 0xE000 <= c <= 0xF8FF}
pieces = [drawn & set(parse(text)) for text in re.findall(r"unicode-range:\s*([^;]+);", plan.read_text())]
rest = drawn - set().union(*pieces)

folder.mkdir(parents=True, exist_ok=True)
for old in folder.glob("*.woff2"):
    old.unlink()

css = ["/* scripts/build-title-font.py 가 만든 파일. 저작권과 라이선스는 LICENSE.txt */"]
for number, codes in enumerate([*pieces, rest]):
    if not codes:
        continue
    font = TTFont(source)
    options = subset.Options(flavor="woff2", hinting=False, name_IDs=[0, 1, 2, 4, 6, 13, 14])
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=codes)
    cutter.subset(font)
    for record in font["name"].names:
        name = {1: FAMILY, 2: "Regular", 4: FAMILY, 6: "MBSTitle"}.get(record.nameID)
        if name:
            record.string = name
    file = f"mbs-title.{number}.woff2"
    font.flavor = "woff2"
    font.save(folder / file)
    css.append(
        f'@font-face{{font-family:"{FAMILY}";font-weight:100 900;font-display:swap;'
        f'src:url({file}) format("woff2");unicode-range:{ranges(codes)}}}'
    )
(folder / "title.css").write_text("\n".join(css) + "\n")
print(len(css) - 1, "조각", sum(f.stat().st_size for f in folder.glob("*.woff2")) // 1024, "KB, 나머지", ranges(rest))
