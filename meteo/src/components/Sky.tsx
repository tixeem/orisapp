import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { cityNow, Forecast, Kind, kindOf, localMs } from '../api/meteo';
import { ease, isReducedMotion } from './motion';

/* ---------- Couleurs du ciel ---------- */

type Colors = [string, string, string];
export type SkyState = { kind: Kind; isDay: boolean; phase: 'dawn' | 'dusk' | null };

const SKIES: Record<Kind, { day: Colors; night: Colors }> = {
  clear: { day: ['#1A5FBF', '#3C87D6', '#79B4E6'], night: ['#050A1C', '#0E1938', '#1D2C56'] },
  partly: { day: ['#2A62A6', '#5287BD', '#86AED2'], night: ['#090F24', '#18223F', '#2A3658'] },
  cloudy: { day: ['#48586E', '#64758B', '#8593A5'], night: ['#10151F', '#1E2634', '#2F3947'] },
  fog: { day: ['#616D7A', '#7F8A96', '#9DA6AF'], night: ['#151A21', '#242B34', '#363E48'] },
  drizzle: { day: ['#384860', '#50627A', '#6E8096'], night: ['#0C121C', '#192230', '#283343'] },
  rain: { day: ['#2C3A50', '#435369', '#5F7086'], night: ['#090E17', '#151D2A', '#232E3E'] },
  snow: { day: ['#627C9E', '#869DB9', '#AABACD'], night: ['#182136', '#2A3853', '#42526F'] },
  storm: { day: ['#1F2438', '#333A54', '#4B516C'], night: ['#080A13', '#13162B', '#222643'] },
};

/** Lever et coucher du soleil, quand le ciel est assez dégagé pour qu'on les voie. */
const GOLDEN: Record<'dawn' | 'dusk', Colors> = {
  dawn: ['#2E4A86', '#8C7199', '#DDA088'],
  dusk: ['#232C5C', '#7D4F80', '#D27F63'],
};

export function skyColors({ kind, isDay, phase }: SkyState): Colors {
  if (phase && (kind === 'clear' || kind === 'partly')) return GOLDEN[phase];
  return SKIES[kind][isDay ? 'day' : 'night'];
}

const HALF = 40 * 60_000; // 40 min avant / après

export function skyOf(f: Forecast): SkyState {
  const now = cityNow(f);
  const d = f.days[0];
  const near = (iso?: string) => !!iso && Math.abs(now - localMs(iso)) < HALF;
  return {
    kind: kindOf(f.current.code),
    isDay: f.current.isDay,
    phase: near(d?.sunrise) ? 'dawn' : near(d?.sunset) ? 'dusk' : null,
  };
}

/** Ciel d'attente, avant les premières données : jour ou nuit selon l'heure du téléphone. */
export function defaultSky(): SkyState {
  const h = new Date().getHours();
  return { kind: 'partly', isDay: h >= 7 && h < 20, phase: null };
}

/** Faux : le ciel est loin de l'écran, ses animations s'arrêtent pour économiser la batterie. */
export const SkyActive = React.createContext(true);

const keyOf = (s: SkyState) => `${s.kind}-${s.isDay}-${s.phase}`;

/* ---------- Fond animé ---------- */

/** Ciel d'une ville. Quand le temps change, le nouveau ciel apparaît en fondu sur l'ancien. */
export function Sky(sky: SkyState) {
  const key = keyOf(sky);
  const [layers, setLayers] = useState<{ key: string; sky: SkyState }[]>([{ key, sky }]);
  if (layers[layers.length - 1].key !== key) {
    setLayers([...layers.filter((l) => l.key !== key).slice(-1), { key, sky }]);
  }
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      {layers.map((l, i) => (
        <Layer key={l.key} sky={l.sky} fade={i > 0} onShown={() => setLayers((cur) => (cur.length > 1 && cur[cur.length - 1].key === l.key ? cur.slice(-1) : cur))} />
      ))}
    </View>
  );
}

function Layer({ sky, fade, onShown }: { sky: SkyState; fade: boolean; onShown: () => void }) {
  const { kind, isDay, phase } = sky;
  const [v] = useState(() => new Animated.Value(fade ? 0 : 1));
  useEffect(() => {
    if (!fade) return;
    Animated.timing(v, { toValue: 1, duration: 900, easing: ease.inOut, useNativeDriver: true }).start(({ finished }) => {
      if (finished) onShown();
    });
    // Une seule fois, à l'apparition de la couche.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const open = kind === 'clear' || kind === 'partly';
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: v }]}>
      <LinearGradient colors={skyColors(sky)} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      {open && !isDay && !phase ? <Stars /> : null}
      {open ? <Glow core={phase ? '#FFE3C0' : isDay ? '#FFFDF4' : '#DCE6FF'} tint={phase ? '#FFC596' : isDay ? '#C4E4FF' : '#9DB6FF'} strength={isDay || phase ? 0.62 : 0.2} low={!!phase} /> : null}
      {kind === 'partly' || kind === 'cloudy' ? <Clouds dense={kind === 'cloudy'} dark={!isDay} /> : null}
      {kind === 'rain' || kind === 'drizzle' || kind === 'storm' ? <Clouds dense dark /> : null}
      {kind === 'fog' ? <Fog /> : null}
      {kind === 'rain' || kind === 'drizzle' || kind === 'storm' ? <Rain heavy={kind !== 'drizzle'} /> : null}
      {kind === 'snow' ? <Snow /> : null}
      {kind === 'storm' ? <Flash /> : null}
    </Animated.View>
  );
}

