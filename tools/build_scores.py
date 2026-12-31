"""Builds public/scores/*.json from the source scores.

Usage: python3 tools/build_scores.py SRC_DIR
SRC_DIR holds the files named in PIECES (see tools/README.md for where each one
comes from). Every piece is cut to a few minutes and mapped to our instruments.
"""
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from scorelib import read_midi, read_musicxml  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'scores')

# printed part name -> our instrument
NAMES = [
    (r'piccolo', 'picc'), (r'fl.{1,3}te|flauto', 'fl'), (r'english horn', 'ob'), (r'oboe|haut|obo', 'ob'),
    (r'clar', 'cl'), (r'contrabassoon', 'cbn'), (r'bassoon|basson|fagott', 'bn'), (r'cornet', 'tpt'),
    (r'horn|^cor', 'hn'), (r'trumpet|trombe', 'tpt'), (r'trombone|euphonium', 'tbn'), (r'tuba', 'tba'),
    (r'timp|timb', 'timp'), (r'triangle', 'tri'), (r'crash|cymbal', 'cym'), (r'bass drum', 'bd'),
    (r'harpsichord', 'hpsi'), (r'marimba', 'harp'),
    (r'violin 1|violini?s? ?i\b|violini\b(?!i)', 'vn1'), (r'violin 2|violini?s? ?ii', 'vn2'), (r'violin 3', 'vn2'),
    (r'violas?|altos', 'va'), (r'contr[ae]b|double bass|violone', 'db'), (r'violoncell|cello', 'vc'),
]


def guess(name):
    n = name.replace('\x00', '').strip().lower()
    for pat, inst in NAMES:
        if re.search(pat, n):
            return inst
    return None


def by_name(S, overrides=None):
    out, seen = [], {}
    for i, p in enumerate(S['parts']):
        if not p['notes']:
            continue
        inst = (overrides or {}).get(i) or guess(p['name'])
        if inst in (None, 'skip'):
            print('   skipped part', i, repr(p['name']))
            continue
        out.append((inst, p['notes']))
        seen[inst] = seen.get(inst, 0) + 1
    return out


def cut(S, voices, spans, skip_at=()):
    """Keep only the bars in spans [(first, last), ...] and close the gaps."""
    bars, out, holds, at = [], [(i, []) for i, _ in voices], [], 0.0
    for a, b in spans:
        t0 = S['bars'][a - 1][0]
        t1 = S['bars'][b - 1][0] + S['bars'][b - 1][1]
        for p, ln, sig in S['bars'][a - 1:b]:
            bars.append((p - t0 + at, ln, sig))
        holds += [h - t0 + at for h in S['holds'] if t0 <= h < t1 - 1e-6]
        for k, (_, notes) in enumerate(voices):
            for n in notes:
                if t0 - 1e-6 <= n['start'] < t1 - 1e-6 and round(n['start'], 3) not in skip_at:
                    out[k][1].append(dict(n, start=n['start'] - t0 + at, dur=min(n['dur'], t1 - n['start'])))
        at += t1 - t0
    return bars, out, holds, at


def shape(voices, bars, levels):
    """Lay hand-written dynamics (bar, level) over a score that has none."""
    pts = [(bars[b - 1][0], v) for b, v in levels]
    for _, notes in voices:
        for n in notes:
            v = pts[0][1]
            for t, x in pts:
                if t <= n['start'] + 1e-6:
                    v = x
            n['vel'] = v


def stretch(voices, lo, hi):
    vs = [n['vel'] for _, ns in voices for n in ns]
    a, b = min(vs), max(vs)
    for _, ns in voices:
        for n in ns:
            n['vel'] = lo + (hi - lo) * (n['vel'] - a) / max(1e-6, b - a)


