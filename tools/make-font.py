"""화면에 쓰는 글자만 담은 글꼴(fonts/tw-sans.woff2)을 다시 만든다. 화면의 글을 고쳐 새 글자가 생겼을 때 쓴다.

준비: pip install fonttools brotli
      npm pack @sun-typeface/suit 로 받은 파일을 풀어 SUIT-Variable.ttf를 꺼낸다(package/fonts/variable/ttf/).
실행: python3 tools/make-font.py SUIT-Variable.ttf

SUIT의 사용 허락(OFL 1.1)에 따라 고친 글꼴에는 그 이름을 쓸 수 없어 이름을 Tw Sans로 바꾼다."""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FILES = ["index.html", "js/app.js", "js/notes.js", "js/stage.js", "js/practice.js", "js/songs.js", "js/kinds.js", "js/kinds-data.js", "js/kinds-stage.js"]
NAMES = {1: "Tw Sans", 3: "Tw Sans subset", 4: "Tw Sans", 6: "TwSans", 16: "Tw Sans", 25: "TwSans"}

text = "".join(open(os.path.join(ROOT, f), encoding="utf-8").read() for f in FILES)
chars = set(text) | {chr(c) for c in range(32, 127)} | set("·…‘’“”~×")
font = TTFont(sys.argv[1])
known = font.getBestCmap()
missing = sorted(c for c in chars if ord(c) > 126 and ord(c) not in known)
chars = [c for c in chars if ord(c) in known]

options = subset.Options()
options.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk"]
options.name_IDs = ["*"]
options.notdef_outline = True
s = subset.Subsetter(options)
s.populate(text="".join(chars))
s.subset(font)
for r in font["name"].names:
    if r.nameID in NAMES:
        r.string = NAMES[r.nameID]
font = instantiateVariableFont(font, {"wght": (400, 900)})
font.flavor = "woff2"
out = os.path.join(ROOT, "fonts", "tw-sans.woff2")
font.save(out)
print(f"글자 {len(chars)}개, {os.path.getsize(out) // 1024} KB. SUIT에 없어 기기의 글꼴로 나오는 글자: {' '.join(missing) or '없음'}")
