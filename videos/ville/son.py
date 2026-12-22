"""Bande-son : musique, bruitages et voix. usage : python son.py dossier_voix sortie.wav"""
import json, subprocess, sys, wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent.parent))
from generate import SR, _t, piano, s_boom, s_bounce, s_glass, s_pop, sweep

ICI = Path(__file__).parent
TL = json.loads((ICI / "timeline.json").read_text())
DUR = TL["dur"]
N = int(DUR * SR)
mus, sfx, vox = (np.zeros((N + 4 * SR, 2)) for _ in range(3))
rng = np.random.default_rng(0)


def put(bus, t, x, v=1.0, pan=0.0):
    i = max(0, int(t * SR))
    x = x[:len(bus) - i]
    bus[i:i + len(x), 0] += x * v * np.sqrt((1 - pan) / 2) * 1.41
    bus[i:i + len(x), 1] += x * v * np.sqrt((1 + pan) / 2) * 1.41


def bruit(d, k, lisse=1):
    t = _t(d)
    n = np.convolve(rng.normal(0, 1, len(t)), np.ones(lisse) / lisse, "same") if lisse > 1 else np.diff(rng.normal(0, 1, len(t) + 1))
    return n * np.exp(-t * k) * np.minimum(1, (d - t) / 0.02)


def boing(f, d=0.24):
    t = _t(d)
    ph = 2 * np.pi * np.cumsum(f * (1 + 1.1 * t / d + 0.06 * np.sin(2 * np.pi * 28 * t))) / SR
    return (np.sin(ph) + 0.25 * np.sin(2 * ph)) * np.exp(-t * 9) * np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.03)


def tuba(m, d=0.3):
    f, t = 440 * 2 ** ((m - 69) / 12), _t(d)
    return sum(np.sin(2 * np.pi * f * k * t) / k ** 1.3 for k in range(1, 6)) * np.exp(-t * 5) * np.minimum(1, t / 0.012) * np.minimum(1, (d - t) / 0.05)


