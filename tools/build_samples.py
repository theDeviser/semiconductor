"""Cuts, tunes, loops and compresses the orchestra into public/samples.

Usage: python3 tools/build_samples.py VSCO_DIR SFZ_DIR VCSL_DIR [instrument ...]
VSCO_DIR: a checkout of sgossner/VSCO-2-CE (master). SFZ_DIR: its SFZ branch,
which says what pitch each recording holds. VCSL_DIR: sgossner/VCSL. All CC0.

Each instrument becomes one .bin of MP3 clips back to back, plus an entry in
manifest.json: [offset, bytes, pitch, cents, layer, loopStart, loopEnd, gain].
Held notes get a crossfaded loop so that a conductor can hold them for ever.
"""
import io
import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'samples')
VSCO, SFZ, VCSL = sys.argv[1:4]

# instrument -> articulation -> (sfz file, kind, velocity layers to keep)
PLAN = {
    'vn': dict(sus='ViolinEnsSusVib', stac='ViolinEnsSpic', pizz='ViolinEnsPizz', trem='ViolinEnsTrem'),
    'va': dict(sus='ViolaEnsSusVib', stac='ViolaEnsSpic', pizz='ViolaEnsPizz', trem='ViolaEnsTrem'),
    'vc': dict(sus='CelloEnsSusVib', stac='CelloEnsSpic', pizz='CelloEnsPizz', trem='CelloEnsTrem'),
    'db': dict(sus='ContrabassSusVB', stac='ContrabassSpic', pizz='ContrabassPizz', trem='ContrabassTrem'),
    'svn': dict(sus='SViolinVib', stac='SViolinSpic', pizz='SViolinPizz', trem='SViolinTrem'),
    'fl': dict(sus='FluteSusVib', stac='FluteStac'),
    'picc': dict(sus='PiccoloSus', stac='PiccoloStac'),
    'ob': dict(sus='OboeSusVib', stac='OboeStac'),
    'cl': dict(sus='ClarinetSus', stac='ClarinetStac'),
    'bn': dict(sus='BassoonSus', stac='BassoonStac'),
    'hn': dict(sus='FHornSus', stac='FHornStac'),
    'tpt': dict(sus='TrumpetSus', stac='TrumpetStac'),
    'tbn': dict(sus='TromboneSus', stac='TromboneStac'),
    'tba': dict(sus='TubaSus', stac='TubaStac'),
    'harp': dict(sus='Harp'),
    'timp': dict(sus='Timpani', trem='TimpaniRolls'),
}


def regions(name):
    txt = open(os.path.join(SFZ, name + '.sfz'), encoding='latin1').read().replace('\r', '')
    txt = re.sub(r'//.*', '', txt)
    base = re.search(r'default_path=(.*)', txt)
    base = base.group(1).strip().replace('\\', '/') if base else ''
    out, group = [], {}
    for block in re.split(r'(?=<region>|<group>)', txt):
        kv = dict(re.findall(r'(\w+)=([^\n]*?)(?=\s+\w+=|\n|$)', block))
        if block.startswith('<group>'):
            group = kv
        elif block.startswith('<region>') and 'sample' in kv:
            kv = {**group, **kv}
            path = os.path.join(VSCO, base, kv['sample'].strip().replace('\\', '/'))
            out.append(dict(path=path, key=int(kv.get('pitch_keycenter', kv.get('key', 60))), lo=int(kv.get('lovel', 0)), hi=int(kv.get('hivel', 127)),
                            tune=float(kv.get('tune', 0))))
    return out


def load(path):
    x, sr = sf.read(path, always_2d=True)
    x = x.mean(axis=1)
    if sr != SR:
        g = np.gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g)
    return x - x.mean()


def envelope(x, win=441):
    k = len(x) // win
    return np.sqrt((x[:k * win].reshape(k, win) ** 2).mean(axis=1) + 1e-12)


def trim(x, pre=.004, gate=.06):
    e = envelope(x)
    on = int(np.argmax(e > e.max() * gate)) * 441
    return x[max(0, on - int(pre * SR)):]


