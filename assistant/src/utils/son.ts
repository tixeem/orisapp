/** Outils pour le son renvoyé par Gemini. */
const RATE = 24_000;

function decode(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Renvoie un fichier WAV lisible, en ajoutant l'en-tête si Gemini a envoyé du son brut (PCM 16 bits mono). */
export function toWav(base64: string, mimeType: string): Uint8Array {
  const raw = decode(base64);
  if (raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46) return raw; // « RIFF »
  const rate = Number(/rate=(\d+)/.exec(mimeType)?.[1]) || RATE;
  const out = new Uint8Array(44 + raw.length);
  const v = new DataView(out.buffer);
  const str = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + raw.length, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, raw.length, true);
  out.set(raw, 44);
  return out;
}

export const STEP = 80;

/** Volume du son toutes les 80 ms, entre 0 et 1 : l'orbe bouge au rythme de la voix. */
export function envelope(wav: Uint8Array): { levels: number[]; duration: number } {
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const rate = v.getUint32(24, true) || RATE;
  const samples = Math.floor((wav.length - 44) / 2);
  const window = Math.round((rate * STEP) / 1000);
  const levels: number[] = [];
  for (let s = 0; s < samples; s += window) {
    let sum = 0;
    let n = 0;
    // Un échantillon sur 4 suffit largement pour mesurer un volume.
    for (let i = s; i < Math.min(s + window, samples); i += 4, n++) sum += (v.getInt16(44 + i * 2, true) / 32768) ** 2;
    levels.push(Math.min(1, Math.sqrt(sum / Math.max(1, n)) * 4.5));
  }
  return { levels, duration: (samples / rate) * 1000 };
}
