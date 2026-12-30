"""Readers that turn MusicXML and MIDI scores into one simple note list.

A note is a dict: start, dur (quarter notes), pitch (sounding MIDI number),
vel (0..1), art ('sus' | 'stac' | 'pizz' | 'trem') and slur (True when the note
continues a slur, so the player should not re-attack it).
"""
import re
import xml.etree.ElementTree as ET
from collections import defaultdict

STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
DYN = dict(pppp=.12, ppp=.18, pp=.27, p=.38, mp=.5, mf=.6, f=.75, ff=.9, fff=1, ffff=1,
           fp=.45, sfp=.45, sf=.85, sfz=.88, fz=.85, rf=.8, rfz=.8, sffz=.95)
ACCENT = {'sf', 'sfz', 'fz', 'rf', 'rfz', 'sffz', 'fp', 'sfp'}


def f(node, path, default=None):
    x = node.find(path)
    return default if x is None or x.text is None else x.text.strip()


def read_musicxml(path):
    root = ET.parse(path).getroot()
    names = {p.get('id'): f(p, 'part-name', '') for p in root.iter('score-part')}
    parts, bars, holds = [], [], set()
    for pi, part in enumerate(root.findall('part')):
        notes, dyn, wedges, words = [], [], [], []
        div, trans, pos, tsig = 1, 0, 0.0, (4, 4)
        slur_open, pizz = defaultdict(int), False
        tied = {}
        for mi, meas in enumerate(part.findall('measure')):
            mstart, cur, longest, last_start = pos, pos, pos, pos
            for el in meas:
                if el.tag == 'attributes':
                    div = float(f(el, 'divisions', div))
                    t = el.find('transpose')
                    if t is not None:
                        trans = int(float(f(t, 'chromatic', 0))) + 12 * int(float(f(t, 'octave-change', 0)))
                    if el.find('time/beats') is not None:
                        tsig = (int(f(el, 'time/beats')), int(f(el, 'time/beat-type')))
                elif el.tag == 'backup':
                    cur -= float(f(el, 'duration')) / div
                elif el.tag == 'forward':
                    cur += float(f(el, 'duration')) / div
                    longest = max(longest, cur)
                elif el.tag == 'direction':
                    at = cur + float(f(el, 'offset', 0)) / div
                    for d in el.iter('dynamics'):
                        for k in d:
                            if k.tag in DYN:
                                dyn.append((at, k.tag))
                    for w in el.iter('wedge'):
                        wedges.append((at, w.get('type')))
                    for w in el.iter('words'):
                        tx = (w.text or '').strip().lower()
                        if tx.startswith('pizz'):
                            pizz = True
                        elif tx.startswith('arco'):
                            pizz = False
                        elif tx.startswith('cresc') or tx.startswith('dim') or tx.startswith('decresc'):
                            words.append((at, 'crescendo' if tx.startswith('cresc') else 'diminuendo'))
                elif el.tag == 'note':
                    if el.find('grace') is not None or el.find('cue') is not None:
                        continue
                    d = float(f(el, 'duration', 0)) / div
                    if el.find('chord') is not None:
                        start = last_start
                    else:
                        start, last_start = cur, cur
                        cur += d
                        longest = max(longest, cur)
                    if el.find('notations/fermata') is not None:
                        holds.add(round(start, 3))
                    if el.find('rest') is not None or el.find('pitch') is None and el.find('unpitched') is None:
                        continue
                    if el.find('pitch') is not None:
                        p = STEP[f(el, 'pitch/step')] + int(float(f(el, 'pitch/alter', 0))) + 12 * (int(f(el, 'pitch/octave')) + 1) + trans
                    else:
                        p = 60
                    voice = f(el, 'voice', '1')
                    ties = {t.get('type') for t in el.findall('tie')}
                    if 'stop' in ties and (p, voice) in tied or 'stop' in ties and any(k[0] == p for k in tied):
                        key = (p, voice) if (p, voice) in tied else next(k for k in tied if k[0] == p)
                        n = tied.pop(key)
                        n['dur'] = start + d - n['start']
                        if 'start' in ties:
                            tied[(p, voice)] = n
                        continue
                    inside = slur_open[voice] > 0
                    for s in el.findall('notations/slur'):
                        if s.get('type') == 'start':
                            slur_open[voice] += 1
                        elif s.get('type') == 'stop':
                            slur_open[voice] = max(0, slur_open[voice] - 1)
                    art = el.find('notations/articulations')
                    stac = art is not None and (art.find('staccato') is not None or art.find('staccatissimo') is not None)
                    acc = art is not None and (art.find('accent') is not None or art.find('strong-accent') is not None)
                    n = dict(start=start, dur=d, pitch=p, art='pizz' if pizz else 'stac' if stac else 'sus',
                             slur=inside and not stac, acc=acc)
                    tr = el.find('notations/ornaments/tremolo')
                    if tr is not None and not pizz:
                        marks = int(tr.text or 3)
                        if marks >= 3:
                            n['art'] = 'trem'
                        else:
                            step = {1: .5, 2: .25}[marks]
                            count = max(1, round(d / step))
                            for k in range(count):
                                notes.append(dict(n, start=start + k * d / count, dur=d / count, slur=False))
                            continue
                    notes.append(n)
                    if 'start' in ties:
                        tied[(p, voice)] = n
            pos = longest
            if pi == 0:
                bars.append((mstart, pos - mstart, tsig))
            else:
                pos = bars[mi][0] + bars[mi][1]
        level_notes(notes, dyn, wedges, words)
        parts.append(dict(name=names.get(part.get('id'), ''), notes=notes))
    return dict(parts=parts, bars=bars, holds=sorted(holds))