def detune(x, key):
    """Cents between the recording and the note it claims to be."""
    f0 = 440 * 2 ** ((key - 69) / 12)
    seg = x[int(.25 * SR):int(min(len(x) / SR, 2.2) * SR)]
    if len(seg) < SR * .3:
        seg = x[int(.03 * SR):]
    n = 1 << 18
    if len(seg) < 4096:
        return 0.0, 0.0
    S = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n))
    fr = np.arange(len(S)) * SR / n
    best, score = 0.0, -1
    cents = np.arange(-70, 71, 1.0)
    tot = np.zeros(len(cents))
    for h in range(1, 9):
        c = f0 * h * 2 ** (cents / 1200)
        if c[-1] > 9000:
            break
        i = np.round(c / SR * n).astype(int)
        tot += np.log1p(S[i] / (np.median(S) + 1e-9)) / h ** .3
    k = int(np.argmax(np.convolve(tot, np.hanning(9), 'same')))
    return float(cents[k]), float(tot[k] / (tot.mean() + 1e-9))


def looped(x, longest=5.2):
    """Return the clip with a seamless loop baked in, and the loop points."""
    e = envelope(x, 2205)
    body = e > e.max() * .3
    end = (len(body) - int(np.argmax(body[::-1]))) * 2205
    end = min(end - int(.12 * SR), int(longest * SR))
    if end < .9 * SR:
        return x[:max(end, int(.3 * SR))], 0, 0
    start = int(min(max(.45 * SR, end * .3), 1.6 * SR))
    fade = int(min(.45 * SR, (end - start) * .4, start * .8))
    # level the body so that the loop does not pump
    env = np.interp(np.arange(len(x)), np.arange(len(e)) * 2205 + 1100, np.convolve(np.pad(e, 4, 'edge'), np.ones(9) / 9, 'valid'))
    ref = env[start:end].mean()
    gain = np.clip(ref / np.maximum(env, 1e-5), .4, 2.5)
    ramp = np.clip((np.arange(len(x)) - start * .4) / (start * .6), 0, 1)
    y = x * (1 + (gain - 1) * ramp)
    # line the two ends up
    win = y[start - fade:start]
    best, shift = -9, 0
    a = np.dot(win, win) + 1e-9
    for s in range(-900, 900, 3):
        w = y[end - fade + s:end + s]
        if len(w) < fade:
            continue
        c = np.dot(w, win) / np.sqrt(a * (np.dot(w, w) + 1e-9))
        if c > best:
            best, shift = c, s
    end += shift
    t = np.linspace(0, 1, fade)
    # correlated ends need a linear fade, uncorrelated ones an equal power fade
    p = .5 + .5 * max(0, best)
    fi, fo = t ** p, (1 - t) ** p
    y = y.copy()
    y[end - fade:end] = y[end - fade:end] * fo + y[start - fade:start] * fi
    tail = y[start:start + int(.12 * SR)]
    y = np.concatenate([y[:end], tail])
    return y, start / SR, end / SR


def mp3(x, rate):
    buf = io.BytesIO()
    sf.write(buf, (x * 32767).astype(np.int16), SR, format='WAV', subtype='PCM_16')
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', '-f', 'mp3', '-'], input=buf.getvalue(), capture_output=True)
    assert p.returncode == 0, p.stderr[-300:]
    return p.stdout