# ---- Grieg: orchestrated here from a CC0 reduction in six voices -------------
def king(S):
    P = [p['notes'] for p in S['parts']]
    B = [b[0] for b in S['bars']]
    out = {}

    def give(inst, src, a, b, shift=0, art=None, vel=None, only=None):
        lo, hi = B[a - 1], B[b - 1] + 4
        for n in P[src - 1]:
            if lo <= n['start'] < hi - 1e-6 and (only is None or only(n['start'] % 4)):
                m = dict(n, pitch=n['pitch'] + shift)
                if art:
                    m['art'] = art
                    m['slur'] = False
                out.setdefault(inst, []).append(m)

    give('hn', 3, 1, 1, -8 + 0)
    for a, b, k in ((2, 5, 'low'), (6, 9, 'bn'), (10, 13, 'low'), (14, 17, 'bn')):
        if k == 'low':
            give('vc', 5, a, b, -12, 'pizz')
            give('db', 5, a, b, -12, 'pizz')
        else:
            give('bn', 5, a, b, -12, 'stac')
            give('db', 6, a, b, -12, 'pizz')
    give('hn', 4, 2, 17)
    give('vn1', 4, 18, 25, 0, 'pizz')
    give('vn2', 4, 18, 25, -12 + 12, 'pizz')
    give('vc', 5, 18, 25, -12, 'pizz')
    give('bn', 6, 18, 25, 0, 'stac')
    give('db', 6, 18, 25, -12, 'pizz')
    give('vn1', 4, 26, 41, 0, 'stac')
    give('vn2', 4, 34, 41, -12, 'stac')
    give('ob', 5, 26, 41, 0, 'stac')
    give('cl', 5, 26, 41, 0, 'stac')
    give('va', 3, 26, 49, 0, 'stac')
    give('hn', 2, 26, 41, 0, 'stac')
    give('bn', 6, 26, 49, 0, 'stac')
    give('vc', 6, 26, 49, 0, 'stac')
    give('db', 6, 26, 49, -12, 'stac')
    give('vn1', 1, 42, 49, 0, 'stac')
    give('vn2', 4, 42, 49, 0, 'stac')
    give('ob', 1, 42, 49, 0, 'stac')
    give('fl', 2, 42, 49, 12, 'stac')
    give('cl', 5, 42, 49, 0, 'stac')
    give('hn', 3, 42, 49, 0, 'stac')
    give('vn1', 2, 50, 73, 0, 'stac')
    give('vn2', 3, 50, 73, 0, 'stac')
    give('va', 3, 50, 73, 0, 'stac')
    give('fl', 1, 50, 73, 0, 'stac')
    give('picc', 1, 58, 73, 0, 'stac')
    give('ob', 4, 50, 73, 0, 'stac')
    give('cl', 4, 50, 73, 0, 'stac')
    give('tpt', 3, 58, 73, 0, 'stac')
    give('hn', 5, 50, 73, 0, 'stac')
    give('tbn', 6, 50, 73, 0)
    give('bn', 6, 50, 73, 0, 'stac')
    give('tba', 6, 50, 73, -12)
    give('vc', 5, 50, 73, -12, 'stac')
    give('db', 6, 50, 73, -12)
    for inst, src, sh in (('fl', 1, 0), ('picc', 1, 0), ('ob', 2, 0), ('cl', 2, 0), ('vn1', 1, 0), ('vn2', 2, 0), ('va', 3, 0),
                          ('hn', 3, 0), ('hn', 4, 0), ('tpt', 3, 0), ('tbn', 5, 0), ('tba', 6, -12), ('bn', 6, 0), ('vc', 6, -12), ('db', 6, -12)):
        give(inst, src, 74, 86, sh)
        give(inst, src, 88, 88, sh)

    def hit(inst, bar, beats, pitch=60, art='sus', dur=.9):
        for q in beats:
            out.setdefault(inst, []).append(dict(start=B[bar - 1] + q, dur=dur, pitch=pitch, vel=.8, art=art, slur=False))
    for b in range(42, 50):
        hit('timp', b, (0, 2), 47)
    for b in range(50, 74):
        hit('timp', b, (0, 2), 47)
        hit('cym', b, (1, 3))
        hit('bd', b, (0, 2))
    for b in (74, 75, 78, 79, 82, 83):
        for i in ('timp', 'bd', 'cym'):
            hit(i, b, (0, 1), 47)
    for b in (76, 77, 80, 81):
        hit('tri', b, (1, 3))
    for b in (84, 85):
        for i in ('timp', 'bd', 'cym'):
            hit(i, b, (1, 2, 3) if b == 84 else (0, 1, 2, 3), 47)
    hit('timp', 87, (0,), 47, 'trem', 3.9)
    for i in ('timp', 'bd', 'cym'):
        hit(i, 88, (0, 1), 47)
    voices = sorted(out.items())
    lv = [(1, .3), (2, .3), (18, .36), (26, .46), (34, .54), (42, .66), (50, .82), (58, .9), (66, .96), (74, 1), (76, .75), (78, 1), (80, .75), (82, 1), (87, .8), (88, 1)]
    shape(voices, S['bars'], lv)
    return voices


