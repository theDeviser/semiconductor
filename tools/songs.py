"""Two songs for special evenings, arranged here for the whole orchestra.

Usage: python3 tools/songs.py     (writes the two scores and puts them in the index)

Both tunes are free for everyone, India included. "Auld Lang Syne" is a Scottish dance tune from the 1700s, first printed
with today's words in 1799. "Happy Birthday" is "Good Morning to All", published in 1893: the last of its writers
died in 1946, and a United States court settled the last claim to it in 2016. Everything around the tunes was written for this project.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
KINDS = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'dim': (0, 3, 6, 9), 'sus': (0, 5, 7)}


def P(n):
    return 12 * (int(n[-1]) + 1) + STEP[n[0]] + n.count('#') - n[1:-1].count('b')


def chord(c):
    k = 2 if len(c) > 1 and c[1] in '#b' else 1
    root = (STEP[c[0]] + (c[1:k] == '#') - (c[1:k] == 'b')) % 12
    return root, [(root + x) % 12 for x in KINDS[c[k:]]]


def tune(text):
    """'C4 1, F4 1.5, - 2' -> [(pitch or None, length)]"""
    return [(None if a == '-' else P(a), float(b)) for a, b in (x.split() for x in text.split(','))]


def plan(text):
    """'F 4 | C7 3 Bb 1' -> [(chord, start, length)] from 0"""
    out, t = [], 0.0
    for w in text.replace('|', ' ').split():
        if w[0].isalpha():
            c = w
        else:
            out.append((c, t, float(w)))
            t += float(w)
    return out


class Band:
    def __init__(self):
        self.p = {}

    def put(self, inst, t, d, pitch, v, art='sus', slur=False):
        self.p.setdefault(inst, []).append(dict(start=t, dur=d, pitch=pitch, vel=v, art=art, slur=slur))

    def line(self, insts, t, notes, v, shift=0, art='sus', legato=True, swell=.10):
        """A tune, breathing in the middle of each phrase."""
        total = sum(d for _, d in notes)
        for inst in insts.split():
            at, first = t, True
            for p, d in notes:
                if p is not None:
                    long = d * (.5 if art == 'stac' else .97)
                    self.put(inst, at, long, p + shift, v * (1 - swell / 2 + swell * math.sin(math.pi * (at - t) / total)), art, legato and not first and art == 'sus')
                    first = False
                else:
                    first = True
                at += d

    def bass(self, insts, t, ch, v, lo=28, art='sus', beats=None, fifth=False):
        for inst in insts.split():
            low = lo + (12 if inst in ('vc', 'bn', 'tbn') else 0)
            for c, a, d in ch:
                r = low + (chord(c)[0] - low) % 12
                for k in range(int(d / beats) if beats else 1):
                    p = r if not (fifth and k % 2) else (r + 7 if r + 7 < low + 15 else r - 5)
                    self.put(inst, t + a + k * (beats or 0), (beats or d) * (.45 if art in ('stac', 'pizz') else .97), p, v, art)

    def pad(self, insts, t, ch, v, at, art='sus', beats=None, rest=0.0, off=()):
        """Held or repeated chords. `at` says where each player starts, and they move as little as they can."""
        last = dict(zip(insts.split(), (P(x) for x in at.split())))
        for c, a, d in ch:
            root, tones = chord(c)
            free = [x for x in tones[1:] + tones[:1]]
            for inst, was in list(last.items()):
                pick = min((p for p in range(was - 7, was + 8) if p % 12 in (free or tones)), key=lambda p: (abs(p - was), p))
                if pick % 12 in free:
                    free.remove(pick % 12)
                last[inst] = pick
                if beats:
                    for k in range(int(round(d / beats))):
                        pos = (a + k * beats) % rest if rest else 0
                        if rest and pos in off:
                            continue
                        self.put(inst, t + a + k * beats, beats * (.45 if art in ('stac', 'pizz') else .95), pick, v, art)
                else:
                    self.put(inst, t + a, d * .98, pick, v, art, a > 0 and art == 'sus')

    def ripple(self, inst, t, ch, v, lo, hi, step=.5, art='sus'):
        """Broken chords, up and down."""
        k = 0
        for c, a, d in ch:
            tones = [p for p in range(lo, hi + 1) if p % 12 in chord(c)[1]]
            loop = tones + tones[-2:0:-1]
            for i in range(int(round(d / step))):
                self.put(inst, t + a + i * step, step * .95, loop[k % len(loop)], v * (.9 + .1 * (i % 2 == 0)), art, k % 4 != 0 and art == 'sus')
                k += 1

    def hit(self, inst, v, *times, d=.5, pitch=60):
        for t in times:
            self.put(inst, t, d, pitch, v, 'sus' if d > .6 else 'stac')

    def roll(self, t, d, pitch, v0, v1, inst='timp'):
        n = int(d * 6)
        for i in range(n):
            self.put(inst, t + i * d / n, d / n, pitch, v0 + (v1 - v0) * i / n, 'stac')


def moved(ch, up):
    names = 'C C# D Eb E F F# G Ab A Bb B'.split()
    return [(names[(chord(c)[0] + up) % 12] + c[2 if len(c) > 1 and c[1] in '#b' else 1:], a, d) for c, a, d in ch]


def score(band, bars, beats, holds):
    return dict(parts=[dict(name=i, notes=sorted(n, key=lambda x: (x['start'], x['pitch']))) for i, n in band.p.items()],
                bars=[(b * beats, beats, (int(beats), 4)) for b in range(bars)], holds=holds, insts=list(band.p))


def auld():
    b = Band()
    A = tune('F4 1.5, F4 .5, F4 1, A4 1, G4 1.5, F4 .5, G4 1, A4 1, F4 1.5, F4 .5, A4 1, C5 1, D5 3, D5 1, C5 1.5, A4 .5, A4 1, F4 1, G4 1.5, F4 .5, G4 1, A4 1, F4 1.5, D4 .5, D4 1, C4 1, F4 3')
    B = tune('C5 1.5, A4 .5, A4 1, F4 1, G4 1.5, F4 .5, G4 1, D5 1, C5 1.5, A4 .5, A4 1, C5 1, D5 3, F5 1, C5 1.5, A4 .5, A4 1, F4 1, G4 1.5, F4 .5, G4 1, A4 1, F4 1.5, D4 .5, D4 1, C4 1, F4 3')
    a = plan('F 4 | C7 4 | F 2 F7 2 | Bb 4 | F 4 | Gm 2 C7 1 A7 1 | Dm 2 Bb 1 C7 1 | F 4')
    c = plan('F 4 | C7 3 Bb 1 | F 3 F7 1 | Bb 4 | F 2 Dm 2 | Gm 2 C7 1 A7 1 | Dm 2 Bb 1 C7 1 | F 4')
    counter = tune('C4 2, A3 2, Bb3 2, G3 1, F3 1, A3 2, C4 1, Eb4 1, D4 2, F4 1, D4 1, C4 2, A3 1, D4 1, Bb3 2, G3 1, C#4 1, D4 2, Bb3 2, A3 3, - 1')
    descant = tune('F5 2, A5 2, Bb5 2, G5 1, F5 1, A5 2, C6 1, Eb6 1, D6 2, Bb5 1, D6 1, A5 2, F5 1, A5 1, Bb5 2, E5 1, G5 1, F5 2, F5 1, E5 1, F5 3, - 1')
    at = lambda bar: (bar - 1) * 4.0
    pick = lambda insts, bar, n, v, shift=0: b.line(insts, at(bar) + 3, tune(n + ' 1'), v, shift)
    # far away: a horn remembers the tune
    intro = plan('F 4 | Bb 4 | F 4 | C7 4')
    b.pad('vn1 vn2 va', 0, intro, .20, 'C5 A4 F4', 'trem')
    b.bass('db', 0, intro, .20)
    b.line('hn', 0, tune('C4 1.5, A3 .5, A3 1, F3 1, D4 3, - 1, C4 1.5, A3 .5, A3 1, F3 1, G3 3, - 1'), .32)
    b.ripple('harp', 8, intro[2:], .30, P('F3'), P('C6'))
    # once, quietly, in the cellos
    pick('vc bn', 4, 'C4', .36, -12)
    b.line('vc bn', at(5), A, .38, -12)
    b.pad('va vn2', at(5), a, .24, 'C4 F4')
    b.bass('db', at(5), a, .28)
    b.pad('vn1', at(9), [(x, t - 16, d) for x, t, d in a if t >= 16], .22, 'C5')
    b.line('cl', at(8), tune('F4 1, G4 1, Bb4 1, - 1'), .28)
    b.line('cl', at(12), tune('A4 1, G4 1, F4 1'), .28)
    # the violins take it
    pick('vn1', 12, 'D5', .46)
    b.line('vn1', at(13), B, .50)
    b.pad('vn2 va', at(13), c, .36, 'A4 F4')
    b.line('vc', at(13), counter, .42)
    b.bass('db', at(13), c, .38)
    b.pad('hn cl', at(13), c, .28, 'F3 C4')
    b.ripple('harp', at(13), c, .32, P('F3'), P('F5'))
    # winds, over plucked strings
    pick('fl ob', 20, 'C5', .40, 0)
    b.line('fl', at(21), A, .44, 12)
    b.line('ob', at(21), A, .40)
    b.line('bn', at(21), counter, .30)
    b.pad('cl', at(21), a, .30, 'A4')
    b.pad('vn1 vn2 va', at(21), a, .30, 'C5 A4 F4', 'pizz', 1, 4, (0, 2))
    b.bass('vc db', at(21), a, .32, art='pizz')
    b.hit('tri', .26, *(at(k) for k in range(21, 29)))
    # everybody but the trumpets
    pick('vn1 vn2', 28, 'D5', .58)
    b.line('vn1', at(29), B, .64)
    b.line('vn2 ob', at(29), B, .54)
    b.line('hn', at(29), B, .52, -12)
    b.line('fl', at(29), descant, .52)
    b.line('vc', at(29), counter, .56)
    b.pad('va cl', at(29), c, .46, 'F4 C5')
    b.pad('tbn', at(29), c, .36, 'A3')
    b.bass('db bn', at(29), c, .52)
    b.hit('timp', .42, *(at(k) for k in (29, 32, 33, 36)), pitch=P('F2'), d=1)
    # ten, nine, eight...
    t = at(37)
    for k, n in enumerate('D4 E4 F#4 G4 A4 B4 C5 D5 E5 F#5'.split()):
        v = .34 + k * .05
        for inst, sh in (('vn1', 0), ('vn2', 0), ('va', -12), ('vc', -12)):
            b.put(inst, t + k, .45, P(n) + sh, v, 'pizz' if k < 6 else 'stac')
        b.put('timp', t + k, .5, P('D3'), v, 'stac')
        b.hit('tri', v, t + k)
        if k >= 4:
            b.put('hn', t + k, .5, P(n) - 12, v, 'stac')
        if k >= 7:
            b.put('tpt', t + k, .5, P(n), v, 'stac')
    b.roll(t + 6, 4, 60, .15, .6, 'cym')
    for inst, n in dict(vn1='F#5', vn2='C5', va='A4', vc='D3', db='D2', fl='A5', ob='F#5', cl='C5', bn='D3', hn='A3', tpt='D5', tbn='F#3', tba='D2').items():
        b.put(inst, t + 10, 1, P(n), .9)
    b.roll(t + 10, 1, P('D3'), .7, .9)
    # midnight, a step higher
    up, ca, cb = 2, moved(a, 2), moved(c, 2)
    pick('vn1 vn2 tpt ob', 39, 'D5', .86, up)
    for bar, mel, ch, v in ((40, B, cb, .88), (48, B, cb, .95)):
        s = at(bar)
        b.line('vn1', s, mel, v, up + (12 if bar == 48 else 0))
        b.line('vn2', s, mel, v * .9, up)
        b.line('tpt', s, mel, v * .84, up)
        b.line('ob cl', s, mel, v * .8, up)
        b.line('hn', s, counter, v * .86, up)
        b.line('vc', s, counter, v * .86, up)
        b.pad('va', s, ch, v * .8, 'G4', 'trem')
        b.pad('tbn', s, ch, v * .74, 'B3')
        b.bass('db tba bn', s, ch, v * .8)
        b.line('fl', s, descant, v * .8, up)
        if bar == 48:
            b.ripple('picc', s, ch, .62, P('D6'), P('B6'))
        b.ripple('harp', s, ch, .6, P('G3'), P('G5'))
        for k in range(8):
            r = P('G2') if ch[0][0][0] == 'G' and k in (0, 2, 4, 7) else P('D3') if k in (1, 5) else P('C3') if k == 3 else P('E3')
            b.put('timp', s + k * 4, 1, r, v * .8)
            b.hit('bd', v * .7, s + k * 4)
            b.hit('tri', .5, *(s + k * 4 + x for x in (0, 1, 2, 3)))
        b.hit('cym', v, s, s + 16, d=3)
        if bar == 40:
            pick('vn1 vn2 tpt ob', 47, 'D5', .9, up)
    # and one last chord, for as long as you like
    end = at(56)
    for inst, n in dict(vn1='G5', vn2='D5', va='B4', vc='G3', db='G2', fl='D6', picc='G6', ob='B5', cl='G5', bn='G2', hn='D4', tpt='G5', tbn='B3', tba='G2', harp='G4').items():
        b.put(inst, end, 4, P(n), .95)
    b.hit('cym', 1, end, d=4); b.hit('bd', .9, end); b.roll(end, 4, P('G2'), .8, .95)
    return score(b, 56, 4.0, [t + 10, end])


def birthday():
    b = Band()
    T = lambda s='F': tune('D4 1, C4 1, F4 1, E4 2, C4 .75, C4 .25, D4 1, C4 1, G4 1, F4 2, C4 .75, C4 .25, C5 1, A4 1, F4 1, E4 1, D4 1, Bb4 .75, Bb4 .25, A4 1, F4 1, G4 1, F4 2')
    minor = tune('Db4 1, C4 1, F4 1, E4 2, C4 .75, C4 .25, Db4 1, C4 1, G4 1, F4 2, C4 .75, C4 .25, C5 1, Ab4 1, F4 1, Eb4 1, Db4 1, Bb4 .75, Bb4 .25, Ab4 1, F4 1, G4 1, F4 2')
    h = plan('F 3 | C7 3 | C7 3 | F 3 | F 2 F7 1 | Bb 3 | F 2 C7 1 | F 3')
    m = plan('Fm 3 | C7 3 | C7 3 | Fm 3 | Fm 3 | Bbm 3 | Fm 2 C7 1 | Fm 3')
    under = tune('F4 1, A4 1, A4 1, G4 2, - 1, Bb4 1, G4 1, Bb4 1, A4 2, - 1, A4 1, F4 1, Eb4 1, D4 1, F4 1, D4 1, C4 1, A3 1, Bb3 1, A3 2, - 1')
    low = tune('F3 1, G3 1, A3 1, G3 1, Bb3 1, C4 1, E3 1, G3 1, C4 1, A3 1, G3 1, F3 1, A3 1, C4 1, Eb4 1, D4 1, C4 1, Bb3 1, C4 1, A3 1, Bb3 1, A3 2, - 1')
    at = lambda bar: (bar - 1) * 3.0
    pick = lambda insts, bar, v, shift=0: b.line(insts, at(bar) + 2, tune('C4 .75, C4 .25'), v, shift)

    def waltz(bar, ch, v, top='A4 F4 C4', insts='vn2 va hn', art='stac'):
        b.bass('db vc', at(bar), [(c, a, 1) for c, a, d in ch if a % 3 == 0], v, art='pizz')
        b.pad(insts, at(bar), ch, v * .8, top, art, 1, 3, (0,))

    # someone puts out the lights
    i = plan('F 3 | Dm 3 | Gm 3 | C7 3')
    b.ripple('harp', 0, i, .34, P('F4'), P('F6'))
    b.pad('cl fl', 0, i, .26, 'A4 F5')
    b.hit('tri', .3, 0, 3, 6, 9)
    # a clarinet comes in with the cake
    pick('cl', 4, .42)
    b.line('cl', at(5), T(), .46)
    waltz(5, h, .30, 'A4 F4', 'vn2 va', 'pizz')
    b.line('fl', at(8) + 0, tune('A5 .5, G5 .5, F5 .5, E5 .5, - 1'), .34)
    b.line('bn', at(12), tune('F3 .5, G3 .5, A3 .5, G3 .5, F3 1'), .34)
    # Vienna
    pick('vn1', 12, .56, 12)
    b.line('vn1', at(13), T(), .62, 12)
    b.line('ob', at(13), T(), .46)
    b.line('cl', at(13), under, .42)
    waltz(13, h, .48)
    b.ripple('fl', at(13), h, .36, P('C5'), P('C6'))
    b.hit('tri', .36, *(at(13) + k * 3 for k in range(8)))
    # an opera, for no good reason
    pick('bn vc', 20, .5)
    b.line('bn', at(21), minor, .62)
    b.line('vc', at(21), minor, .66)
    b.pad('vn1 vn2 va', at(21), m, .40, 'C5 Ab4 F4', 'trem')
    b.bass('db tba', at(21), m, .5)
    b.pad('tbn', at(21), m, .42, 'Ab3')
    b.hit('timp', .5, *(at(21) + x for x in (0, 3, 6, 9, 12, 15, 18, 21)), pitch=P('F2'), d=1)
    b.hit('cym', .5, at(26), d=2)
    # everyone on tiptoe
    pick('fl', 28, .4, 12)
    b.line('fl', at(29), T(), .42, 12, 'stac', False)
    b.line('picc', at(33), T()[12:], .38, 24, 'stac', False)
    b.line('ob', at(29), under, .34, 12, 'stac', False)
    waltz(29, h, .28, 'A4 F4', 'vn2 va', 'pizz')
    b.hit('tri', .3, *(at(29) + k * 3 + 2 for k in range(7)))
    # the brass remember it's a serious occasion
    pick('hn', 36, .5)
    b.line('hn', at(37), T(), .60)
    b.line('tpt', at(37), under, .42)
    b.pad('tbn', at(37), h, .46, 'A3')
    b.bass('tba', at(37), h, .46)
    b.bass('db', at(37), h, .38)
    b.line('vc', at(37), low, .42)
    # up a step, with a drum roll
    s = at(45)
    link = plan('D7 3 | D7 3')
    b.pad('vn1 vn2 va', s, link, .5, 'F#5 C5 A4', 'trem')
    b.pad('fl ob cl', s, link, .5, 'A5 F#5 C5')
    b.bass('db vc bn', s, link, .55)
    b.line('hn', s, tune('D4 1, D4 .5, D4 .5, F#4 1, A4 1, A4 .5, A4 .5'), .6, 0, 'stac', False)
    b.roll(s, 5, P('D3'), .3, .8)
    b.roll(s + 3, 2, 60, .2, .6, 'cym')
    g, up = moved(h, 2), 2
    b.line('vn1 vn2 tpt ob fl', s + 5, tune('C4 .75, C4 .25'), .85, up + 12)
    s = at(47)
    b.line('vn1 fl', s, T(), .92, up + 12)
    b.line('vn2 ob', s, T(), .84, up + 12)
    b.line('tpt', s, T(), .84, up)
    b.line('picc', s + 12, T()[12:], .7, up + 24)
    b.line('cl', s, under, .74, up)
    b.line('hn', s, under, .78, up - 0)
    b.line('vc bn', s, low, .8, up)
    b.pad('va', s, g, .74, 'B4', 'trem')
    b.pad('tbn', s, g, .72, 'B3')
    b.bass('db tba', s, g, .78)
    b.ripple('harp', s, g, .55, P('G3'), P('G5'))
    for k in range(8):
        b.put('timp', s + k * 3, 1, P('G2') if k in (0, 3, 4, 6, 7) else P('D3') if k in (1, 2) else P('C3'), .75)
        b.hit('bd', .6, s + k * 3); b.hit('tri', .5, s + k * 3 + 1, s + k * 3 + 2)
    b.hit('cym', .95, s, s + 12, s + 21, d=2)
    # three cheers
    e = at(55)
    chs = plan('G 1 C 1 D7 1 | G 3')
    for k, (ch, x, d) in enumerate(chs):
        for inst, n in dict(vn1='D6 E6 F#6 G6', vn2='B5 C6 C6 B5', va='G4 G4 A4 G4', vc='G3 C3 D3 G3', db='G2 C2 D2 G2', fl='D6 E6 F#6 G6', picc='G6 G6 A6 G6', ob='B5 C6 C6 D6', cl='G5 G5 F#5 B5', bn='G2 C3 D3 G2', hn='D4 E4 F#4 D4', tpt='G5 G5 A5 G5', tbn='B3 C4 C4 B3', tba='G2 C2 D2 G1').items():
            p = P(n.split()[k])
            b.put(inst, e + x, d if d > 1 else .6, p + (12 if inst in ('tba', 'db') and p < 28 else 0), .95, 'sus' if d > 1 else 'stac')
        b.put('timp', e + x, .8, P('G2') if ch == 'G' else P('D3') if ch == 'D7' else P('C3'), .9)
    b.hit('cym', 1, e, e + 3, d=3); b.hit('bd', .9, e, e + 3); b.roll(e + 3, 3, P('G2'), .8, .95)
    return score(b, 56, 3.0, [s + 12, e + 3])


OURS = 'Arranged for this project. The tune belongs to everyone'
SONGS = [
    dict(id='auldlangsyne', write=auld, composer='Scottish traditional', title='Auld Lang Syne', part='For New Year', year=1799, bpm=92, pulse=1, inbar=4, tonic='F', mode='major', mood='Homecoming',
         tempo=[(37, 1.0), (40, .96), (48, 1.0), (55, .86)], note='Starts far away. Then the players count down from ten, and hold. Midnight comes when you give it.', credit=OURS, licence='Tune in the public domain'),
    dict(id='happybirthday', write=birthday, composer='Mildred and Patty Hill', title='Happy Birthday', part='For somebody you like', year=1893, bpm=102, pulse=1, inbar=3, tonic='F', mode='major', mood='Cake',
         tempo=[(13, 1.04), (21, .9), (29, 1.02), (37, .92), (45, .92), (47, 1.0), (55, .9)], note='A clarinet, then Vienna, then an opera for no good reason. Hold the high note as long as the name needs.', credit=OURS, licence='Tune in the public domain'),
]

if __name__ == '__main__':
    from build_scores import OUT, build
    path = os.path.join(OUT, 'index.json')
    index = json.load(open(path))
    for spec in SONGS:
        meta = build(spec, '')
        index = [p for p in index if p['id'] != spec['id']] + [meta]
    json.dump(index, open(path, 'w'), indent=1, ensure_ascii=False)
