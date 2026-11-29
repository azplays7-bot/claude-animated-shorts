# Original score + sound effects for "MrBeast origin story", synthesized here and timed to the narration words
# (../narration/words.json): a synth-pop groove, quiet lo-fi pads for the bedroom years, keyboard taps, clock ticks,
# counting ticks, chip blips, cash registers, falling bills, booms and crowd cheers.
# -14 LUFS integrated, true peak <= -1 dBTP, exactly 60.000 s.      python make_audio.py   -> mix.wav
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, fades, pan, st, place, widen, make_ir, convolve_st,
                 integrated, true_peak, read_wav, write_wav)
from scipy.ndimage import minimum_filter1d, uniform_filter1d

PD = os.path.join(HERE, "..")
DUR = 60.0
N = ns(DUR)
R = rng(2010)
nf = lambda m: 440.0 * 2 ** ((m - 69) / 12)
TM = json.load(open(os.path.join(PD, "narration", "timing.json")))
SENT = TM["sentences"]
SC = {int(k): v for k, v in TM["scenes"].items()}
WD = json.load(open(os.path.join(PD, "narration", "words.json")))
def W(text, n=0):
    hits = [w for w in WD if "".join(ch for ch in w["text"] if ch.isalnum()) == text]
    return hits[n]["start"]

# ============================================================== instruments
def env(n, a, d, s=0.0, r=0.0, hold=None):
    """ADSR-ish envelope over n samples (a, d, r in seconds)"""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    if r and hold is not None:
        e *= np.where(t < hold, 1.0, np.exp(-(t - hold) / r))
    return e

def saw(f, dur, detune=0.0):
    t = tt(dur); ph = (f * (1 + detune)) * t
    return 2 * (ph % 1) - 1

def pad(notes, dur, bright=1200, att=0.8):
    x = sum(saw(nf(m), dur, d) for m in notes for d in (-0.004, 0.0, 0.005)) / (3 * len(notes))
    x = lp(x, bright, 2) * env(len(x), att, 99, 1.0)
    return fades(x, 0.01, min(1.2, dur / 3))

def bass(m, dur, cut=420):
    x = 0.6 * saw(nf(m), dur) + 0.4 * np.sin(TAU * nf(m) * tt(dur))
    return lp(x, cut, 2) * env(len(x), 0.004, dur * 0.6, 0.35) * fades(np.ones(len(x)), 0.002, 0.03)

def kick(gain=1.0):
    t = tt(0.45); f = 45 + 85 * np.exp(-t / 0.035)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.16) + 0.25 * R.standard_normal(len(t)) * np.exp(-t / 0.004)
    return gain * x

def snare(gain=1.0):
    t = tt(0.3)
    x = bp(R.standard_normal(len(t)), 900, 7000) * np.exp(-t / 0.07) + 0.4 * np.sin(TAU * 190 * t) * np.exp(-t / 0.05)
    return gain * x

def hat(gain=1.0, open_=False):
    t = tt(0.25 if open_ else 0.06)
    return gain * hp(R.standard_normal(len(t)), 7000) * np.exp(-t / (0.08 if open_ else 0.018))

def tick(gain=1.0):
    t = tt(0.03)
    return gain * hp(R.standard_normal(len(t)), 3000) * np.exp(-t / 0.004)

def clink(gain=1.0, base=2600.0):
    t = tt(0.5)
    x = sum(a * np.sin(TAU * base * k * t + R.uniform(0, 6)) * np.exp(-t / d) for k, a, d in ((1, 1, 0.12), (1.47, 0.7, 0.09), (2.09, 0.5, 0.07), (2.76, 0.35, 0.05)))
    return gain * x * (1 - np.exp(-t / 0.0008))

def chime(notes, dur=1.6, gain=1.0):
    t = tt(dur)
    return gain * sum(np.sin(TAU * nf(m) * t) * np.exp(-t / 0.5) + 0.3 * np.sin(TAU * nf(m) * 2.01 * t) * np.exp(-t / 0.25) for m in notes) / len(notes)