def swan(S):
    m = {10: 'vn1', 11: 'vn2', 12: 'va', 13: 'vc', 9: 'bn', 24: 'harp', 25: 'harp'}
    return by_name(S, m)


def carmen(S):
    return by_name(S, {13: 'vn1', 14: 'vn2'})


def nwo(S):
    return by_name(S, {13: 'cym'})


OPENSCORE = 'OpenScore Orchestra, Mark Gotham and contributors'
MUTOPIA = 'Mutopia Project'
PDMX = 'PDMX, uploaded to MuseScore as public domain'

PIECES = [
    dict(id='beethoven5', src='b5.xml', composer='Ludwig van Beethoven', title='Symphony No. 5', part='First movement', year=1808,
         bpm=216, pulse=2, inbar=1, spans=[(1, 124), (248, 502)], tonic='C', mode='minor', mood='Stormy',
         note='Four notes everybody knows. Give the held ones room, then let it run.', credit=OPENSCORE, licence='CC0 1.0'),
    dict(id='ode', src='b9.xml', composer='Ludwig van Beethoven', title='Ode to Joy', part='Symphony No. 9, finale', year=1824,
         bpm=152, pulse=2, inbar=2, spans=[(93, 187)], tonic='D', mode='major', mood='Growing',
         note='It begins as a whisper in the basses and ends with everybody. Start small.', credit=OPENSCORE, licence='CC0 1.0', final=3),
    dict(id='allegretto', src='b7.xml', composer='Ludwig van Beethoven', title='Allegretto', part='Symphony No. 7, second movement', year=1813,
         bpm=72, pulse=1, inbar=2, spans=[(1, 98), (255, 276)], tonic='A', mode='minor', mood='Solemn',
         note='One steady step, repeated until it becomes enormous. The kindest place to begin.', credit=OPENSCORE, licence='CC0 1.0'),
    dict(id='brandenburg', src='bb3.xml', composer='Johann Sebastian Bach', title='Brandenburg Concerto No. 3', part='First movement', year=1721,
         bpm=92, pulse=1, inbar=4, spans=[(1, 46), (127, 137)], tonic='G', mode='major', mood='Bright',
         note='Three violins, three violas, three cellos, all in conversation. Lean toward whoever is talking.', credit=OPENSCORE, licence='CC0 1.0',
         levels=[(1, .7), (10, .55), (11, .7), (17, .55), (18, .7), (22, .55), (23, .7), (39, .5), (41, .75), (47, .85)]),
    dict(id='nachtmusik', src='ekn.midi', composer='Wolfgang Amadeus Mozart', title='Eine kleine Nachtmusik', part='First movement', year=1787,
         bpm=132, pulse=2, inbar=2, spans=[(1, 55), (76, 137)], tonic='G', mode='major', mood='Playful',
         note='Light hands: it is a serenade, not a march.', credit=MUTOPIA, licence='CC0 1.0', fit=(.36, .82),
         parts={1: 'vn1', 2: 'vn2', 3: 'va', 4: 'vc'}, bass_from='vc'),
    dict(id='figaro', src='figaro.mid', composer='Wolfgang Amadeus Mozart', title='The Marriage of Figaro', part='Overture', year=1786,
         bpm=280, pulse=4, inbar=1, spans=[(139, 294)], tonic='D', mode='major', mood='Mischief',
         note='A secret told very fast. Keep it tiny, then throw the doors open.', credit=PDMX, licence='CC0 1.0'),
    dict(id='williamtell', src='tell.mid', composer='Gioachino Rossini', title='William Tell', part='Overture, finale', year=1829,
         bpm=152, pulse=2, inbar=1, spans=[(226, 477)], tonic='E', mode='major', mood='Gallop',
         note='You are on the horse. Big arms.', credit=PDMX, licence='CC0 1.0', skip_at=(728.0,)),
    dict(id='carmen', src='carmen.mid', composer='Georges Bizet', title='Carmen', part='Prelude', year=1875,
         bpm=132, pulse=1, inbar=2, spans=[(1, 135)], tonic='A', mode='major', mood='Swagger', map=carmen,
         note='Cymbals, sunlight, a crowd. The middle tune wants shoulders.', credit=PDMX, licence='Public Domain Mark'),
    dict(id='swanlake', romantic=True, src='swan.mid', composer='Pyotr Ilyich Tchaikovsky', title='Swan Lake', part='Scene by the lake', year=1876,
         bpm=76, pulse=1, inbar=4, spans=[(1, 70)], tonic='B', mode='minor', mood='Longing', map=swan, shift=-1, tempo=[(26, 1.05), (38, 1.35), (48, 1.6), (52, 1.5), (60, 1.1)],
         note='One oboe over the water. Draw the line slowly and never quite stop.', credit=PDMX + ', rescored here from a band version', licence='CC0 1.0'),
    dict(id='newworld', src='newworld.mid', composer='Antonín Dvořák', title='New World Symphony', part='Finale', year=1893,
         bpm=152, pulse=2, inbar=2, spans=[(1, 60), (298, 348)], tonic='E', mode='minor', mood='Heroic', map=nwo, tempo=[(75, .82), (93, .72), (96, .9), (111, .7)],
         note='The brass have waited all night for this. Point at them.', credit=PDMX, licence='Public Domain Mark'),
    dict(id='hallelujah', src='hal.midi', composer='George Frideric Handel', title='Hallelujah', part='Messiah', year=1741,
         bpm=104, pulse=1, inbar=4, spans=[(1, 94)], tonic='D', mode='major', mood='Jubilant',
         parts={1: 'ob', 2: 'bn', 3: 'tpt', 4: 'timp', 5: 'vn1', 6: 'vn2', 7: 'va', 8: 'vc', 9: 'cl', 10: 'hn', 11: 'tbn', 12: 'tbn'}, bass_from='vc',
         note='The choir is played by clarinets, horns and trombones. Audiences traditionally stand.', credit=MUTOPIA, licence='CC0 1.0',
         tempo=[(93, .6)],
         levels=[(1, .6), (4, .8), (12, .65), (14, .85), (17, .65), (19, .85), (22, .7), (33, .42), (37, .85), (41, .7), (51, .6), (55, .66), (59, .74), (63, .82), (67, .9), (74, .8), (81, .95), (91, 1)]),
    dict(id='spring', src='spr.midi', composer='Antonio Vivaldi', title='Spring', part='The Four Seasons, first movement', year=1725,
         bpm=100, pulse=1, inbar=4, spans=[(1, 83)], tonic='E', mode='major', mood='Waking',
         parts={1: 'svn', 2: 'vn1', 3: 'vn2', 4: 'va', 5: 'vc'}, bass_from='vc',
         note='Birds, a stream, a passing storm, and the birds again. Follow the solo violin.', credit=MUTOPIA + ', reference 2010/02/08-301', licence='CC BY-SA 4.0',
         levels=[(1, .78), (4, .45), (7, .8), (11, .45), (14, .5), (28, .8), (32, .42), (42, .8), (45, .72), (57, .8), (60, .45), (67, .75), (71, .55), (77, .85), (80, .5)]),
    dict(id='mountainking', src='king.mid', composer='Edvard Grieg', title='In the Hall of the Mountain King', part='Peer Gynt', year=1875,
         bpm=112, pulse=1, inbar=4, spans=[(1, 88)], tonic='B', mode='minor', mood='Creeping', map=king,
         tempo=[(18, 1.08), (26, 1.16), (34, 1.28), (42, 1.42), (50, 1.55), (58, 1.68), (66, 1.8), (74, 1.8)],
         note='Tiptoe. Then faster. Then much too fast. Everyone should be laughing by the end.',
         credit='Orchestrated for this project from a CC0 reduction in PDMX', licence='CC0 1.0'),
]

