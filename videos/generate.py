"""Vidéos satisfaisantes : anneaux + balles (1080x1920, 60 i/s, son synchronisé).

pip install numpy opencv-python-headless pillow   (+ ffmpeg)
python generate.py [chaine|duel|evasion|multiplication|orbites|elise|croissance ...] [--sim]
"""
import colorsys, math, subprocess, sys, wave
from functools import lru_cache
from multiprocessing import Pool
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
def text_mask(s, size, font=None):
    for name in (*([font] if font else []), "DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"):
        try:
            f = ImageFont.truetype(name, size)
            break
        except OSError:
            f = ImageFont.load_default(size)
    l, t, r, b = f.getbbox(s)
    im = Image.new("L", (r - l + 4, b - t + 4))
    ImageDraw.Draw(im).text((2 - l, 2 - t), s, 255, font=f)
    return np.asarray(im)


def text(img, s, x, y, size, c, font=None):
    m = text_mask(s, size, font)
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
        s = m if isinstance(m, np.ndarray) else shatter(rng) if m == "shatter" else piano(m[1]) if isinstance(m, tuple) else tone(m)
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


# ---------- bruitages d'évasion ----------
def _t(d):
    return np.arange(int(d * SR)) / SR


def sweep(f0, f1, k, d):
    """sinus qui glisse de f0 à f1"""
    t = _t(d)
    return np.sin(2 * np.pi * (f1 * t + (f0 - f1) * (1 - np.exp(-t * k)) / k)), t


@lru_cache(None)
def s_bounce(midi):
    """bille sur bois : note de kalimba + clic + petit corps grave"""
    f = 440 * 2 ** ((midi - 69) / 12)
    t = _t(1.1)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + 0.3 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 11)
    x += 0.22 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 45)
    b, _ = sweep(260, 95, 60, 1.1)
    return (x + 0.7 * b * np.exp(-t * 32)) * np.minimum(1, t / 0.0015) * np.minimum(1, (1.1 - t) / 0.05)


@lru_cache(None)
def s_glass(midi, seed, n=26, d=1.0, spread=0.16):
    """pluie d'éclats de verre accordés sur la gamme"""
    r = np.random.default_rng(seed)
    t, x = _t(d), np.zeros(int(d * SR))
    for _ in range(n):
        f = 440 * 2 ** ((midi - 69 + 12 * r.integers(2, 4) + PENTA[r.integers(5)] + r.normal(0, 0.12)) / 12)
        while f > 9000:
            f /= 2
        i = int(min(r.exponential(spread), d * 0.7) * SR)
        u = t[:len(t) - i]
        x[i:] += r.uniform(0.3, 1) * math.exp(-i / SR * 3) * np.sin(2 * np.pi * f * u) * np.exp(-u * r.uniform(14, 34)) * np.minimum(1, u / 0.001)
    return x / math.sqrt(n) * np.minimum(1, (d - t) / 0.1)


@lru_cache(None)
def s_pop(midi):
    """« pop » de bulle + coup de grosse caisse"""
    f = 440 * 2 ** ((midi - 69) / 12)
    x, t = sweep(f * 0.55, f * 1.5, 45, 0.5)
    k, _ = sweep(170, 48, 32, 0.5)
    crack = np.random.default_rng(midi).normal(0, 1, len(t)) * np.exp(-t * 170)
    return (0.55 * x * np.exp(-t * 26) + 1.0 * k * np.exp(-t * 11) + 0.16 * crack) * np.minimum(1, t / 0.0015) * np.minimum(1, (0.5 - t) / 0.05)


def s_riser(d=1.3):
    """aspiration juste avant le dernier anneau"""
    t = _t(d)
    n = np.random.default_rng(4).normal(0, 1, len(t))
    n = n - np.convolve(n, np.ones(24) / 24, "same")
    f = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (2 * t / d)) / SR)
    return (0.3 * n + 0.22 * f) * (t / d) ** 3 * np.minimum(1, (d - t) / 0.01)


def s_boom():
    x, t = sweep(130, 34, 9, 2.4)
    n = np.convolve(np.random.default_rng(5).normal(0, 1, len(t)), np.ones(10) / 10, "same")
    return (1.5 * x * np.exp(-t * 2.2) + 0.9 * n * np.exp(-t * 5)) * np.minimum(1, t / 0.002) * np.minimum(1, (2.4 - t) / 0.3)


