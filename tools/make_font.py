"""Cuts Nunito down to what the app needs and writes web/fonts/nunito.woff2.

Usage: python tools/make_font.py "Nunito[wght].ttf"
The original is at https://github.com/google/fonts/tree/main/ofl/nunito. Needs fonttools and brotli.
"""
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).resolve().parent.parent / 'web/fonts/nunito.woff2'
# Latin letters, accents, punctuation, currency signs, arrows and maths signs.
KEEP = [(0x20, 0x24F), (0x300, 0x36F), (0x1E00, 0x1EFF), (0x2000, 0x206F), (0x20A0, 0x20BF), (0x2100, 0x22FF)]

font = TTFont(sys.argv[1])
options = subset.Options()
options.layout_features = ['kern', 'liga', 'ccmp', 'locl', 'mark', 'mkmk', 'calt']
cutter = subset.Subsetter(options)
cutter.populate(unicodes=[c for first, last in KEEP for c in range(first, last + 1)])
cutter.subset(font)
between = io.BytesIO()
font.save(between)
font = instancer.instantiateVariableFont(TTFont(between), {'wght': (400, 800)})
font.flavor = 'woff2'
font.save(OUT)
print(f'{OUT.name}: {OUT.stat().st_size} bytes')