ART = dict(sus=0, stac=1, pizz=2, trem=3)
GROUP = dict(vn1='high strings', vn2='high strings', svn='high strings', va='low strings', vc='low strings', db='low strings', fl='woodwinds', picc='woodwinds',
             ob='woodwinds', cl='woodwinds', bn='woodwinds', cbn='woodwinds', hn='brass', tpt='brass', tbn='brass', tba='brass',
             timp='percussion', cym='percussion', bd='percussion', tri='percussion', harp='harp', hpsi='low strings')


# Slips in the uploaded scores, found by setting the parts against each other: a player a step or a
# semitone away from everyone else's chord, or from their own line when the bar comes back.
# (bar, beat from 0, instrument, note written, note played)
FIXES = dict(
    carmen=[(94, .25, 'ob', 'C#5', 'C5'), (94, .25, 'cl', 'C#5', 'C5'), (107, 1, 'db', 'C#3', 'C3'),
            (116, 1, 'va', 'C#4', 'D4'), (116, 1, 'bn', 'C#3', 'D3'), (116, 1, 'bn', 'C#4', 'D4')]
           + [(b, t, 'bn', 'G#2', 'G2') for b in (131, 132) for t in (.5, 1.5)],
    williamtell=[(37, 1.5, 'ob', 'B4', 'D#5')]
                + [(b, 1.5, i, 'C#' + o, 'D#' + o) for b in (45, 145) for i, o in (('fl', '6'), ('vn2', '5'))]
                + [(49, 0, 'fl', 'B5', 'E6'), (49, .5, 'fl', 'E6', 'C#6'), (58, 0, 'cl', 'E4', 'D#4'), (58, 0, 'cl', 'G#4', 'F#4'),
                   (102, 0, 'va', 'D#3', 'E3'), (102, 0, 'va', 'A3', 'G#3'), (104, 0, 'va', 'F#3', 'E3'), (104, 0, 'va', 'A3', 'G#3'),
                   (133, 1, 'bn', 'A2', 'B2'), (133, 1, 'bn', 'A3', 'B3'), (149, 1, 'cl', 'E5', 'D#5'), (149, 1, 'cl', 'G#5', 'F#5'),
                   (236, 0, 'tbn', 'D#3', 'E3'), (236, 0, 'tbn', 'D#4', 'E4')],
    newworld=[(16, 2, 'tbn', 'G2', 'F#2'), (21, 0, 'tbn', 'C3', 'E3'), (22, 0, 'tbn', 'C3', 'E3'), (40, 2, 'fl', 'D6', 'C6'), (40, 2, 'ob', 'D5', 'C5'),
              (41, 0, 'bn', 'G3', 'A3'), (44, 0, 'fl', 'F#6', 'E6'), (44, 2, 'vn2', 'D5', 'E5'), (45, 0, 'vn2', 'D5', 'E5'), (45, 3, 'cl', 'G4', 'F#4'),
              (47, 0, 'vn1', 'D5', 'E5'), (47, 2, 'vn2', 'D5', 'E5'), (48, 1, 'fl', 'G5', 'A5'), (61, 3, 'hn', 'F4', 'F#4'), (92, 0, 'vc', 'B2', 'A2')],
)


