"""Vidéos satisfaisantes : anneaux + balles (1080x1920, 60 i/s, son synchronisé).

pip install numpy opencv-python-headless pillow   (+ ffmpeg)
python generate.py [evasion|multiplication|orbites|elise|croissance ...] [--sim]
"""
import colorsys, math, subprocess, sys, wave
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS, SR = 1080, 1920, 60, 48000
CX, CY = W / 2, H / 2
OUT = Path(__file__).parent / "out"
PENTA = [0, 2, 4, 7, 9]
cv2.setNumThreads(1)


# ---------- dessin ----------
def hue(h, s=0.75, v=1.0):
    r, g, b = colorsys.hsv_to_rgb(h % 1, s, v)
    return (b * 255, g * 255, r * 255)


def mul(c, k):
    return tuple(float(x) * k for x in c)


def fp(x):
    return int(round(x * 16))


def disc(img, x, y, r, c, t=-1):
    if -200 < x < W + 200 and -200 < y < H + 200:
        cv2.circle(img, (fp(x), fp(y)), fp(max(r, 0.5)), c, t, cv2.LINE_AA, 4)


def arc(img, r, a0, a1, c, t):
    a = np.linspace(a0, a1, max(8, int(abs(a1 - a0) * r / 7)))
    p = np.stack([CX + r * np.cos(a), CY + r * np.sin(a)], 1)
    cv2.polylines(img, [np.round(p * 16).astype(np.int32)], False, c, t, cv2.LINE_AA, 4)


@lru_cache(None)
def text_mask(s, size):
    for name in ("DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"):
        try:
            f = ImageFont.truetype(name, size)
            break
        except OSError:
            f = ImageFont.load_default(size)
    l, t, r, b = f.getbbox(s)
    im = Image.new("L", (r - l + 4, b - t + 4))
    ImageDraw.Draw(im).text((2 - l, 2 - t), s, 255, font=f)
    return np.asarray(im)


def text(img, s, x, y, size, c):
    m = text_mask(s, size)
    h, w = m.shape
    x0, y0 = int(x - w / 2), int(y - h / 2)
    roi = img[y0:y0 + h, x0:x0 + w]
    layer = (m[..., None] / 255 * np.array(c)).astype(np.uint8)
    np.maximum(roi, layer, out=roi)


_y, _x = np.mgrid[0:H, 0:W]
_d = np.hypot(_x - CX, _y - CY) / 1100
_noise = np.random.default_rng(0).random((H, W, 1))
BG = (np.clip(1 - _d, 0, 1)[..., None] * np.array([34, 14, 20]) + 5 + _noise).astype(np.uint8)


def finish(img, bloom=0.9):
    s = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    g = cv2.addWeighted(cv2.GaussianBlur(s, (0, 0), 4), 0.6, cv2.GaussianBlur(s, (0, 0), 16), 0.7, 0)
    g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)
    return cv2.add(cv2.addWeighted(img, 1, g, bloom, 0), BG)


class Particles:
    def __init__(self, rng):
        self.rng, self.p = rng, np.zeros((0, 10))  # x y vx vy life max r b g r

    def add(self, x, y, vx, vy, color, life=1.0, size=4):
        n = len(x)
        L = self.rng.uniform(0.5, 1, n) * life
        c = np.tile(color, (n, 1))
        self.p = np.vstack([self.p, np.column_stack(
            [x, y, vx, vy, L, L, self.rng.uniform(0.4, 1, n) * size, c])])

    def ring(self, r, a0, a1, color, speed=260, n=None):
        n = n or int((a1 - a0) * r / 9)
        a = self.rng.uniform(a0, a1, n)
        s = self.rng.uniform(0.2, 1, n) * speed
        b = a + self.rng.normal(0, 0.6, n)
        self.add(CX + r * np.cos(a), CY + r * np.sin(a), np.cos(b) * s, np.sin(b) * s, color)

    def spark(self, x, y, color, n=10, speed=260):
        a = self.rng.uniform(0, 2 * np.pi, n)
        s = self.rng.uniform(0.2, 1, n) * speed
        self.add(np.full(n, x), np.full(n, y), np.cos(a) * s, np.sin(a) * s, color, 0.5, 3)

    def step(self, dt, g=500):
        p = self.p
        p[:, 3] += g * dt
        p[:, :2] += p[:, 2:4] * dt
        p[:, 4] -= dt
        self.p = p[p[:, 4] > 0]

    def draw(self, img):
        for x, y, _, _, l, m, r, *c in self.p:
            disc(img, x, y, r * (0.4 + 0.6 * l / m), mul(c, l / m))