def clip(r, kind, layer):
    x = load(r['path'])
    x = trim(x)
    if kind == 'sus':
        y, a, b = looped(x)
    elif kind == 'stac':
        y, a, b = x[:int(.75 * SR)], 0, 0
    elif kind == 'pizz':
        y, a, b = x[:int(1.1 * SR)], 0, 0
    else:
        y, a, b = x[:int(2.6 * SR)], 0, 0
    if not b:
        k = min(len(y), int(.12 * SR))
        y = y.copy()
        y[-k:] *= np.linspace(1, 0, k) ** 2
    y = y.copy()
    y[:88] *= np.linspace(0, 1, 88)
    cents, sure = detune(y, r['key'])
    # even loudness: the engine, not the microphone, decides how loud a note is
    ref = np.sqrt((y[int(a * SR):int(b * SR)] ** 2).mean()) * 1.0 if b else np.sort(envelope(y))[-max(4, len(y) // 441 // 6):].mean()
    peak = np.abs(y).max()
    g = min(.11 / ref, .97 / peak) if b else min(.2 / ref, .97 / peak)
    return dict(y=y * g, key=r['key'], cents=cents if sure > 1.05 else 0, layer=layer, a=a, b=b, short=round((.11 if b else .2) / ref / g, 3), sure=sure, file=os.path.basename(r['path']))


def layers(regs):
    """Keep the softest and the loudest recorded layer of every pitch."""
    out = []
    by = {}
    for r in regs:
        by.setdefault(r['key'], []).append(r)
    for key, rs in sorted(by.items()):
        los = sorted({r['lo'] for r in rs})
        for r in rs:
            if r['lo'] == los[-1]:
                out.append((r, 1 if len(los) > 1 else 2))
            elif r['lo'] == los[0]:
                out.append((r, 0))
    return out


def pack(inst, clips, manifest, rates):
    with ThreadPoolExecutor(4) as ex:
        data = list(ex.map(lambda c: mp3(c['y'], rates.get(c['art'], '80k')), clips))
    # one file for each way of playing, so that a piece only fetches what it needs. Second takes of
    # the same note go into a file of their own, which can arrive after the music has begun
    entry, blobs, seen = {}, {}, set()
    for c, d in zip(clips, data):
        take = (c['art'], c['key'], c['layer'])
        name = c['art'] + ('.more' if take in seen else '')
        seen.add(take)
        blob = blobs.setdefault(name, bytearray())
        entry.setdefault(name, []).append([len(blob), len(d), c['key'], round(c['cents']), c['layer'], round(c['a'], 4), round(c['b'], 4), c['short']])
        blob += d
    for name, blob in blobs.items():
        open(os.path.join(OUT, f'{inst}.{name}.bin'), 'wb').write(blob)
    manifest[inst] = dict(bytes={name: len(b) for name, b in blobs.items()}, clips=entry)
    print(f"{inst:5} {len(clips):4} clips {sum(map(len, blobs.values())) / 1e6:5.2f} MB  worst tuning {max((abs(c['cents']) for c in clips), default=0):.0f} cents")


def one(args):
    r, kind, layer, art = args
    c = clip(r, kind, layer)
    c['art'] = art
    return c


UNPITCHED = {
    'cym': [('VSCO 1 Percussion/varMetal/Cymbals/clash', r'', 'hit')],
    'bd': [('Percussion', r'BDrumNewhit_v(3|5|7)', 'hit')],
    'tri': [('VSCO 1 Percussion/varMetal/triangle/1', r'hit_m[pf](?!.*mute)', 'hit')],
}


def harpsichord():
    d = os.path.join(VCSL, 'Chordophones/Zithers/Harpsichord, French/Sustains')
    step = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
    out = []
    for fn in sorted(os.listdir(d)):
        m = re.match(r'Harpsi2_Normal_([A-G])(#?)(-?\d)_rr1', fn)
        if m:
            out.append(dict(path=os.path.join(d, fn), key=step[m[1]] + bool(m[2]) + 12 * (int(m[3]) + 2)))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[4:])
    mf = os.path.join(OUT, 'manifest.json')
    manifest = json.load(open(mf)) if only and os.path.exists(mf) else {}
    for inst, arts in PLAN.items():
        if only and inst not in only:
            continue
        jobs = []
        for art, name in arts.items():
            kind = 'sus' if art in ('sus', 'trem') else art
            if inst in ('harp', 'timp') and art == 'sus':
                kind = 'ring'
            for r, layer in layers(regions(name)):
                jobs.append((r, kind, layer, art))
        with ThreadPoolExecutor(4) as ex:
            clips = list(ex.map(one, jobs))
        if inst == 'timp':
            for c in clips:
                c['cents'] = 0
        pack(inst, clips, manifest, dict(sus='64k', trem='56k', stac='64k', pizz='64k'))
    if not only or 'hpsi' in only:
        with ThreadPoolExecutor(4) as ex:
            clips = list(ex.map(one, [(r, 'ring', 2, 'sus') for r in harpsichord()]))
        pack('hpsi', clips, manifest, dict(sus='64k'))
    for inst, sets in UNPITCHED.items():
        if only and inst not in only:
            continue
        clips = []
        for d, pat, _ in sets:
            for fn in sorted(os.listdir(os.path.join(VSCO, d))):
                if fn.endswith('.wav') and re.search(pat, fn):
                    loud = 1 if re.search(r'ff|_v[5-7]|_f|mf', fn) else 0
                    c = clip(dict(path=os.path.join(VSCO, d, fn), key=60), 'ring', loud)
                    c.update(cents=0, art='sus')
                    clips.append(c)
        pack(inst, clips, manifest, dict(sus='80k'))
    json.dump(manifest, open(mf, 'w'), separators=(',', ':'))
    print('total %.1f MB' % (sum(sum(m['bytes'].values()) for m in manifest.values()) / 1e6))


if __name__ == '__main__':
    main()