def pitch(name):
    return 12 * (int(name[-1]) + 1) + 'C C# D D# E F F# G G# A A# B'.split().index(name[:-1])


def mend(parts, bars, fixes):
    for bar, beat, inst, wrong, right in fixes:
        at = round((bars[bar - 1][0] + beat) * 1000)
        rows = next(p['notes'] for p in parts if p['inst'] == inst)
        hit = [r for r in rows if abs(r[0] - at) < 5 and r[2] == pitch(wrong)]
        if not hit:
            raise SystemExit(f'nothing to mend: bar {bar} beat {beat} {inst} {wrong}')
        for r in hit:
            r[2] = pitch(right)
            for x in [x for x in rows if x is not r and x[0] == r[0] and x[2] == r[2]]:
                rows.remove(x)
        rows.sort()


def build(spec, src):
    if 'write' in spec:  # arranged here, see songs.py
        S = spec['write']()
        spec = dict(spec, src='', parts=dict(enumerate(S['insts'])), spans=[(1, len(S['bars']))])
    else:
        path = os.path.join(src, spec['src'])
        S = read_musicxml(path) if path.endswith('.xml') else read_midi(path)
    if 'map' in spec:
        voices = spec['map'](S)
    elif 'parts' in spec:
        voices = [(spec['parts'][i], p['notes']) for i, p in enumerate(S['parts']) if i in spec['parts'] and p['notes']]
    else:
        voices = by_name(S)
    if spec.get('bass_from'):
        voices.append(('db', [dict(n, pitch=n['pitch'] - 12 if n['pitch'] - 12 >= 28 else n['pitch']) for i, ns in voices if i == spec['bass_from'] for n in ns]))
    if spec['src'] == 'spr.midi':  # the soloist doubles the first violins in every tutti
        pass
    bars, voices, holds, length = cut(S, voices, spec['spans'], spec.get('skip_at', ()))
    if spec.get('levels'):
        shape(voices, bars, spec['levels'])
    if spec.get('fit'):
        stretch(voices, *spec['fit'])
    if spec.get('final'):  # end on a held chord
        end = bars[-1][0] + spec['final'] - 1
        for _, ns in voices:
            ns[:] = [n for n in ns if n['start'] < end + 1e-6]
            for n in ns:
                if n['start'] <= end < n['start'] + n['dur'] + .2 and n['start'] > end - 2.1:
                    n['dur'] = end + 4 - n['start']
        holds.append(end)
        length = end + 4
    merged = {}
    for inst, ns in voices:
        inst = 'bn' if inst == 'cbn' else inst
        merged.setdefault(inst, []).append(ns)
    parts = []
    for inst, desks in merged.items():
        seen, rows = {}, []
        for d, ns in enumerate(desks):
            for n in ns:
                key = (round(n['start'] * 1000), n['pitch'])
                if key in seen:
                    r = seen[key]
                    r[1] = max(r[1], round(n['dur'] * 1000))
                    r[5] = 9
                    continue
                art = ART[n['art']]
                r = [key[0], max(20, round(n['dur'] * 1000)), n['pitch'] + spec.get('shift', 0) if inst not in ('cym', 'bd', 'tri') else 60,
                     round(max(.12, min(1, n['vel'])) * 100), art + (8 if n.get('slur') and art == 0 else 0), min(d, 3)]
                seen[key] = r
                rows.append(r)
        rows.sort()
        parts.append(dict(inst=inst, notes=rows))
    parts = [p for p in parts if p['notes']]
    parts.sort(key=lambda p: list(GROUP).index(p['inst']))
    mend(parts, bars, FIXES.get(spec['id'], ()))
    pulse = spec['pulse']
    # entries worth cueing: a group that comes back after a real silence
    cues = []
    for g in dict.fromkeys(GROUP.values()):
        starts = sorted((r[0], r[0] + r[1]) for p in parts if GROUP[p['inst']] == g for r in p['notes'])
        quiet = -1e9 if not starts else -8000 * pulse
        for a, b in starts:
            if a - quiet >= 6000 * pulse and a > 0:
                cues.append([a, g])
            quiet = max(quiet, b)
    cues.sort()
    tempo = [[0, 1]] + [[round(bars[b - 1][0] * 1000), f] for b, f in spec.get('tempo', [])]
    holds = sorted({round(h * 1000) for h in holds})
    holds = [h for i, h in enumerate(holds) if i == 0 or h - holds[i - 1] > 900]
    meta = {k: spec[k] for k in ('id', 'composer', 'title', 'part', 'year', 'bpm', 'pulse', 'inbar', 'tonic', 'mode', 'mood', 'note', 'credit', 'licence')}
    if spec.get('romantic'):
        meta['romantic'] = True
    secs = 0
    for i, (t, f) in enumerate(tempo):
        e = tempo[i + 1][0] if i + 1 < len(tempo) else length * 1000
        secs += (e - t) / 1000 * 60 / (spec['bpm'] * f)
    meta['seconds'] = round(secs)
    data = dict(meta, length=round(length * 1000), bars=[[round(b[0] * 1000), b[2][0], b[2][1]] for b in bars], tempo=tempo, holds=holds, cues=cues, parts=parts)
    json.dump(data, open(os.path.join(OUT, spec['id'] + '.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f"{spec['id']:13} {secs / 60:4.1f} min  {sum(len(p['notes']) for p in parts):6} notes  {len(bars)} bars  holds {len(holds)} cues {len(cues)}  " +
          ' '.join(f"{p['inst']}:{len(p['notes'])}" for p in parts))
    return meta


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    from songs import SONGS
    index = [build(s, sys.argv[1]) for s in PIECES + SONGS]
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), indent=1, ensure_ascii=False)
