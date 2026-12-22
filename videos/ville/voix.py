"""Voix off (piper, voix fr-siwis-medium). usage : python voix.py modele.onnx dossier_sortie"""
import json, subprocess, sys, wave
from pathlib import Path

LIGNES = [
    "Dans cette ville, on doit sauter à cloche-pied.",
    "Tout le monde. Tout le temps.",
    "Même les chiens.",
    "Même la police.",
    "Même les voitures.",
    "Et surtout, il est interdit de poser le deuxième pied.",
    "Mais un jour, Léo était trop fatigué.",
    "Alors... il l'a posé.",
    "Et là, il a compris pourquoi.",
    "La ville aussi, saute à cloche-pied.",
    "Et toi, tu tiendrais combien de temps ?",
]
modele, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
d = []
for i, l in enumerate(LIGNES):
    p = out / f"{i}.wav"
    subprocess.run([sys.executable, "-W", "ignore", "-m", "piper", "-m", modele, "-f", str(p), "--length-scale", "0.92", "--sentence-silence", "0.12"],
                   input=l, text=True, check=True, capture_output=True)
    with wave.open(str(p)) as w:
        d.append(round(w.getnframes() / w.getframerate(), 2))
        sr = w.getframerate()
print(sr, *zip(d, LIGNES), sep="\n")
