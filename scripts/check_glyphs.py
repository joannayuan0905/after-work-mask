#!/usr/bin/env python3
"""檢查劇本與介面用到的每一個字，Cubic 11 字型裡是否都有。

用法：python3 scripts/check_glyphs.py
需要：pip install fonttools brotli（讀 woff2 需要 brotli）
只檢查字串常值裡的字（src/script.ts、src/note.ts、index.html 的文字）。
"""
import re
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "public/fonts/Cubic_11.woff2"
SOURCES = ["src/script.ts", "src/note.ts", "src/main.ts", "src/png.ts", "index.html"]
# 刻意交給系統字型／手繪處理的符號
EXPECTED_FALLBACK = {"🔊": "靜音按鈕 emoji，用系統字型", "🔇": "靜音按鈕 emoji，用系統字型"}

STRING = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|\"((?:[^\"\\\n]|\\.)*)\"")
TAG_TEXT = re.compile(r">([^<]+)<")


def strip_comments(src: str) -> str:
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"(^|[^:])//[^\n]*", r"\1", src)


def main() -> int:
    cmap = TTFont(FONT).getBestCmap()
    chars: dict[str, set[str]] = {}
    for rel in SOURCES:
        text = (ROOT / rel).read_text(encoding="utf-8")
        parts = TAG_TEXT.findall(text) if rel.endswith(".html") else [
            next(g for g in m.groups() if g is not None) for m in STRING.finditer(strip_comments(text))
        ]
        for part in parts:
            for ch in part:
                if ord(ch) > 0x7F:  # 中文、全形標點、符號
                    chars.setdefault(ch, set()).add(rel)
    missing = sorted(c for c in chars if ord(c) not in cmap)
    unexpected = [c for c in missing if c not in EXPECTED_FALLBACK]
    print(f"檢查了 {len(chars)} 個不同的非 ASCII 字元。")
    for c in missing:
        why = EXPECTED_FALLBACK.get(c, "缺字！會改用後備字型")
        print(f"  缺 {c} U+{ord(c):04X}（{', '.join(sorted(chars[c]))}）— {why}")
    if not unexpected:
        print("✓ 劇本文字全部在 Cubic 11 裡。")
    return 1 if unexpected else 0


if __name__ == "__main__":
    sys.exit(main())