/* ---------- Outils ---------- */

function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function useLoop(duration: number, still = 0.5) {
  const [v] = useState(() => new Animated.Value(0));
  const active = React.useContext(SkyActive);
  useEffect(() => {
    if (!active) return;
    if (isReducedMotion()) {
      v.setValue(still);
      return;
    }
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, duration, still, active]);
  return v;
}

/**
 * Fait démarrer un trajet en cours de route (`ph` entre 0 et 1). Beaucoup de
 * particules partagent ainsi une seule animation, chacune à une étape différente.
 */
function travel(v: Animated.Value, ph: number, from: number, to: number) {
  const at = from + (to - from) * ph;
  return v.interpolate({ inputRange: [0, 1 - ph, 1 - ph + 0.0001, 1], outputRange: [at, to, from, at] });
}

/* ---------- Soleil / lune ---------- */

function Glow({ core, tint, strength, low }: { core: string; tint: string; strength: number; low: boolean }) {
  const { width, height } = useWindowDimensions();
  const v = useLoop(9000);
  const size = width * 1.5;
  return (
    <Animated.View
      style={{
        position: 'absolute', width: size, height: size,
        left: width * (low ? 0.5 : 0.82) - size / 2, top: (low ? height * 0.62 : 40) - size / 2,
        transform: [{ scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.07, 1] }) }],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="glow" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={core} stopOpacity={strength} />
            <Stop offset="0.12" stopColor={core} stopOpacity={strength * 0.72} />
            <Stop offset="0.45" stopColor={tint} stopOpacity={strength * 0.2} />
            <Stop offset="0.75" stopColor={tint} stopOpacity={strength * 0.045} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#glow)" />
      </Svg>
    </Animated.View>
  );
}

/* ---------- Pluie ---------- */

const TILT = 7; // degrés

function Rain({ heavy }: { heavy: boolean }) {
  const { width, height } = useWindowDimensions();
  // Trois plans : loin (fin, lent, pâle) → près (long, rapide, net).
  const far = useLoop(1150, 0);
  const mid = useLoop(880, 0);
  const near = useLoop(660, 0);
  const slope = Math.tan((TILT * Math.PI) / 180);
  const run = height + 120;
  const drops = useMemo(() => Array.from({ length: heavy ? 66 : 32 }, (_, i) => {
    const plane = i % 3;
    return {
      plane, ph: 0.02 + rand(i + 150) * 0.96, x: rand(i) * (width + run * slope),
      len: [12, 18, 28][plane] + rand(i + 50) * 8, w: [1, 1.2, 1.6][plane], op: [0.16, 0.26, 0.38][plane],
    };
  }), [heavy, width, run, slope]);
  return (
    <>
      {drops.map((d, i) => {
        const v = [far, mid, near][d.plane];
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', left: d.x, top: -60, width: d.w, height: d.len, borderRadius: 1,
              backgroundColor: `rgba(214,230,255,${d.op})`,
              transform: [{ translateX: travel(v, d.ph, 0, -run * slope) }, { translateY: travel(v, d.ph, 0, run) }, { rotate: `${TILT}deg` }],
            }}
          />
        );
      })}
    </>
  );
}

/* ---------- Neige ---------- */

function Snow() {
  const { width, height } = useWindowDimensions();
  const slow = useLoop(15000, 0);
  const mid = useLoop(11000, 0);
  const fast = useLoop(8000, 0);
  const sway = useLoop(5200, 0);
  const flakes = useMemo(() => Array.from({ length: 48 }, (_, i) => {
    const plane = i % 3;
    return { plane, ph: 0.02 + rand(i + 90) * 0.96, x: rand(i) * width, r: [1.2, 2, 3][plane] + rand(i + 30), amp: 8 + rand(i + 120) * 16, op: [0.4, 0.6, 0.85][plane] };
  }), [width]);
  return (
    <>
      {flakes.map((f, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: f.x, top: -12, width: f.r * 2, height: f.r * 2, borderRadius: f.r,
            backgroundColor: `rgba(255,255,255,${f.op})`,
            transform: [
              { translateY: travel([slow, mid, fast][f.plane], f.ph, 0, height + 24) },
              { translateX: sway.interpolate({ inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1], outputRange: [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7, 0].map((k) => k * f.amp * (i % 2 ? 1 : -1)) }) },
            ],
          }}
        />
      ))}
    </>
  );
}