def level_notes(notes, dyn, wedges, words):
    """Give every note a loudness from the printed dynamics and hairpins."""
    marks = sorted((a, k) for a, k in dyn)
    steady = [(a, DYN[k] if k not in ACCENT else None, k) for a, k in marks]
    pts, cur = [(-1e9, .6)], .6
    for a, v, k in steady:
        if v is None:
            if k in ('fp', 'sfp'):
                cur = .38
                pts.append((a + .25, cur))
            continue
        cur = v
        pts.append((a, v))
    spans, open_w = [], None
    for a, t in sorted(wedges):
        if t in ('crescendo', 'diminuendo'):
            open_w = (a, t)
        elif t == 'stop' and open_w:
            spans.append((open_w[0], a, open_w[1]))
            open_w = None
    for a, t in words:
        nxt = next((p[0] for p in pts if p[0] > a + .5), a + 16)
        spans.append((a, min(nxt, a + 32), t))

    def base(t):
        v = .6
        for a, x in pts:
            if a <= t + 1e-6:
                v = x
            else:
                break
        return v
    accents = {round(a, 2): DYN[k] for a, k in marks if k in ACCENT}
    for n in notes:
        v = base(n['start'])
        for a, b, t in spans:
            if a <= n['start'] < b + 1e-6 and b > a:
                after = base(b + .01)
                up = t == 'crescendo'
                goal = after if (after > v) == up and after != v else (min(1, v + .2) if up else max(.15, v - .2))
                v = v + (goal - v) * (n['start'] - a) / (b - a)
                break
        v = max(v, accents.get(round(n['start'], 2), 0))
        if n.pop('acc', False):
            v = min(1, v + .12)
        n['vel'] = v


def read_midi(path):
    import mido
    m = mido.MidiFile(path)
    tpb = m.ticks_per_beat
    parts, times = [], []
    for tr in m.tracks:
        t, prog, on, notes = 0, {}, {}, []
        for x in tr:
            t += x.time
            if x.type == 'time_signature':
                times.append((t / tpb, (x.numerator, x.denominator)))
            elif x.type == 'program_change':
                prog[x.channel] = x.program
            elif x.type == 'note_on' and x.velocity:
                on.setdefault((x.channel, x.note), []).append((t, x.velocity))
            elif x.type in ('note_off', 'note_on'):
                q = on.get((x.channel, x.note))
                if q:
                    s, v = q.pop(0)
                    g = prog.get(x.channel, 0)
                    notes.append(dict(start=s / tpb, dur=max(t - s, 1) / tpb, pitch=x.note, vel=v / 127, chan=x.channel,
                                      art='pizz' if g == 45 else 'trem' if g == 44 else 'sus', slur=False))
        notes.sort(key=lambda n: (n['start'], n['pitch']))
        last = -9
        prev_end = {}
        for n in notes:
            ends = [e for e in prev_end.values() if abs(e - n['start']) < .012]
            n['slur'] = bool(ends) and n['art'] == 'sus'
            prev_end = {k: v for k, v in prev_end.items() if v > n['start'] - .02}
            prev_end[n['pitch']] = n['start'] + n['dur']
        parts.append(dict(name=tr.name.strip(), notes=notes))
    end = max((n['start'] + n['dur'] for p in parts for n in p['notes']), default=0)
    times = sorted(set(times)) or [(0, (4, 4))]
    bars, pos, k, sig = [], 0.0, 0, (4, 4)
    while pos < end:
        while k < len(times) and times[k][0] <= pos + 1e-6:
            sig = times[k][1]
            k += 1
        ln = sig[0] * 4 / sig[1]
        if k < len(times) and pos + ln > times[k][0] + 1e-6:
            ln = times[k][0] - pos
        bars.append((pos, ln, sig))
        pos += ln
    return dict(parts=parts, bars=bars, holds=[])