# ---------- son ----------
def penta(i, base=57):
    return base + 12 * (i // 5) + PENTA[i % 5]


def tone(midi, dur=1.4):
    f = 440 * 2 ** ((midi - 69) / 12)
    t = np.arange(int(dur * SR)) / SR
    s = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d)
            for k, a, d in ((1, 1, 4), (2, .25, 6), (3.98, .18, 14), (0.5, .15, 5)) if f * k < 18000)
    return s * np.minimum(1, t / 0.003) * np.minimum(1, (dur - t) / 0.05)


tone = lru_cache(None)(tone)


@lru_cache(None)
def piano(midi, dur=2.2):
    f = 440 * 2 ** ((midi - 69) / 12)
    t = np.arange(int(dur * SR)) / SR
    d = 1.6 * 2 ** ((midi - 60) / 24)
    s = sum(np.sin(2 * np.pi * f * k * math.sqrt(1 + 0.0004 * k * k) * t) * np.exp(-t * d * (0.7 + 0.45 * k)) / k ** 1.5
            for k in range(1, 11) if f * k < 16000)
    return s * np.minimum(1, t / 0.003) * np.minimum(1, (dur - t) / 0.2)


def shatter(rng):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    x = np.diff(rng.normal(0, 1, n + 1)) * np.exp(-t * 14)
    return x * 0.35