/* ---------- Étoiles ---------- */

function Stars() {
  const { width, height } = useWindowDimensions();
  const a = useLoop(4200, 0);
  const b = useLoop(6100, 0);
  const stars = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    x: rand(i) * width, y: rand(i + 70) * height * 0.62, r: 0.5 + rand(i + 140) ** 3 * 1.1, op: 0.25 + rand(i + 210) * 0.65,
  })), [width, height]);
  return (
    <>
      {stars.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: s.x, top: s.y, width: s.r * 2, height: s.r * 2, borderRadius: s.r, backgroundColor: '#FFFFFF',
            opacity: i % 4 > 1 ? s.op : (i % 4 ? a : b).interpolate({ inputRange: [0, 0.5, 1], outputRange: [s.op, s.op * 0.3, s.op] }),
          }}
        />
      ))}
    </>
  );
}

/* ---------- Nuages ---------- */

// Bouffées [cx, cy, rx, ry] : une base large et plate, des sommets irréguliers.
const PUFFS: [number, number, number, number][] = [
  [200, 118, 190, 46], [110, 100, 90, 48], [180, 78, 95, 62], [255, 90, 95, 54], [310, 112, 80, 38], [215, 62, 62, 44], [70, 120, 64, 30],
];

function Clouds({ dense, dark }: { dense: boolean; dark: boolean }) {
  const { width } = useWindowDimensions();
  const k = dark ? 0.45 : 1;
  const list = dense
    ? [{ y: -50, s: 1.7, dur: 150000, op: 0.5, at: 0.62 }, { y: 70, s: 1.25, dur: 115000, op: 0.4, at: 0.3 }, { y: 210, s: 1.5, dur: 170000, op: 0.26, at: 0.72 }, { y: 420, s: 1.8, dur: 200000, op: 0.18, at: 0.42 }]
    : [{ y: 10, s: 1.1, dur: 130000, op: 0.55, at: 0.3 }, { y: 150, s: 0.8, dur: 105000, op: 0.4, at: 0.74 }, { y: 360, s: 1.3, dur: 160000, op: 0.22, at: 0.5 }];
  return <>{list.map((c, i) => <Cloud key={i} {...c} op={c.op * k} width={width} id={`cl${i}`} />)}</>;
}

function Cloud({ y, s, dur, op, at, width, id }: { y: number; s: number; dur: number; op: number; at: number; width: number; id: string }) {
  const v = useLoop(dur, 0);
  const w = 330 * s;
  return (
    <Animated.View style={{ position: 'absolute', top: y, left: 0, opacity: op, transform: [{ translateX: travel(v, at, -w, width) }] }}>
      <Svg width={w} height={w * 0.45} viewBox="0 0 400 180">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.62} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0.46} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.22} />
            <Stop offset="0.8" stopColor="#FFFFFF" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {PUFFS.map(([cx, cy, rx, ry], i) => <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />)}
      </Svg>
    </Animated.View>
  );
}

/* ---------- Brouillard ---------- */

/** Nappes horizontales qui glissent lentement en sens opposés. */
function Fog() {
  const { width, height } = useWindowDimensions();
  const a = useLoop(26000, 0);
  const b = useLoop(34000, 0);
  const clear = 'rgba(255,255,255,0)';
  return (
    <>
      {[0.02, 0.2, 0.42, 0.66].map((y, i) => (
        <Animated.View
          key={y}
          style={{
            position: 'absolute', top: height * y, left: -width * 0.3, width: width * 1.6, height: height * 0.24,
            transform: [{ translateX: (i % 2 ? a : b).interpolate({ inputRange: [0, 0.5, 1], outputRange: [-width * 0.12, width * 0.12, -width * 0.12].map((k) => (i % 2 ? k : -k)) }) }],
          }}
        >
          <LinearGradient colors={[clear, `rgba(255,255,255,${0.2 - i * 0.03})`, clear]} style={{ flex: 1 }} />
        </Animated.View>
      ))}
    </>
  );
}

/* ---------- Éclairs ---------- */

function Flash() {
  const v = useLoop(9000, 0);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, {
        opacity: v.interpolate({ inputRange: [0, 0.52, 0.528, 0.545, 0.553, 0.6, 0.9, 0.906, 0.95, 1], outputRange: [0, 0, 0.3, 0.04, 0.2, 0, 0, 0.16, 0, 0] }),
      }]}
    >
      <LinearGradient colors={['#DDE4FF', 'rgba(221,228,255,0.25)', 'rgba(221,228,255,0)']} style={{ flex: 1 }} />
    </Animated.View>
  );
}
