"""Cuts the music font down to the signs our score uses, and renames it as its licence asks.

Usage: python3 tools/build_notes_font.py bravura.otf
Bravura is by Steinberg, under the SIL Open Font License 1.1, which reserves its name for the original.
"""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

SIGNS = [0xE003, 0xE004, 0xE050, 0xE05C, 0xE062, 0xE069, *range(0xE080, 0xE08A), 0xE0A2, 0xE0A3, 0xE0A4, 0xE0A9, *range(0xE240, 0xE246), *range(0xE260, 0xE265),
         *range(0xE4E3, 0xE4E9), 0xE520, 0xE521, 0xE522, 0xE52A, 0xE52B, 0xE52C, 0xE52D, 0xE52F, 0xE530, 0xE4C0, 0xE4C1, 0xE1E7, 0xE4A2, 0xE222, 0xECA3, 0xECA5, 0xECA7, 0xECB7]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'notes', 'semiconductor-notes.woff')

font = TTFont(sys.argv[1])
o = subset.Options()
o.layout_features = []
o.name_IDs = [0, 1, 2, 4, 6, 13, 14]
o.notdef_outline = True
s = subset.Subsetter(o)
s.populate(unicodes=SIGNS)
s.subset(font)
for r in font['name'].names:
    if r.nameID in (1, 4):
        r.string = 'Semiconductor Notes'
    elif r.nameID == 6:
        r.string = 'SemiconductorNotes'
if 'CFF ' in font:
    cff = font['CFF '].cff
    cff.fontNames = ['SemiconductorNotes']
    cff.topDictIndex[0].FamilyName = cff.topDictIndex[0].FullName = 'Semiconductor Notes'
font.flavor = 'woff'
font.save(OUT)
print(os.path.getsize(OUT), 'bytes', len(font.getBestCmap()), 'signs', font['head'].unitsPerEm, 'units')