# ---------- 1. évasion : la balle casse les anneaux un par un ----------
def evasion(ev, draw, seed=49, total=50, ga=0.62, twist=0.36):
    """draw : False, True ou un range d'images à dessiner (rendu parallèle)"""
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R0, GAP, r, G, SUB, GA = 205, 17, 16, 900, 8, ga
    rad = R0 + GAP * np.arange(total, dtype=float)
    rot = twist * np.arange(total) + rng.uniform(0, 6)
    a = rng.uniform(0, 6.28)
    p, v = np.array([0.0, 0.0]), 620 * np.array([math.cos(a), math.sin(a)])
    E = 0.5 * v @ v
    k, f, bounces, trail, end, last = 0, 0, 0, [], None, -1
    flash, shake, lit, combo, lastb = 0, 0, 0, 0, -9
    waves, shards, hits = [], [], []  # ondes de choc, éclats d'anneaux, déformations
    col = lambda i: hue(0.5 + i / total * 0.95, 0.72)
    while end is None or f < end:
        slow = 1 if end is None else 0.16 + 0.84 * min(1, max(0, (f - fend) / FPS - 0.7) / 1.2)
        for s in range(SUB):
            dt = slow / FPS / SUB
            t = f / FPS + s / FPS / SUB
            rad += (R0 + GAP * (np.arange(total) - k) - rad) * dt * 6
            rot += 1.15 * dt
            v[1] += G * dt
            p += v * dt
            if k == total:
                continue
            d = math.hypot(*p)
            if d <= rad[k] - r:
                continue
            ang = math.atan2(p[1], p[0])
            off = (ang - rot[k] + math.pi) % (2 * math.pi) - math.pi
            n = p / d
            if abs(off) < GA - 0.04:
                if d <= rad[k]:
                    continue
                combo = combo + 1 if t - lastb < 0.45 else 0
                near = t - lastb < 0.07
                lastb = t
                m = penta(min(5 + k // 6 + combo, 19))
                pan = p[0] / 400
                ev.append((t, s_pop(m), 0.45 if near else 0.95, 0))
                ev.append((t, s_bounce(m), 0.4 if near else 0.6, pan))
                ev.append((t + 0.012, s_glass(penta(5 + k // 10), k % 8), 0.35 if near else 0.6, -pan))
                c, a0, a1 = col(k), rot[k] + GA, rot[k] + 2 * math.pi - GA
                fx.ring(rad[k], a0, a1, c, 420, 70)
                waves.append([rad[k], 1.0, c])
                m_ = 30
                w = (a1 - a0) / m_
                for j in range(m_):
                    b = a0 + (j + 0.5) * w
                    sp = rng.uniform(120, 460)
                    shards.append([rad[k] * math.cos(b), rad[k] * math.sin(b), sp * math.cos(b), sp * math.sin(b),
                                   b + math.pi / 2, rng.normal(0, 7), w * rad[k] * rng.uniform(0.3, 0.5), 1.0, c])
                k += 1
                flash, shake = 1, min(1.6, 1 + 0.15 * combo)
                if k == total:
                    fend, end = f, f + int(3.4 * FPS)
                    shake = 3
                    b, sp = rng.uniform(0, 6.283, 900), rng.uniform(0.05, 1, 900) ** 0.6 * 2300
                    for h in range(9):
                        q = slice(h * 100, h * 100 + 100)
                        fx.add(np.full(100, CX + p[0]), np.full(100, CY + p[1]), np.cos(b[q]) * sp[q],
                               np.sin(b[q]) * sp[q], hue(h / 9), 1.6, 9)
                    waves += [[20.0, 2.2, (255, 255, 255)], [120.0, 1.8, c]]
                    ev.append((max(0, t - 1.3), s_riser(), 0.7, 0))
                    ev.append((t, s_boom(), 1.3, 0))
                    ev.append((t, s_glass(69, 99, 160, 3.0, 0.7), 1.3, 0.4))
                    ev.append((t, s_glass(64, 98, 160, 3.0, 0.7), 1.3, -0.4))
                    for j, q in enumerate((45, 57, 64, 69, 73, 76, 81, 88)):  # accord final majeur
                        ev.append((t + j * 0.055, ("piano", q), 0.75, j / 4 - 1))
            else:
                if v @ n > 0:
                    imp = v @ n
                    v -= 2 * imp * n
                    if t - last > 0.05:
                        m = penta([0, 2, 4, 3, 5, 4, 2, 1][bounces % 8] + min(k // 12, 4), 57)
                        ev.append((t, s_bounce(m), 0.3 + 0.4 * min(1, imp / 700), p[0] / 400))
                        fx.spark(CX + p[0] + n[0] * r, CY + p[1] + n[1] * r, col(k), 12, 330)
                        hits.append([ang, t, 20 * min(1, imp / 600), k])
                        lit = 1
                        bounces += 1
                        last = t
                p[:] = n * (rad[k] - r)
                sp = math.sqrt(max(2 * (E + G * p[1]), 330 ** 2))
                v *= sp / math.hypot(*v)
        dt = slow / FPS
        fx.step(dt)
        for w in waves:
            w[0] += 1100 * dt
            w[1] -= 2.6 * dt
        for h in shards:
            h[3] += 700 * dt
            h[0] += h[2] * dt; h[1] += h[3] * dt; h[4] += h[5] * dt; h[7] -= 1.35 * dt
        now = f / FPS
        waves = [w for w in waves if w[1] > 0]
        shards = [h for h in shards if h[7] > 0]
        hits = [h for h in hits if now - h[1] < 0.7]
        flash *= 0.87; shake *= 0.84; lit *= 0.88
        trail = (trail + [p.copy()])[-34:]
        if draw is True or (draw and f in draw):
            img = np.zeros((H, W, 3), np.uint8)
            if k < total:
                text(img, str(total - k), CX, CY, int(150 + 26 * flash) // 4 * 4, mul((255, 255, 255), 0.18 + 0.5 * flash))
            for i in range(total - 1, k - 1, -1):
                al = float(np.clip((1050 - rad[i]) / 450, 0.12, 1))
                c = np.array(col(i)) * al
                if i == k:
                    c = c + (255 - c) * 0.6 * lit
                th = np.linspace(rot[i] + GA, rot[i] + 2 * math.pi - GA, max(40, int(rad[i] * 0.7)))
                q = np.full(len(th), rad[i])
                for ang, t0, amp, kh in hits:  # l'anneau se déforme et l'onde se propage
                    u = now - t0 - 0.018 * (i - k)
                    if u >= 0 and i - k < 14:
                        z = (th - ang + math.pi) % (2 * math.pi) - math.pi
                        q = q + amp * 0.84 ** (i - k) * np.exp(-(z / 0.38) ** 2) * math.exp(-u * 8) * math.cos(u * 34)
                pts = np.stack([CX + q * np.cos(th), CY + q * np.sin(th)], 1)
                cv2.polylines(img, [np.round(pts * 16).astype(np.int32)], False, tuple(map(float, c)),
                              9 if i == k else 6, cv2.LINE_AA, 4)
            lay = np.zeros_like(img)
            for w in waves:
                if w[0] < 1300:
                    disc(lay, CX, CY, w[0], mul(w[2], min(1, w[1]) ** 2 * 0.45), 1 + int(7 * min(1, w[1])))
            for x, y, _, _, an, _, L, l, c in shards:
                dx, dy = L * math.cos(an), L * math.sin(an)
                cv2.line(lay, (fp(CX + x - dx), fp(CY + y - dy)), (fp(CX + x + dx), fp(CY + y + dy)),
                         mul(c, l), 6 if l > 0.4 else 4, cv2.LINE_AA, 4)
            fx.draw(lay)
            for i, q in enumerate(trail):
                u = i / len(trail)
                disc(lay, CX + q[0], CY + q[1], r * (0.25 + 0.75 * u), mul(col(min(k, total - 1)), u * 0.75))
            img = np.maximum(img, lay)
            disc(img, CX + p[0], CY + p[1], r + 3 * flash, (255, 255, 255))
            if shake > 0.03:  # zoom + secousse
                z = 1 + 0.014 * shake
                M = np.float32([[z, 0, CX * (1 - z) + 5 * shake * math.sin(f * 2.1)],
                                [0, z, CY * (1 - z) + 5 * shake * math.cos(f * 2.7)]])
                img = cv2.warpAffine(img, M, (W, H))
            o = finish(img, 0.8 + 0.45 * flash + 0.25 * max(0, shake - 1.6))
            fade = 1 if end is None else min(1, (end - f) / 36)
            yield o if fade == 1 else cv2.convertScaleAbs(o, alpha=fade)
        else:
            yield None
        f += 1


# ---------- 5. duel : « choisis ta couleur », le dernier anneau désigne le gagnant ----------
TEAMS = [("ROUGE", (35, 25, 235)), ("BLEU", (245, 85, 15)), ("VERT", (25, 190, 35)), ("JAUNE", (0, 190, 245))]
BLACK = "InterDisplay-Black.otf"


def duel(ev, draw, seed=32, total=40, ga=0.34, twist=0.35):
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R0, GAP, r, G, SUB, GA, WHITE = 250, 15, 25, 850, 8, ga, (255, 255, 255)
    rad = R0 + GAP * np.arange(total, dtype=float)
    rot = twist * np.arange(total) + rng.uniform(0, 6)
    order = rng.permutation(4)
    P = np.array([[-105.0, 0], [-35, 0], [35, 0], [105, 0]])[order]
    a = rng.uniform(0, 6.28, 4)
    V = 520 * np.column_stack([np.cos(a), np.sin(a)])
    k, f, end, fend, win = 0, 0, None, None, None
    owner, tint = None, np.array([200.0, 200, 200])
    flash = shake = lit = 0
    combo, lastb, last, lastc, beat = 0, -9, -1, -1, 0
    waves, shards, hits, trails, breaks = [], [], [], [[] for _ in range(4)], []
    duel.breaks = breaks
    while end is None or f < end:
        slow = 1 if end is None else 0.15 + 0.85 * min(1, max(0, (f - fend) / FPS - 0.6) / 1.0)
        for s in range(SUB):
            dt = slow / FPS / SUB
            t = f / FPS + s / FPS / SUB
            rad += (R0 + GAP * (np.arange(total) - k) - rad) * dt * 6
            rot += 1.25 * dt
            V[:, 1] += G * dt
            P += V * dt
            if k == total:
                continue
            for i in range(4):  # chocs entre balles
                for j in range(i):
                    n = P[i] - P[j]
                    l = math.hypot(*n) or 1e-6
                    if l < 2 * r:
                        n = n / l
                        P[i] += n * (r - l / 2)
                        P[j] -= n * (r - l / 2)
                        rel = (V[i] - V[j]) @ n
                        if rel < 0:
                            V[i] -= rel * n
                            V[j] += rel * n
                            if rel < -150 and t - lastc > 0.06:
                                ev.append((t, s_bounce(81 + 3 * int(rng.integers(3))), 0.16, P[i, 0] / 400))
                                q = (P[i] + P[j]) / 2
                                fx.spark(CX + q[0], CY + q[1], WHITE, 6, 260)
                                lastc = t
            for i in rng.permutation(4):
                if k == total:
                    break
                p, v = P[i], V[i]
                d = math.hypot(*p)
                if d <= rad[k] - r:
                    continue
                ang = math.atan2(p[1], p[0])
                off = (ang - rot[k] + math.pi) % (2 * math.pi) - math.pi
                n = p / d
                if abs(off) < GA - 0.05:
                    if d <= rad[k]:
                        continue
                    combo = combo + 1 if t - lastb < 0.45 else 0
                    near = t - lastb < 0.07
                    lastb = t
                    breaks.append((t, int(i)))
                    m = penta(min(5 + k // 6 + combo, 19))
                    pan = p[0] / 400
                    ev.append((t, s_pop(m), 0.45 if near else 1.0, 0))
                    ev.append((t, s_bounce(m), 0.4 if near else 0.6, pan))
                    ev.append((t + 0.012, s_glass(penta(5 + k // 8), k % 8), 0.3 if near else 0.5, -pan))
                    c, a0, a1 = TEAMS[i][1], rot[k] + GA, rot[k] + 2 * math.pi - GA
                    owner = i
                    fx.ring(rad[k], a0, a1, c, 420, 60)
                    waves.append([rad[k], 1.0, c])
                    w = (a1 - a0) / 30
                    for j in range(30):
                        b = a0 + (j + 0.5) * w
                        sp = rng.uniform(120, 460)
                        shards.append([rad[k] * math.cos(b), rad[k] * math.sin(b), sp * math.cos(b), sp * math.sin(b),
                                       b + math.pi / 2, rng.normal(0, 7), w * rad[k] * rng.uniform(0.3, 0.5), 1.0, c])
                    k += 1
                    flash, shake = 1, min(1.6, 1 + 0.15 * combo)
                    if k == total:
                        win, fend, end, shake = int(i), f, f + int(3.6 * FPS), 3
                        b, sp = rng.uniform(0, 6.283, 900), rng.uniform(0.05, 1, 900) ** 0.6 * 2300
                        for h in range(3):
                            q = slice(h * 300, h * 300 + 300)
                            fx.add(np.full(300, CX + p[0]), np.full(300, CY + p[1]), np.cos(b[q]) * sp[q],
                                   np.sin(b[q]) * sp[q], c if h < 2 else WHITE, 1.8, 9)
                        waves += [[20.0, 2.2, WHITE], [120.0, 1.8, c]]
                        ev.append((max(0, t - 1.3), s_riser(), 0.7, 0))
                        ev.append((t, s_boom(), 1.3, 0))
                        ev.append((t, s_glass(69, 99, 160, 3.0, 0.7), 1.2, 0.4))
                        ev.append((t, s_glass(64, 98, 160, 3.0, 0.7), 1.2, -0.4))
                        for j, q in enumerate((45, 57, 64, 69, 73, 76, 81, 88)):
                            ev.append((t + j * 0.055, ("piano", q), 0.75, j / 4 - 1))
                else:
                    imp = v @ n
                    if imp > 0:
                        v -= 2 * imp * n
                        sp = math.hypot(*v)
                        v *= np.clip(sp, 560, 1050) / sp
                        if t - last > 0.06 and imp > 120:
                            ev.append((t, s_bounce(penta([0, 2, 3, 4][i] + min(k // 10, 4), 57)),
                                       0.2 + 0.25 * min(1, imp / 700), p[0] / 400))
                            last = t
                        if imp > 120:
                            fx.spark(CX + p[0] + n[0] * r, CY + p[1] + n[1] * r, TEAMS[i][1], 8, 300)
                            hits.append([ang, t, 18 * min(1, imp / 600), k])
                            lit = 1
                    p[:] = n * (rad[k] - r)
        if k in range(total - 3, total) and f >= beat:  # battement de cœur sur les 3 derniers
            for o, vol in ((0, 0.9), (0.14, 0.6)):
                x, tt = sweep(95, 42, 25, 0.4)
                ev.append((f / FPS + o, x * np.exp(-tt * 13) * np.minimum(1, (0.4 - tt) / 0.05), vol, 0))
            beat = f + [42, 34, 27][k - total + 3]
        dt = slow / FPS
        fx.step(dt)
        for w in waves:
            w[0] += 1100 * dt
            w[1] -= 2.6 * dt
        for h in shards:
            h[3] += 700 * dt
            h[0] += h[2] * dt; h[1] += h[3] * dt; h[4] += h[5] * dt; h[7] -= 1.35 * dt
        now = f / FPS
        waves = [w for w in waves if w[1] > 0]
        shards = [h for h in shards if h[7] > 0]
        hits = [h for h in hits if now - h[1] < 0.6]
        flash *= 0.87; shake *= 0.84; lit *= 0.88
        if owner is not None:
            tint += (np.array(TEAMS[owner][1], float) - tint) * 0.22
        wr = r
        if win is not None:  # la gagnante revient au centre et grandit
            u = min(1, (f - fend) / FPS / 1.1)
            u = u * u * (3 - 2 * u)
            V[win] *= 0.9
            P[win] *= 1 - 0.09 * u
            wr = r + 125 * u + 5 * math.sin(now * 7) * u
        for i in range(4):
            trails[i] = (trails[i] + [P[i].copy()])[-20:]
        if draw is True or (draw and f in draw):
            img = np.zeros((H, W, 3), np.uint8)
            if k < total:
                z = int(170 + 30 * flash) // 4 * 4
                text(img, str(total - k), CX, CY, z, mul(WHITE, (0.2 if total - k > 3 else 0.45) + 0.5 * flash), BLACK)
            for i in range(total - 1, k - 1, -1):
                al = float(np.clip((545 - rad[i]) / 60, 0, 1)) * (1 - 0.6 * (rad[i] - R0) / 300)
                if al <= 0.01:
                    continue
                c = tint * al
                if i == k:
                    c = c + (255 - c) * (0.25 + 0.6 * lit)
                th = np.linspace(rot[i] + GA, rot[i] + 2 * math.pi - GA, int(rad[i] * 0.7))
                q = np.full(len(th), rad[i])
                for ang, t0, amp, kh in hits:
                    u = now - t0 - 0.018 * (i - k)
                    if u >= 0 and i - k < 14:
                        z = (th - ang + math.pi) % (2 * math.pi) - math.pi
                        q = q + amp * 0.84 ** (i - k) * np.exp(-(z / 0.38) ** 2) * math.exp(-u * 8) * math.cos(u * 34)
                pts = np.stack([CX + q * np.cos(th), CY + q * np.sin(th)], 1)
                cv2.polylines(img, [np.round(pts * 16).astype(np.int32)], False, tuple(map(float, c)),
                              9 if i == k else 5, cv2.LINE_AA, 4)
            lay = np.zeros_like(img)
            for w in waves:
                if w[0] < 1300:
                    disc(lay, CX, CY, w[0], mul(w[2], min(1, w[1]) ** 2 * 0.45), 1 + int(7 * min(1, w[1])))
            for x, y, _, _, an, _, L, l, c in shards:
                dx, dy = L * math.cos(an), L * math.sin(an)
                cv2.line(lay, (fp(CX + x - dx), fp(CY + y - dy)), (fp(CX + x + dx), fp(CY + y + dy)),
                         mul(c, l), 6 if l > 0.4 else 4, cv2.LINE_AA, 4)
            fx.draw(lay)
            for i in range(4):
                for j, q in enumerate(trails[i]):
                    u = j / len(trails[i])
                    disc(lay, CX + q[0], CY + q[1], r * (0.25 + 0.7 * u), mul(TEAMS[i][1], u * 0.6))
            img = np.maximum(img, lay)
            for i in sorted(range(4), key=lambda i: i == win):
                R = wr if i == win else r
                x, y = CX + P[i, 0], CY + P[i, 1]
                disc(img, x, y, R, WHITE)
                disc(img, x, y, R - 4, TEAMS[i][1])
                disc(img, x - R * 0.3, y - R * 0.32, R * 0.2, WHITE)
            if shake > 0.03:
                z = 1 + 0.012 * shake
                M = np.float32([[z, 0, CX * (1 - z) + 5 * shake * math.sin(f * 2.1)],
                                [0, z, CY * (1 - z) + 5 * shake * math.cos(f * 2.7)]])
                img = cv2.warpAffine(img, M, (W, H))
            if win is None:  # textes hors des zones couvertes par l'interface TikTok
                left = total - k
                if left > 3:
                    text(img, "CHOISIS TA COULEUR", CX, 260, 78, WHITE, BLACK)
                    text(img, "Le dernier anneau décide du gagnant", CX, 345, 40, (190, 190, 190), BLACK)
                else:
                    pul = 0.75 + 0.25 * math.sin(now * 12)
                    text(img, "DERNIER ANNEAU !" if left == 1 else f"PLUS QUE {left} ANNEAUX", CX, 290, 84,
                         mul(WHITE, pul), BLACK)
            elif f - fend > 0.5 * FPS:
                u = min(1, (f - fend - 0.5 * FPS) / 12)
                text(img, TEAMS[win][0], CX, 300, 170, mul(TEAMS[win][1], u), BLACK)
                text(img, "GAGNE !", CX, 460, 110, mul(WHITE, u), BLACK)
                if f - fend > 1.2 * FPS:
                    text(img, "Tu avais choisi qui ?", CX, 1400, 62, WHITE, BLACK)
            yield finish(img, 0.45 + 0.35 * flash + 0.25 * max(0, shake - 1.6))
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


# ---------- 6. croissance en chaîne : une file de balles, jusqu'à ce que tout soit vide ----------
def chaine(ev, draw, seed=1, total=8):
    rng = np.random.default_rng(seed)
    fx = Particles(rng)
    R, r0, G, SUB, TOP, WHITE = 440, 26, 1300, 10, -640, (255, 255, 255)
    grow = np.geomspace(20, 85, total)  # chaque balle grossit plus vite que la précédente
    base = lambda i: 0.52 + i / total
    paint, ops, clear = np.zeros((H, W, 3), np.uint8), [], False  # traces : rejouées seulement si on dessine
    cur, state = 0, "fall"  # fall -> grow -> full -> (burst) fall suivante
    p, v = np.array([0.0, TOP]), np.array([0.0, 250.0])
    r, target, E, nb, last, tfull = r0, r0, 0, 0, -1, 0
    f, end, slide, gate, flash, shake = 0, None, 0.0, 1.0, 0, 0
    waves, shards, hits, trail = [], [], [], []
    chaine.fills = fills = []
    while end is None or f < end:
        for s in range(SUB):
            dt = 1 / FPS / SUB
            t = f / FPS + s * dt
            if state == "none":
                break
            if state == "full":
                r += (R - 6 - r) * dt * 30
                p *= 1 - min(1, dt * 30)
                if t - tfull < 0.22:
                    continue
                # éclatement
                n = 420 if cur < total - 1 else 900
                a, d = rng.uniform(0, 6.283, n), R * np.sqrt(rng.uniform(0, 1, n))
                sp = 150 + d * rng.uniform(0.8, 3.2, n)
                for h in range(6):
                    q = slice(h * n // 6, (h + 1) * n // 6)
                    c = hue(base(cur) + (h - 3) * 0.02, 0.35 + 0.1 * h)
                    fx.add(CX + d[q] * np.cos(a[q]), CY + d[q] * np.sin(a[q]), np.cos(a[q]) * sp[q],
                           np.sin(a[q]) * sp[q] - 150, c, 1.5, 15)
                waves += [[R, 1.6, hue(base(cur))], [60.0, 1.3, WHITE]]
                m = penta(5 + cur)
                ev.append((t, s_pop(m - 12), 1.3, 0))
                ev.append((t, s_glass(m, cur, 60, 1.6, 0.3), 0.9, 0.3 * (-1) ** cur))
                for j, o in enumerate((0, 2, 4)):
                    ev.append((t + j * 0.04, ("piano", penta(5 + cur + o)), 0.6, j / 2 - 0.5))
                flash, shake = 1, 1.8
                ops, clear, trail = [], True, []
                cur += 1
                if cur == total:  # plus rien dans la file : l'anneau explose à son tour
                    state, end, shake = "none", f + int(2.5 * FPS), 3
                    w = 2 * math.pi / 60
                    for j in range(60):
                        b, sp = j * w, rng.uniform(250, 900)
                        shards.append([R * math.cos(b), R * math.sin(b), sp * math.cos(b), sp * math.sin(b),
                                       b + math.pi / 2, rng.normal(0, 7), w * R * 0.45, 1.4, WHITE])
                    ev.append((max(0, t - 1.3), s_riser(), 0.6, 0))
                    ev.append((t, s_boom(), 1.3, 0))
                    ev.append((t, s_glass(69, 99, 160, 2.4, 0.6), 1.2, 0))
                    for j, q in enumerate((45, 57, 64, 69, 73, 76, 81, 88)):
                        ev.append((t + j * 0.055, ("piano", q), 0.7, j / 4 - 1))
                    break
                state, slide = "fall", 1.0
                p, v = np.array([0.0, TOP]), np.array([0.0, 250.0])
                r = target = r0
                nb = 0
                continue
            v[1] += G * dt
            p += v * dt
            r += (target - r) * dt * 28
            d = math.hypot(*p)
            if state == "fall":
                if d < R - r - 4:
                    state = "grow"
                    v[0] = rng.choice([-1, 1]) * rng.uniform(260, 420)
                    E = 0.5 * v @ v - G * p[1]
                continue
            if d > R - r:
                n = p / d
                p = n * (R - r)
                if v @ n > 0:
                    v -= 2 * (v @ n) * n
                    sp = math.sqrt(max(2 * (E + G * p[1]), (560 + 45 * cur) ** 2))
                    v *= sp / math.hypot(*v)
                    if t - last > 0.05:
                        last = t
                        nb += 1
                        target = min(target + grow[cur], R - 6)
                        x = (target - r0) / (R - r0)
                        m = penta(int(cur // 2 + x * 11), 52)
                        ev.append((t, s_bounce(m), 0.55, p[0] / 400))
                        ev.append((t, s_bounce(m - 12), 0.5 * x, 0))
                        fx.spark(CX + n[0] * R, CY + n[1] * R, hue(base(cur), 0.4), 14, 420)
                        hits.append([math.atan2(n[1], n[0]), t, 10 + 16 * x])
                        shake = max(shake, 0.9 * x)
            if r >= R - 14:
                state, tfull = "full", t
                fills.append((round(t, 1), nb))
            if s % 3 == 0:
                c = hue(base(cur) + 0.05 * math.sin(t * 2.2))
                ops.append((p[0], p[1], r, c))
        fx.step(1 / FPS, 1100)
        dt = 1 / FPS
        for w in waves:
            w[0] += 1300 * dt
            w[1] -= 2.6 * dt
        for h in shards:
            h[3] += 700 * dt
            h[0] += h[2] * dt; h[1] += h[3] * dt; h[4] += h[5] * dt; h[7] -= 1.0 * dt
        now = f / FPS
        waves = [w for w in waves if w[1] > 0]
        shards = [h for h in shards if h[7] > 0]
        hits = [h for h in hits if now - h[1] < 0.6]
        flash *= 0.86; shake *= 0.85; slide *= 0.86
        gate += ((1.0 if state == "fall" else 0.0) - gate) * 0.3
        trail = (trail + [p.copy()])[-16:]
        if draw is True or (draw and f in draw):
            if clear:
                paint[:] = 0
                clear = False
            for x, y, q, c in ops:
                disc(paint, CX + x, CY + y, q, mul(c, 0.10))
                disc(paint, CX + x, CY + y, q - 2.5, mul(c, 0.55))
            ops = []
            img = paint.copy()
            lay = np.zeros_like(img)
            if state == "fall":
                for j, q in enumerate(trail):
                    u = j / len(trail)
                    disc(lay, CX + q[0], CY + q[1], r * u, mul(hue(base(cur)), u * 0.5))
            for w in waves:
                if w[0] < 1400:
                    disc(lay, CX, CY, w[0], mul(w[2], min(1, w[1]) ** 2 * 0.5), 1 + int(9 * min(1, w[1])))
            for x, y, _, _, an, _, L, l, c in shards:
                dx, dy = L * math.cos(an), L * math.sin(an)
                cv2.line(lay, (fp(CX + x - dx), fp(CY + y - dy)), (fp(CX + x + dx), fp(CY + y + dy)),
                         mul(c, min(1, l)), 9, cv2.LINE_AA, 4)
            fx.draw(lay)
            img = np.maximum(img, lay)
            for i in range(cur + 1, total):  # la file d'attente
                x, y = CX + (i - cur + slide) * 68, CY + TOP
                disc(img, x, y, r0, WHITE)
                disc(img, x, y, r0 - 3.5, mul(hue(base(i)), 0.85))
            if state != "none":
                x, y = CX + p[0], CY + p[1]
                hot = min(1, max(0, (now - tfull) / 0.22)) if state == "full" else 0
                c = np.array(hue(base(cur) + 0.05 * math.sin(now * 2.2))) * 0.85
                disc(img, x, y, r, WHITE)
                disc(img, x, y, r - 4, tuple(map(float, c + (255 - c) * hot * 0.8)))
                disc(img, x - r * 0.32, y - r * 0.34, r * 0.16, WHITE)
                g = 0.17 * gate  # l'anneau s'ouvre en haut pour laisser entrer la balle
                th = np.linspace(-math.pi / 2 + g, 1.5 * math.pi - g, 500)
                q = np.full(500, R + 6.0)
                for ang, t0, amp in hits:
                    u = now - t0
                    z = (th - ang + math.pi) % (2 * math.pi) - math.pi
                    q = q + amp * np.exp(-(z / 0.45) ** 2) * math.exp(-u * 8) * math.cos(u * 34)
                pts = np.stack([CX + q * np.cos(th), CY + q * np.sin(th)], 1)
                cv2.polylines(img, [np.round(pts * 16).astype(np.int32)], False, (235, 235, 235), 11, cv2.LINE_AA, 4)
            if shake > 0.03:
                z = 1 + 0.012 * shake
                M = np.float32([[z, 0, CX * (1 - z) + 5 * shake * math.sin(f * 2.1)],
                                [0, z, CY * (1 - z) + 5 * shake * math.cos(f * 2.7)]])
                img = cv2.warpAffine(img, M, (W, H))
            yield finish(img, 0.35 + 0.5 * flash)
        else:
            yield None
        f += 1


VIDEOS = {"chaine": chaine, "duel": duel, "evasion": evasion, "multiplication": multiplication, "orbites": orbites, "elise": elise,
          "croissance": croissance}


def encoder(path):
    return subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-maxrate", "14M", "-bufsize", "28M",
        "-threads", "2", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
        "-color_trc", "bt709", str(path)], stdin=subprocess.PIPE)


def segment(job):
    name, part, path = job
    ff = encoder(path)
    for f, frame in enumerate(VIDEOS[name]([], part)):
        if frame is not None:
            ff.stdin.write(frame.tobytes())
        if part is not True and f >= part[-1]:
            break
    ff.stdin.close()
    if ff.wait():
        raise RuntimeError("ffmpeg a échoué")


def render(name):
    OUT.mkdir(exist_ok=True)
    ev = []
    n = sum(1 for _ in VIDEOS[name](ev, False))
    wav, mp4, lst = OUT / f"{name}.wav", OUT / f"{name}.mp4", OUT / f"{name}.txt"
    mix(ev, n / FPS, name in ("orbites", "elise"), wav)
    # évasion, duel et chaine savent dessiner une plage d'images isolée
    cuts = np.linspace(0, n, 5).astype(int) if name in ("evasion", "duel", "chaine") else None
    parts = [True] if cuts is None else [range(a, b) for a, b in zip(cuts, cuts[1:])]
    segs = [OUT / f"{name}.{i}.tmp.mp4" for i in range(len(parts))]
    with Pool(len(parts)) as pool:
        pool.map(segment, [(name, p, s) for p, s in zip(parts, segs)], 1)
    lst.write_text("".join(f"file '{s.name}'\n" for s in segs))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", lst, "-i", wav, "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", mp4], check=True)
    for x in (*segs, wav, lst):
        x.unlink()
    print(name, f"{n / FPS:.1f}s", f"{mp4.stat().st_size / 1e6:.1f} Mo", flush=True)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--sim"] or list(VIDEOS)
    for a in args:
        if "--sim" in sys.argv:
            ev = []
            print(a, sum(1 for _ in VIDEOS[a](ev, False)) / FPS, "s", len(ev), "sons")
        else:
            render(a)