def mix(events, dur, loop, path):
    """events : (temps, midi ou 'shatter', volume, pan -1..1)"""
    rng = np.random.default_rng(1)
    n = int(round(dur * SR))
    buf = np.zeros((n + 4 * SR, 2))
    for t, m, v, pan in events:
        s = shatter(rng) if m == "shatter" else piano(m[1]) if isinstance(m, tuple) else tone(m)
        i = int(t * SR)
        s = s[:max(0, len(buf) - i)]
        th = (np.clip(pan, -1, 1) * 0.7 + 1) * np.pi / 4
        buf[i:i + len(s), 0] += s * v * math.cos(th)
        buf[i:i + len(s), 1] += s * v * math.sin(th)
    k = int(1.8 * SR)  # réverbération
    size = 1 << (len(buf) + k).bit_length()
    for ch in range(2):
        ir = rng.normal(0, 1, k) * np.exp(-np.arange(k) / SR * 3.5)
        ir = np.convolve(ir, np.ones(6) / 6, "same")
        ir /= np.sqrt((ir ** 2).sum())
        wet = np.fft.irfft(np.fft.rfft(buf[:, ch], size) * np.fft.rfft(ir, size), size)[:len(buf)]
        buf[:, ch] += 0.22 * wet
    out = buf[:n].copy()
    if loop:
        out[:4 * SR] += buf[n:]
    else:
        out[-SR // 2:] *= np.linspace(1, 0, SR // 2)[:, None]
    out *= 0.9 / np.percentile(np.abs(out), 99.8)
    out = np.tanh(out) * 0.89
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((out * 32767).astype("<i2").tobytes())


# ---------- 1. évasion : la balle casse les anneaux un par un ----------
def evasion(ev, draw, seed=5, total=26):
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R0, GAP, r, G, SUB = 205, 26, 15, 900, 8
    GA = 0.62  # demi-ouverture
    rad = R0 + GAP * np.arange(total, dtype=float)
    rot = 0.35 * np.arange(total) + rng.uniform(0, 6)
    a = rng.uniform(0, 6.28)
    p, v = np.array([0.0, 0.0]), 620 * np.array([math.cos(a), math.sin(a)])
    E = 0.5 * v @ v
    k, f, bounces, trail, flash, end, last = 0, 0, 0, [], 0, None, -1
    while end is None or f < end:
        for s in range(SUB):
            dt = 1 / FPS / SUB
            t = f / FPS + s * dt
            rad += (R0 + GAP * (np.arange(total) - k) - rad) * dt * 5
            rot += 1.15 * dt
            v[1] += G * dt
            p += v * dt
            if k == total:
                continue
            d = math.hypot(*p)
            if d > rad[k] - r:
                ang = math.atan2(p[1], p[0])
                off = (ang - rot[k] + math.pi) % (2 * math.pi) - math.pi
                n = p / d
                if abs(off) < GA - 0.04:
                    if d > rad[k]:
                        c = hue(0.55 + k * 0.035)
                        fx.ring(rad[k], rot[k] + GA, rot[k] + 2 * math.pi - GA, c, 380)
                        ev.append((t, penta(k // 2 + 5), 0.9, p[0] / 500))
                        ev.append((t, penta(k // 2 + 7), 0.6, -p[0] / 500))
                        ev.append((t, "shatter", 0.5, 0))
                        k += 1
                        flash = 1
                        if k == total:
                            end = f + int(1.5 * FPS)
                            fx.spark(CX + p[0], CY + p[1], (255, 255, 255), 250, 900)
                            for j in range(6):
                                ev.append((t + j * 0.07, penta(5 + 2 * j), 0.7, j / 3 - 1))
                else:
                    if v @ n > 0:
                        v -= 2 * (v @ n) * n
                        if t - last > 0.05:
                            ev.append((t, penta([0, 2, 4, 3, 1, 5][bounces % 6], 57), 0.5, p[0] / 500))
                            fx.spark(CX + p[0] + n[0] * r, CY + p[1] + n[1] * r, hue(0.55 + k * 0.035), 8)
                            bounces += 1
                            last = t
                    p[:] = n * (rad[k] - r)
                    sp = math.sqrt(max(2 * (E + G * p[1]), 330 ** 2))
                    v *= sp / math.hypot(*v)
        fx.step(1 / FPS)
        flash *= 0.88
        trail = (trail + [p.copy()])[-26:]
        if draw:
            img = np.zeros((H, W, 3), np.uint8)
            if k < total:
                text(img, str(total - k), CX, CY, 150, mul((255, 255, 255), 0.16 + 0.4 * flash))
            for i in range(total - 1, k - 1, -1):
                al = np.clip((720 - rad[i]) / 220, 0, 1)
                if al > 0:
                    arc(img, rad[i], rot[i] + GA, rot[i] + 2 * math.pi - GA,
                        mul(hue(0.55 + i * 0.035), al), 8)
            lay = np.zeros_like(img)
            fx.draw(lay)
            for i, q in enumerate(trail):
                u = i / len(trail)
                disc(lay, CX + q[0], CY + q[1], r * (0.3 + 0.7 * u), mul(hue(0.55 + k * 0.035), u * 0.7))
            img = np.maximum(img, lay)
            disc(img, CX + p[0], CY + p[1], r, (255, 255, 255))
            fade = 1 if end is None else min(1, (end - f) / 30)
            yield finish(img, 0.9 + 0.5 * flash) if fade == 1 else cv2.convertScaleAbs(finish(img), alpha=fade)
        else:
            yield None
        f += 1


# ---------- 2. multiplication : chaque balle échappée en crée trois ----------
def multiplication(ev, draw, seed=2, cap=220, born=3, ga=0.40, spin=2.3, rot=3.6):
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R, r, G, GA, SUB = 470, 17, 800, ga, 6
    P, V, C, IN = np.zeros((1, 2)), np.array([[260.0, -200.0]]), np.array([0.5]), np.array([True])
    f, end, note, lastn, pulse, boom = 0, None, 0, -1, 0, 0
    while end is None or f < end:
        for s in range(SUB):
            dt = 1 / FPS / SUB
            t = f / FPS + s * dt
            rot += spin * dt
            V[:, 1] += G * dt
            P += V * dt
            if end is not None:
                continue
            ii = np.flatnonzero(IN)  # chocs balle-balle
            if len(ii) > 1:
                q = P[ii]
                D = q[:, None] - q[None]
                d2 = (D ** 2).sum(-1)
                a, b = np.nonzero(np.triu(d2 < (2 * r) ** 2, 1))
                for x, y in zip(ii[a], ii[b]):
                    n = P[x] - P[y]
                    l = math.hypot(*n) or 1e-6
                    n = n / l
                    if l < 2 * r:
                        P[x] += n * (r - l / 2)
                        P[y] -= n * (r - l / 2)
                        rel = (V[x] - V[y]) @ n
                        if rel < 0:
                            V[x] -= rel * n
                            V[y] += rel * n
            d = np.hypot(P[:, 0], P[:, 1])
            off = (np.arctan2(P[:, 1], P[:, 0]) - rot + np.pi) % (2 * np.pi) - np.pi
            gap = np.abs(off) < GA
            out = IN & gap & (d > R)
            hit = IN & ~gap & (d > R - r)
            for i in np.flatnonzero(hit):
                n = P[i] / d[i]
                vn = V[i] @ n
                P[i] = n * (R - r)
                if vn > 0:
                    V[i] -= 2 * vn * n
                    sp = math.hypot(*V[i])
                    V[i] *= np.clip(sp, 620, 1250) / sp
                    if vn > 150 and t - lastn > 0.07:
                        ev.append((t, penta(int(rng.integers(0, 8)), 57), 0.32, P[i, 0] / 500))
                        lastn = t
            if out.any():
                m = int(out.sum())
                IN[out] = False
                note += 1
                pulse = 1
                ev.append((t, penta(6 + note % 9), 0.8, 0.5))
                ev.append((t + 0.06, penta(8 + note % 9), 0.6, -0.5))
                ang = rng.uniform(0, 2 * np.pi, born * m)
                pos = np.column_stack([np.cos(ang), np.sin(ang)])
                P = np.vstack([P, pos * rng.uniform(5, 60, (born * m, 1))])
                V = np.vstack([V, pos * rng.uniform(250, 480, (born * m, 1))])
                C = np.r_[C, rng.uniform(0, 1, born * m)]
                IN = np.r_[IN, np.ones(born * m, bool)]
                fx.spark(CX, CY, (255, 255, 255), 14, 420)
            if IN.sum() >= cap:
                end = f + int(3 * FPS)
                boom = 1
                fx.ring(R, rot + GA, rot + 2 * np.pi - GA, (255, 255, 255), 900, 500)
                n = P / np.maximum(np.hypot(P[:, 0], P[:, 1]), 1)[:, None]
                V = np.where(IN[:, None], n * rng.uniform(500, 1500, (len(P), 1)), V)
                ev.append((t, "shatter", 1.2, 0))
                for j in range(8):
                    ev.append((t + j * 0.06, penta(2 * j), 0.8, j / 4 - 1))
        keep = P[:, 1] < H  # hors champ
        P, V, C, IN = P[keep], V[keep], C[keep], IN[keep]
        fx.step(1 / FPS)
        pulse *= 0.9
        boom *= 0.92
        if draw:
            img = np.zeros((H, W, 3), np.uint8)
            if end is None:
                arc(img, R + 5, rot + GA, rot + 2 * np.pi - GA, hue(f / 900, 0.6), 10)
                text(img, str(int(IN.sum())), CX, 260, int(150), mul((255, 255, 255), 0.65 + 0.35 * pulse))
            lay = np.zeros_like(img)
            fx.draw(lay)
            for q, w, c in zip(P, V, C):
                for j in range(6, 0, -1):
                    z = q - w * j * 0.008
                    disc(lay, CX + z[0], CY + z[1], r * (1 - j * 0.11), mul(hue(c), 0.5 * (1 - j / 7)))
            img = np.maximum(img, lay)
            for q, c in zip(P, C):
                disc(img, CX + q[0], CY + q[1], r, hue(c))
                disc(img, CX + q[0] - 5, CY + q[1] - 5, r * 0.28, (255, 255, 255))
            fade = 1 if end is None else min(1, (end - f) / 40)
            o = finish(img, 0.55 + 1.2 * boom)
            yield o if fade == 1 else cv2.convertScaleAbs(o, alpha=fade)
        else:
            yield None
        f += 1


# ---------- 3. orbites : polyrythme, boucle parfaite ----------
def orbites(ev, draw, n=14, dur=40, slow=12):
    rad = 100 + 29.5 * np.arange(n)
    laps = slow + (n - 1 - np.arange(n))  # tours entiers : tout se réaligne à la fin
    note = [penta(n - 1 - i, 52) for i in range(n)]
    for i in range(n):  # un son en haut et en bas
        for h in range(2 * laps[i]):
            ev.append((h * dur / (2 * laps[i]), note[i], 0.45, (i % 2 * 2 - 1) * i / n * 0.7))
    N = dur * FPS
    for f in range(N):
        if not draw:
            yield None
            continue
        img = np.zeros((H, W, 3), np.uint8)
        cv2.line(img, (int(CX), int(CY - rad[-1] - 45)), (int(CX), int(CY - rad[0] + 25)), (60, 60, 60), 3, cv2.LINE_AA)
        cv2.line(img, (int(CX), int(CY + rad[0] - 25)), (int(CX), int(CY + rad[-1] + 45)), (60, 60, 60), 3, cv2.LINE_AA)
        balls = []
        for i in range(n):
            ph = laps[i] * f / N
            since = (ph * 2 % 1) * dur / (2 * laps[i])
            fl = math.exp(-since * 5)
            c = hue(0.5 + 0.5 * i / n)
            arc(img, rad[i], 0, 2 * np.pi, mul(c, 0.2 + 0.8 * fl), 3 + int(round(3 * fl)))
            balls.append((i, ph * 2 * np.pi - np.pi / 2, fl, c))
        for i, a, fl, c in balls:
            for j in range(24, 0, -1):  # traînée
                b = a - j * 9 / rad[i]
                u = 1 - j / 25
                disc(img, CX + rad[i] * math.cos(b), CY + rad[i] * math.sin(b), 11 * u + 1, mul(c, 0.2 + 0.7 * u))
        for i, a, fl, c in balls:
            x, y = CX + rad[i] * math.cos(a), CY + rad[i] * math.sin(a)
            disc(img, x, y, 13 + 5 * fl, c)
            disc(img, x, y, 8 + 4 * fl, (255, 255, 255))
        yield finish(img, 0.9)


# ---------- 3 bis. orbites jouant la Lettre à Élise (Beethoven, domaine public) ----------
# une mesure = 6 doubles croches ; "." = silence ; main droite / main gauche
_A = ["E5 D#5 E5 B4 D5 C5 /", "A4 . . C4 E4 A4 / A2 E3 A3", "B4 . . E4 G#4 B4 / E2 E3 G#3",
      "C5 . . E4 E5 D#5 / A2 E3 A3", "E5 D#5 E5 B4 D5 C5 /", "A4 . . C4 E4 A4 / A2 E3 A3",
      "B4 . . E4 C5 B4 / E2 E3 G#3"]
_FIN, _SUITE = ["A4 . . . E5 D#5 / A2 E3 A3"], ["A4 . . B4 C5 D5 / A2 E3 A3"]
_B = ["E5 . . G4 F5 E5 / C3 G3 C4", "D5 . . F4 E5 D5 / G2 G3 B3", "C5 . . E4 D5 C5 / A2 E3 A3",
      "B4 . E4 E4 E5 E4 / E2 E3", ". E5 E6 D#5 E5 D#5 /", "E5 D#5 E5 D#5 E5 D#5 /"]
ELISE = _A + _FIN + _A + _SUITE + _B + _A + _FIN


def score(bars, unit, lead=2):
    """-> durée, [(temps, midi, main, nom)] ; lead = levée ramenée au début (boucle)"""
    names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    N, out = 6 * len(bars), []
    for b, bar in enumerate(bars):
        for hand, part in enumerate(bar.split("/")):
            for k, q in enumerate(part.split()):
                if q != ".":
                    out.append(((b * 6 + k + lead) % N * unit, names.index(q[:-1]) + 12 * (int(q[-1]) + 1), hand, q[:-1]))
    return N * unit, sorted(out)


def elise(ev, draw, unit=0.2):
    dur, notes = score(ELISE, unit)
    rings = {}
    for t, m, hand, q in notes:
        ev.append((t, ("piano", m), 0.4 if hand else 0.6, -0.35 if hand else 0.25))
        rings.setdefault((hand, q), []).append(t)
    # un anneau par note et par main ; les plus jouées au centre
    tracks = sorted(rings.values(), key=len, reverse=True)
    n, N = len(tracks), int(round(dur * FPS))
    rad = np.linspace(100, 484, n)
    tt = np.arange(-60, N) / FPS  # marge pour les traînées
    phase, since = [], []
    for ts in tracks:
        ts, c = np.array(ts), len(ts)
        gap = np.diff(np.r_[ts, ts[0] + dur])
        inc = np.ones(c)
        if c % 2:  # nombre pair de demi-tours : la boucle se referme
            inc[np.argmax(gap)] = 2
        sl = inc / gap
        prev = np.roll(sl, 1)
        m = 2 * sl * prev / (sl + prev)  # pentes monotones (Hermite)
        y = np.r_[0, np.cumsum(inc)[:-1]]
        u = (tt - ts[0]) % dur
        i = np.searchsorted(ts - ts[0], u + 1e-9, side="right") - 1
        x = (u - (ts - ts[0])[i]) / gap[i]
        g = gap[i]
        ph = (y[i] + inc[i] * (3 * x**2 - 2 * x**3) + g * m[i] * (x**3 - 2 * x**2 + x)
              + g * np.roll(m, -1)[i] * (x**3 - x**2))
        phase.append(np.unwrap(ph * np.pi) - np.pi / 2)
        since.append(x * g)
    for f in range(N):
        if not draw:
            yield None
            continue
        img = np.zeros((H, W, 3), np.uint8)
        for sg in (-1, 1):
            cv2.line(img, (int(CX), int(CY + sg * 75)), (int(CX), int(CY + sg * 525)), (60, 60, 60), 3, cv2.LINE_AA)
        balls = []
        for i in range(n):
            fl = math.exp(-since[i][f + 60] * 5)
            c = hue(0.5 + 0.5 * i / n)
            arc(img, rad[i], 0, 2 * np.pi, mul(c, 0.2 + 0.8 * fl), 3 + int(round(3 * fl)))
            balls.append((i, phase[i][f + 60], fl, c))
        for i, a, fl, c in balls:
            back = min(a - phase[i][f + 44], 2.2)
            L = max(1, int(back * rad[i] / 7))
            for j in range(L, 0, -1):
                u = 1 - j / (L + 1)
                b = a - back * j / L
                disc(img, CX + rad[i] * math.cos(b), CY + rad[i] * math.sin(b), 10 * u + 1, mul(c, 0.2 + 0.7 * u))
        for i, a, fl, c in balls:
            x, y = CX + rad[i] * math.cos(a), CY + rad[i] * math.sin(a)
            disc(img, x, y, 12 + 6 * fl, c)
            disc(img, x, y, 7 + 5 * fl, (255, 255, 255))
        yield finish(img, 0.9)
    elise.check = tracks, phase


# ---------- 4. croissance : la balle grossit à chaque rebond ----------
def croissance(ev, draw, seed=2, grow=7.0):
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R, r, G, SUB = 480, 20.0, 1000, 12
    p, v = np.array([-120.0, -200.0]), np.array([430.0, 0.0])
    E = 0.5 * v @ v - G * p[1]
    paint = np.zeros((H, W, 3), np.uint8)
    f, end, nb, last, flash = 0, None, 0, -1, 0
    while end is None or f < end:
        for s in range(SUB):
            if end is not None:
                break
            dt = 1 / FPS / SUB
            t = f / FPS + s * dt
            v[1] += G * dt
            p += v * dt
            d = math.hypot(*p)
            if d > R - r and v @ p > 0:
                n = p / d
                v -= 2 * (v @ n) * n
                r += grow
                nb += 1
                flash = 1
                p = n * max(R - r, 0)
                sp = math.sqrt(max(2 * (E + G * p[1]), 420 ** 2))
                v *= sp / math.hypot(*v)
                if t - last > 0.045:
                    ev.append((t, penta(min(nb // 5, 19), 50), 0.6, p[0] / 300))
                    last = t
                fx.spark(CX + n[0] * R, CY + n[1] * R, hue(f / 400), 14, 420)
                if r >= R - 4:
                    r, p = R - 4, p * 0
                    end = f + int(2.8 * FPS)
                    fx.ring(R, 0, 2 * np.pi, (255, 255, 255), 1000, 500)
                    ev.append((t, "shatter", 1.0, 0))
                    for j in range(8):
                        ev.append((t + j * 0.06, penta(2 * j + 2, 50), 0.8, j / 4 - 1))
            if draw and s % 3 == 0:
                c = hue((f + s / SUB) / 400)
                disc(paint, CX + p[0], CY + p[1], r, mul(c, 0.12))
                disc(paint, CX + p[0], CY + p[1], r - 2.5, mul(c, 0.62))
        fx.step(1 / FPS)
        flash *= 0.85
        if draw:
            img = paint.copy()
            c = hue(f / 400)
            disc(img, CX + p[0], CY + p[1], r, c)
            disc(img, CX + p[0], CY + p[1], r - 5, (255, 255, 255) if end is None else hue(f / 120, 0.6), 5)
            arc(img, R + 6, 0, 2 * np.pi, mul((255, 255, 255), 0.7 + 0.3 * flash), 10)
            lay = np.zeros_like(img)
            fx.draw(lay)
            fade = 1 if end is None else min(1, (end - f) / 40)
            o = finish(np.maximum(img, lay), 0.35 + 0.25 * flash)
            yield o if fade == 1 else cv2.convertScaleAbs(o, alpha=fade)
        else:
            yield None
        f += 1


VIDEOS = {"evasion": evasion, "multiplication": multiplication, "orbites": orbites, "elise": elise,
          "croissance": croissance}


def render(name):
    OUT.mkdir(exist_ok=True)
    ev, n = [], 0
    raw, wav, mp4 = OUT / f"{name}.tmp.mp4", OUT / f"{name}.wav", OUT / f"{name}.mp4"
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-maxrate", "9M", "-bufsize", "18M",
        "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        str(raw)], stdin=subprocess.PIPE)
    for frame in VIDEOS[name](ev, True):
        ff.stdin.write(frame.tobytes())
        n += 1
    ff.stdin.close()
    if ff.wait():
        raise SystemExit("ffmpeg a échoué")
    mix(ev, n / FPS, name in ("orbites", "elise"), wav)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-i", wav, "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", mp4], check=True)
    raw.unlink(); wav.unlink()
    print(name, f"{n / FPS:.1f}s", f"{mp4.stat().st_size / 1e6:.1f} Mo", flush=True)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--sim"] or list(VIDEOS)
    for a in args:
        if "--sim" in sys.argv:
            ev = []
            print(a, sum(1 for _ in VIDEOS[a](ev, False)) / FPS, "s", len(ev), "sons")
        else:
            render(a)