def musique(a, b, oct=0):
    """petite fanfare sautillante en do, 120 bpm"""
    acc = [(36, (60, 64, 67)), (33, (57, 60, 64)), (41, (60, 65, 69)), (43, (59, 62, 67))]
    air = [76, None, 79, 76, 72, None, 74, 76, 77, None, 76, 74, 72, 69, 71, None,
           72, None, 76, 72, 69, None, 72, 74, 71, 74, 79, None, 77, 74, 71, 67]
    for q in range(int(np.ceil(a * 4)), int(b * 4)):  # croches
        t, (basse, notes) = q / 4, acc[(q // 8) % 4]
        if q % 2 == 0:
            put(mus, t, tuba(basse + 12 + (7 if q % 4 == 2 else 0)), 0.55)
            k, tt = sweep(150, 50, 35, 0.25)
            put(mus, t, k * np.exp(-tt * 16) * np.minimum(1, (0.25 - tt) / 0.03), 0.6)
        else:
            for n in notes:
                put(mus, t, s_bounce(n + 12)[:SR // 3] * np.linspace(1, 0, SR // 3), 0.16, 0.3)
            put(mus, t, bruit(0.05, 70), 0.13, -0.3)
        if q % 4 == 2:
            put(mus, t, bruit(0.16, 28, 3), 0.35)
        n = air[q % 32]
        if n:
            put(mus, t, s_bounce(n + oct), 0.36, -0.2)


musique(0, 16)
for q in range(4):  # la musique s'essouffle avant le pied posé
    put(mus, 16 + q * 0.5, tuba(43 - 2 * q, 0.45), 0.5)
sauts = [(x / 2 + 0.13) for x in range(0, 32)]
for i, t in enumerate(sauts):
    put(sfx, t, boing(230 + 40 * (i % 3)), 0.2, 0.4 * (-1) ** i)
aboie = lambda f: boing(f, 0.13) * 1.4 + bruit(0.13, 26, 4) * 0.8
for t, f in ((5.95, 420), (6.15, 380)):
    put(sfx, t, aboie(f), 0.55, 0.3)
tt = _t(0.35)  # sifflet
put(sfx, 7.75 - 0.05, np.sin(2 * np.pi * (2500 * tt + 12 * np.sin(2 * np.pi * 32 * tt))) * np.minimum(1, tt / 0.01) * np.minimum(1, (0.35 - tt) / 0.05), 0.2)
tt = _t(0.13)
for t in (9.2, 9.36):  # klaxon
    put(sfx, t, (np.sign(np.sin(2 * np.pi * 415 * tt)) + np.sign(np.sin(2 * np.pi * 523 * tt))) * np.minimum(1, (0.13 - tt) / 0.02), 0.11)
for t in (5, 6.5, 8, 9.5, 13, 19.7, 22.6):  # transitions
    x = bruit(0.3, 0, 5)
    put(sfx, t - 0.22, x * np.sin(np.linspace(0, np.pi, len(x))) ** 2, 0.45)
# le pied touche le sol, silence gêné
put(sfx, 18, s_pop(45), 1.5)
put(sfx, 18, s_boom()[:SR] * np.linspace(1, 0, SR), 0.8)
put(sfx, 18.5, s_bounce(81), 0.5); put(sfx, 18.5, s_bounce(82), 0.5)
for t in (18.95, 19.3):
    x = _t(0.16)
    put(sfx, t, np.sin(2 * np.pi * 4300 * x) * (np.sin(2 * np.pi * 34 * x) > 0) * np.minimum(1, (0.16 - x) / 0.03), 0.1, 0.6)  # grillon
# tremblement de terre
x = _t(3.0)
g = np.convolve(rng.normal(0, 1, len(x)), np.ones(160) / 160, "same") * 9 + 0.5 * np.sin(2 * np.pi * 41 * x)
put(sfx, 19.7, g * np.minimum(1, x / 1.5) * np.minimum(1, (3 - x) / 0.1), 0.42)
for i in range(16):
    put(sfx, 20 + rng.uniform(0, 2.5), bruit(0.12, 30, 6), 0.7, rng.uniform(-.8, .8))
# géant : gros pas, une fois par seconde
for t in (23.02, 24.02, 25.02):
    put(sfx, t, s_boom()[:int(.8 * SR)] * np.linspace(1, 0, int(.8 * SR)), 0.85)
    put(mus, t + 0.26, boing(95, 0.5), 0.5)
for j, n in enumerate((48, 55, 60, 64, 67, 72)):
    put(mus, 23.0 + j * 0.05, piano(n), 0.5, j / 5 - .5)
x = _t(1.05)  # chute sifflée
put(sfx, 25.7, np.sin(2 * np.pi * np.cumsum(1500 * 2 ** (-2.4 * x / 1.05)) / SR) * np.minimum(1, x / 0.05) * np.minimum(1, (1.05 - x) / 0.03), 0.32)
put(sfx, 26.75, s_boom(), 1.7)
put(sfx, 26.75, bruit(0.9, 5, 5), 1.0)
put(sfx, 26.78, s_glass(64, 3, 120, 1.6, 0.4), 0.7)
musique(28, DUR, 12)
for q in range(56, 61):
    put(sfx, q / 2 + 0.13, boing(280), 0.2)
# voix
for i, (a, *_ ) in enumerate(TL["lignes"]):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(Path(sys.argv[1]) / f"{i}.wav"), "-af",
                          "highpass=f=90,acompressor=threshold=-20dB:ratio=3:makeup=2", "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.float32)
    put(vox, a, v / np.sqrt(np.mean(v[np.abs(v) > 0.01] ** 2)) * 0.2)
# la musique s'efface sous la voix
bloc = SR // 100
env = np.abs(vox).max(1)[:len(vox) // bloc * bloc].reshape(-1, bloc).max(1) > 0.02
env = np.convolve(env, np.ones(18) / 18, "same")
duck = np.interp(np.arange(len(vox)), np.arange(len(env)) * bloc, 1 - 0.55 * env)[:, None]
fond = mus * 0.34 * duck + sfx * 0.42 * (1 - 0.35 * (1 - duck) / 0.55)
out = np.tanh((fond + vox * 1.15) * 1.15)[:N] * 0.88
out[-600:] *= np.linspace(1, 0, 600)[:, None]
act = np.repeat(env > 0.6, bloc)[:N]
db = lambda x: round(20 * np.log10(np.sqrt((x ** 2).mean())), 1)
print("voix", db(vox[:len(act)][act]), "dB | fond sous la voix", db(fond[:len(act)][act]), "dB | crête", round(np.abs(out).max(), 2))
with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
