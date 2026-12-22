#!/bin/sh
# usage : faire.sh modele_piper.onnx dossier_travail  -> ../out/ville.mp4
set -e
cd "$(dirname "$0")"; T=$2; mkdir -p "$T/voix" ../out
[ -f "$T/voix/10.wav" ] || python3 voix.py "$1" "$T/voix"
python3 son.py "$T/voix" "$T/son.wav"
pids=
for i in 0 1 2 3; do node rendu.js $((i*1830/4)) $(((i+1)*1830/4)) "$T/$i.mp4" & pids="$pids $!"; done
for p in $pids; do wait $p; done
for i in 0 1 2 3; do echo "file '$i.mp4'"; done > "$T/l.txt"
ffmpeg -y -loglevel error -f concat -i "$T/l.txt" -i "$T/son.wav" -c:v copy -c:a aac -b:a 192k -movflags +faststart ../out/ville.mp4