def whoosh(dur=0.7, gain=1.0, up=True):
    n = ns(dur); t = np.arange(n) / SR; u = t / dur
    x = R.standard_normal(n)
    sweep = 400 * np.exp((u if up else 1 - u) * np.log(14))
    out = np.zeros(n); blk = 1024
    for i in range(0, n, blk):                          # time-varying band-pass, block-wise
        f = sweep[i]; out[i:i + blk] = bp(x[i:i + blk + 2048], f * 0.7, min(f * 1.6, 20000), 2)[: len(out[i:i + blk])]
    shape_ = np.sin(np.pi * u) ** 1.5
    return gain * widen(out * shape_, R, 9, 0.8)

def riser(dur, gain=1.0, m0=45):
    t = tt(dur); u = t / dur
    f = nf(m0) * 2 ** (u * 2)
    tone = np.sin(TAU * np.cumsum(f) / SR) + 0.5 * np.sin(TAU * np.cumsum(f * 1.5) / SR)
    noise = hp(R.standard_normal(len(t)), 2000) * u ** 2
    return gain * (0.6 * tone + 0.5 * noise) * u ** 2.2

def boom(gain=1.0, dur=2.5):
    t = tt(dur)
    x = np.sin(TAU * np.cumsum(38 + 50 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.7)
    x += 0.5 * lp(R.standard_normal(len(t)), 900) * np.exp(-t / 0.18)
    return gain * x

def paper(gain=1.0):
    t = tt(0.22)
    return gain * bp(R.standard_normal(len(t)), 1500, 7000) * np.sin(np.pi * np.minimum(t / 0.22, 1)) ** 2

def beep(f, dur=0.12, gain=1.0):
    t = tt(dur)
    return gain * np.sign(np.sin(TAU * f * t)) * 0.5 * fades(np.ones(len(t)), 0.002, 0.01)


def pluck(m, dur=0.35, gain=1.0):
    t = tt(dur); f = nf(m)
    x = (np.sin(TAU * f * t) + 0.35 * np.sin(TAU * 2 * f * t) + 0.12 * np.sin(TAU * 3 * f * t)) * np.exp(-t / 0.12)
    return gain * x * (1 - np.exp(-t / 0.002))

def bell(gain=1.0):
    t = tt(1.4)
    return gain * sum(a * np.sin(TAU * f * t) * np.exp(-t / d) for f, a, d in ((2093, 1, 0.5), (2637, 0.6, 0.4), (3136, 0.4, 0.3), (5274, 0.2, 0.15)))

def chaching(gain=1.0):
    t = tt(0.12); slam = lp(R.standard_normal(len(t)), 2500) * np.exp(-t / 0.02)
    out = np.zeros(ns(1.5)); out[: len(slam)] += 0.6 * slam
    b = bell(1.0); out[ns(0.12): ns(0.12) + len(b)] += b[: len(out) - ns(0.12)]
    return gain * out

def pop(gain=1.0, f0=500):
    t = tt(0.12)
    return gain * np.sin(TAU * np.cumsum(f0 + 900 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.04)

def ding(m=84, gain=1.0):
    return chime((m, m + 7), 0.9, gain)

def door_chime(gain=1.0):
    out = np.zeros(ns(1.6)); a = chime((76,), 1.2, 1.0); b = chime((72,), 1.2, 1.0)
    out[: len(a)] += a; out[ns(0.32): ns(0.32) + len(b)] += b[: len(out) - ns(0.32)]
    return gain * out

def crowd(dur, gain=1.0):
    n = ns(dur); x = np.zeros(n)
    for k in range(24):
        f = R.uniform(140, 320); t = tt(dur)
        voice = bp(R.standard_normal(n), f, f * 6) * (0.5 + 0.5 * np.sin(TAU * R.uniform(1.5, 4) * t + R.uniform(0, 6)))
        x += voice
    return gain * x / 24 * np.sin(np.pi * np.minimum(np.arange(n) / n, 1)) ** 0.5


def thud(gain=1.0):
    t = tt(0.25); return gain * (np.sin(TAU * np.cumsum(70 + 60 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.07) + 0.3 * lp(R.standard_normal(len(t)), 600) * np.exp(-t / 0.03))
def softpad(notes, dur, bright=1800, att=0.3):
    x = sum(saw(nf(m), dur, d) for m in notes for d in (-0.004, 0.0, 0.004)) / (3 * len(notes))
    return lp(x, bright, 2) * env(len(x), att, 99, 1.0) * fades(np.ones(len(x)), 0.01, min(1.0, dur / 3))
def piano(m, dur=0.6, gain=1.0):
    t = tt(dur); f = nf(m)
    x = sum(a * np.sin(TAU * f * k * (1 + 0.0004 * k * k) * t) * np.exp(-t / (d)) for k, a, d in ((1, 1, 0.5), (2, 0.45, 0.3), (3, 0.25, 0.2), (4, 0.12, 0.12)))
    return gain * x * (1 - np.exp(-t / 0.002))
def gavel(gain=1.0):
    t = tt(0.4); return gain * (np.sin(TAU * np.cumsum(300 + 250 * np.exp(-t / 0.01)) / SR) * np.exp(-t / 0.06) + 0.6 * bp(R.standard_normal(len(t)), 800, 5000) * np.exp(-t / 0.015))

# ============================================================== music: retro synth-pop, 108 BPM; minor for the fall
mus = np.zeros((2, N))
def m_place(x, t, g=1.0, p=0.0):
    place(mus, pan(x, p) if np.ndim(x) == 1 else x, t, g)
def stab(notes, dur, gain=1.0, bright=3200):
    x = sum(saw(nf(m), dur, d) for m in notes for d in (-0.005, 0.0, 0.006)) / (3 * len(notes))
    return gain * lp(x, bright, 2) * env(len(x), 0.005, 0.18, 0.2) * fades(np.ones(len(x)), 0.003, 0.05)
BPM = 116.0; B = 60 / BPM
MAJOR = [(36, (60, 64, 67)), (43, (59, 62, 67)), (45, (60, 64, 69)), (41, (60, 65, 69))]   # C G Am F
MINOR = [(45, (57, 60, 64)), (41, (57, 60, 65)), (43, (55, 59, 62)), (40, (56, 59, 64))]   # Am F G E
def groove(t0, t1, g=0.05, prog=MAJOR, drums=True, arp=True):
    k = 0; tb = t0
    while tb < t1 - 0.05:
        r_, ch = prog[(k // 4) % 4]
        if k % 4 == 0: m_place(softpad(ch, min(4 * B, t1 - tb), 2200, 0.05), tb, g * 0.45)
        for e in range(2):
            if tb + e * B / 2 < t1: m_place(bass(r_ + (12 if e else 0), 0.45 * B, 700), tb + e * B / 2, g * 0.9)
        if arp:
            for e in range(2):
                if tb + e * B / 2 < t1: m_place(pluck(ch[(k * 2 + e) % 3] + 12, 0.25, 0.8), tb + e * B / 2, g * 0.35, 0.35 * (1 if e else -1))
        if drums:
            if k % 2 == 0: m_place(kick(1.0), tb, g * 1.1)
            if k % 2 == 1: m_place(snare(1.0), tb, g * 0.8)
            for h in range(2):
                if tb + h * B / 2 < t1: m_place(hat(0.7, open_=h == 1), tb + h * B / 2, g * 0.35, 0.3)
        if k % 8 == 6: m_place(stab(ch, 0.3, 0.8), tb + 0.5 * B, g * 0.45, -0.2)
        tb += B; k += 1

# ============================================================== sound effects
fx = np.zeros((2, N))
def f_place(x, t, g=1.0, p=0.0):
    place(fx, pan(x, p) if np.ndim(x) == 1 else x, t, g)
def buzzer(gain=1.0):
    t = tt(0.45); x = np.sign(np.sin(TAU * 110 * t)) * 0.5 + np.sign(np.sin(TAU * 116 * t)) * 0.5
    return gain * lp(x, 1800) * fades(np.ones(len(t)), 0.005, 0.06)
def flick(gain=1.0):
    t = tt(0.1); return gain * hp(R.standard_normal(len(t)), 2000) * np.exp(-t / 0.01)
def powerdown(gain=1.0):
    t = tt(1.4); f = 180 * np.exp(-t / 0.5) + 30
    return gain * np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.6) * fades(np.ones(len(t)), 0.005, 0.2)
def rewind(dur, gain=1.0):
    t = tt(dur); f = 300 + 1400 * t / dur
    x = 0.5 * np.sin(TAU * np.cumsum(f) / SR) + 0.3 * bp(R.standard_normal(len(t)), 1500, 5000)
    return gain * x * fades(np.ones(len(t)), 0.05, 0.2)
def murmur(dur, gain=1.0):
    n = ns(dur); x = sum(bp(R.standard_normal(n), f, f * 4) for f in (200, 320, 480)) / 3
    return gain * widen(x * fades(np.ones(n), 0.5, 0.6), R, 7, 0.8)
def snicker(gain=1.0):
    out = np.zeros(ns(0.9))
    for k in range(4):
        t = tt(0.09); s = bp(R.standard_normal(len(t)), 700, 2400) * np.sin(np.pi * np.arange(len(t)) / len(t)) ** 2
        o = ns(k * 0.17); out[o:o + len(s)] += s
    return gain * out

S1, S2, S3, S4, S5, S6, S7 = (SC[k][0] for k in range(1, 8))
def blip(m, gain=1.0, dur=0.09):                       # square-wave chip blip
    t = tt(dur); return gain * np.sign(np.sin(TAU * nf(m) * t)) * 0.5 * fades(np.ones(len(t)), 0.002, 0.02)
def keys_(dur, gain=1.0):
    out = np.zeros(ns(dur)); k = 0.0
    while k < dur - 0.05: c = tick(1.0); o = ns(k); out[o:o + len(c)] += c[: len(out) - o]; k += R.uniform(0.07, 0.16)
    return gain * out
def boot(gain=1.0):
    return gain * np.concatenate([blip(72, 1, 0.08), blip(79, 1, 0.08), blip(84, 1, 0.14)])
def crash_fx(t0, g=1.0):
    f_place(boom(1.0, 1.6), t0, 0.07 * g); f_place(thud(1.0), t0, 0.08 * g)
    for k in range(16): f_place(clink(0.6, R.uniform(900, 1900)), t0 + 0.05 + abs(R.normal(0, 0.35)), 0.025 * g, R.uniform(-0.6, 0.6))
    for k in range(8): f_place(thud(0.7), t0 + 0.3 + k * 0.13 + R.uniform(0, 0.08), 0.04 * g, R.uniform(-0.4, 0.4))
def engine(dur, gain=1.0):
    t = tt(dur); f = 60 + 50 * (t / dur)
    return gain * lp(np.sign(np.sin(TAU * np.cumsum(f) / SR)) * 0.5 + 0.3 * R.standard_normal(len(t)), 900) * fades(np.ones(len(t)), 0.2, 0.05)
def cheer(dur, gain=1.0):
    n = ns(dur); x = crowd(dur, 1.0) + 0.6 * hp(R.standard_normal(n), 1500) * np.sin(np.pi * np.arange(n) / n) ** 0.8
    return gain * x
def ticks(t0, t1, g, rate0, rate1=None):
    rate1 = rate1 or rate0; k = t0
    while k < t1: u = (k - t0) / max(1e-3, t1 - t0); f_place(tick(1.0), k, g, R.uniform(-0.3, 0.3)); k += 1.0 / (rate0 + (rate1 - rate0) * u * u)
MOST1, FIVE2, THEN1 = W("MOST", 1), W("FIVE", 2), W("THEN", 1)
# 1. hook: a roaring arena, then a quiet bedroom
f_place(cheer(2.4, 0.045), 0.0); m_place(riser(1.2, 0.8), 0.0, 0.03); groove(0.0, W("STARTED") - 0.2, 0.055)
for k in range(10): f_place(ding(88 + (k % 3) * 4, 1.0), 0.15 + k * 0.17, 0.018, R.uniform(-0.5, 0.5))
m_place(softpad((57, 60, 64), S2 - W("STARTED"), 1500, 0.3), W("STARTED") - 0.2, 0.045); f_place(keys_(2.0, 0.03), W("STARTED"))
for k in range(3): f_place(blip(64 - 3 * k, 1.0, 0.14), W("WATCHED") + 0.1 + k * 0.2, 0.02)
f_place(ding(84, 0.05), W("MRBEAST"))
# 2. 2012: first video, gaming, a cheap setup, no views
groove(S2 - 0.1, S3, 0.045, drums=False); f_place(keys_(2.5, 0.03), S2 + 2.2); f_place(tick(1.0), W("UPLOADED") + 0.2, 0.05)
f_place(boot(0.04), W("MRBEAST6000")); f_place(chime((76, 79), 0.9, 0.04), W("GAMING"))
for k in range(4): f_place(blip(67 - 2 * k, 1.0, 0.16), W("ALMOST") + 0.15 + k * 0.22, 0.022)
# 3. five years: clock racing, then the low point
m_place(softpad((57, 60, 64), MOST1 - S3, 1300, 0.3), S3 - 0.1, 0.05); m_place(softpad((53, 57, 60), S4 - MOST1 + 0.3, 900, 0.3), MOST1 - 0.25, 0.05)
ticks(S3, MOST1 - 0.3, 0.03, 6, 12); f_place(keys_(2.5, 0.025), S3 + 0.4); f_place(thud(1.0), W("QUIT") + 0.1, 0.05)
# 4. January 2017: the ridiculous idea, counting to 100,000 for 40+ hours
groove(S4 - 0.1, S5, 0.045, arp=True, drums=False); f_place(ding(84, 0.05), W("2017")); f_place(chime((72, 76, 79, 84), 1.2, 0.05), W("RIDICULOUS"))
ticks(W("COUNTED"), S5 - 0.1, 0.03, 4, 22); m_place(riser(S5 - W("COUNTED"), 0.8), W("COUNTED"), 0.035)
# 5. five million views; he goes bigger
f_place(boom(1.0, 1.6), S5, 0.06); f_place(chaching(0.06), W("5MILLION") + 0.2); f_place(cheer(1.5, 0.03), W("5MILLION") + 0.3)
groove(S5, S6, 0.055); f_place(chaching(0.06), W("MONEY")); f_place(cheer(2.5, 0.045), W("MONEY") - 0.2)
for k in range(12): f_place(paper(1.0), W("MONEY") + k * 0.12, 0.03, R.uniform(-0.6, 0.6))
f_place(boom(1.0, 1.2), W("CHALLENGES"), 0.05)
# 6. June 2024: passing T-Series; 528 million today
groove(S6 - 0.1, S7, 0.055); m_place(riser(W("TSERIES") + 0.5 - W("PASSED") + 0.6, 0.8), W("PASSED") - 0.6, 0.04)
f_place(boom(1.0, 1.6), W("TSERIES") + 0.5, 0.06); f_place(cheer(3.0, 0.05), W("TSERIES") + 0.5)
ticks(W("TODAY"), W("528MILLION") + 0.3, 0.025, 10, 25); f_place(chaching(0.06), W("528MILLION") + 0.3); f_place(cheer(3.0, 0.045), W("528MILLION"))
# 7. never stopped uploading; five years of nobody; then the whole world
m_place(softpad((57, 60, 64), THEN1 - S7, 1400, 0.3), S7 - 0.1, 0.05); f_place(keys_(1.2, 0.03), S7 + 0.1)
for k in range(5): f_place(blip(72 + 2 * k, 1.0, 0.07), W("NEVER") + k * 0.25, 0.018)
f_place(ding(84, 0.05), FIVE2 - 0.3); ticks(FIVE2 - 0.25, THEN1 - 0.3, 0.025, 8, 14); m_place(riser(THEN1 - FIVE2 + 0.2, 0.8), FIVE2 - 0.2, 0.04)
f_place(boom(1.0, 2.0), THEN1 - 0.2, 0.07); f_place(cheer(60 - THEN1, 0.05), THEN1 - 0.2); groove(THEN1 - 0.2, 60.0, 0.058)
for k in range(16): f_place(paper(1.0), THEN1 + k * 0.15, 0.025, R.uniform(-0.6, 0.6))
f_place(chaching(0.06), W("WORLD") + 0.1)
m_place(stab((60, 64, 67, 72), 1.2, 0.9), 58.0, 0.05)
cuts = [W("STARTED") - 0.2, W("NOBODY") - 0.25, W("THIS") - 0.25, S2, W("MRBEAST6000") - 0.3, W("GAMING") - 0.25, S3, MOST1 - 0.25, S4, W("COUNTED") - 0.25, W("CAMERA") - 0.2, S5, W("BIGGER") - 0.25, S6, W("TODAY") - 0.3, S7, FIVE2 - 0.25, THEN1 - 0.2]
for c in cuts: f_place(whoosh(0.32, 0.05), c - 0.3 + 0.0)
mus += 0.15 * convolve_st(mus.mean(0), make_ir(1.4, 4, hf=1.1))
mus[:, ns(59.3):] *= np.linspace(1, 0.0, N - ns(59.3)) ** 1.5
fx += 0.10 * convolve_st(fx.mean(0), make_ir(0.9, 8, hf=1.1))
fx[:, ns(59.3):] *= np.linspace(1, 0.0, N - ns(59.3)) ** 1.5
# ============================================================== mix
v, vsr = read_wav(os.path.join(PD, "narration", "narration.wav"))
v = st(v)[:, :N]; v = np.pad(v, ((0, 0), (0, N - v.shape[1])))
speech = np.zeros(N)
for s_ in SENT: speech[ns(s_["start"]): ns(s_["end"])] = 1.0
duck = np.convolve(speech, np.ones(ns(0.15)) / ns(0.15), mode="same")
vI = integrated(v)
mus_d = mus * dbg(-7.0 * duck)[None, :]; mus_d *= dbg(vI - 16.0 - integrated(mus_d))   # light bed, voice forward
fx_d = fx * dbg(-3.0 * duck)[None, :]; fx_d *= dbg(vI - 12.0 - integrated(fx_d))
pre = v + mus_d + fx_d
def limit(x, ceil_db=-1.3, look=0.005):
    w = ns(look)
    g = np.minimum(1.0, dbg(ceil_db) / np.maximum(np.abs(x).max(0), 1e-9))
    g = minimum_filter1d(g, 2 * w + 1); g = uniform_filter1d(g, w + 1); g = minimum_filter1d(g, w + 1)
    return x * g[None, :]
G = -14.0 - integrated(pre)
for it in range(10):
    mix = limit(pre * dbg(G)); L = integrated(mix)
    if abs(L + 14.0) < 0.05: break
    G += -14.0 - L
mix *= np.minimum(1.0, dbg(-1.0 - true_peak(mix)))
mix = fades(mix, 0.005, 0.02)
write_wav(os.path.join(HERE, "mix.wav"), mix)
print(f"mix: {mix.shape[1] / SR:.3f} s, {integrated(mix):.2f} LUFS, true peak {true_peak(mix):.2f} dBTP")
for i, s_ in enumerate(SENT):
    a, b = ns(s_["start"]), ns(s_["end"])
    m = integrated(np.stack([v[0, a:b]] * 2)) - integrated(mus_d[:, a:b] + fx_d[:, a:b])
    if m < 7: print(f"  sentence {i + 1}: voice only {m:.1f} LU over the bed")
