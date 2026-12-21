import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { Kind } from '../api/meteo';

const SKIES: Record<Kind, { day: [string, string, string]; night: [string, string, string] }> = {
  clear: { day: ['#1E6FD0', '#4F9BE3', '#86C3F0'], night: ['#060D22', '#101C3D', '#1E2D55'] },
  partly: { day: ['#2D69AE', '#5F92C4', '#93B6D6'], night: ['#0B1229', '#1A2442', '#2C3756'] },
  cloudy: { day: ['#4E5D70', '#6E7C8D', '#8F9AA7'], night: ['#13171F', '#222833', '#323945'] },
  fog: { day: ['#6E7881', '#8D959C', '#ABB1B6'], night: ['#181C21', '#272C32', '#373C43'] },
  drizzle: { day: ['#3C4A5C', '#566477', '#717E90'], night: ['#0E131B', '#1B222C', '#28303B'] },
  rain: { day: ['#323F50', '#4B596B', '#667385'], night: ['#0B0F16', '#171D26', '#242B35'] },
  snow: { day: ['#6E86A3', '#94A8C0', '#BBC9DA'], night: ['#1A2232', '#2C384F', '#42506A'] },
  storm: { day: ['#23273A', '#363B50', '#4A4F66'], night: ['#0A0B12', '#15172A', '#222540'] },
};

export function skyColors(kind: Kind, isDay: boolean) {
  return SKIES[kind][isDay ? 'day' : 'night'];
}

/** Fond animé : dégradé selon le temps, avec pluie, neige, étoiles ou nuages qui bougent. */
export function Sky({ kind, isDay }: { kind: Kind; isDay: boolean }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={skyColors(kind, isDay)} style={StyleSheet.absoluteFill} />
      {!isDay && (kind === 'clear' || kind === 'partly') ? <Stars /> : null}
      {kind === 'partly' || kind === 'cloudy' || kind === 'fog' ? <Clouds dense={kind !== 'partly'} /> : null}
      {kind === 'rain' || kind === 'drizzle' || kind === 'storm' ? <Rain heavy={kind !== 'drizzle'} /> : null}
      {kind === 'snow' ? <Snow /> : null}
      {kind === 'storm' ? <Flash /> : null}
    </View>
  );
}

function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function useLoop(duration: number, delay = 0) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay]);
  return v;
}

function Rain({ heavy }: { heavy: boolean }) {
  const { width, height } = useWindowDimensions();
  const count = heavy ? 42 : 22;
  const drops = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x: rand(i) * width,
    len: 14 + rand(i + 50) * 18,
    dur: 700 + rand(i + 100) * 500,
    delay: rand(i + 150) * 900,
    op: 0.18 + rand(i + 200) * 0.25,
  })), [count, width]);
  return (
    <>
      {drops.map((d, i) => <Drop key={i} {...d} height={height} />)}
    </>
  );
}

function Drop({ x, len, dur, delay, op, height }: { x: number; len: number; dur: number; delay: number; op: number; height: number }) {
  const v = useLoop(dur, delay);
  return (
    <Animated.View
      style={{
        position: 'absolute', left: x, top: -40, width: 1.4, height: len, borderRadius: 1,
        backgroundColor: `rgba(220,235,255,${op})`,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 80] }) },
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) },
          { rotate: '12deg' },
        ],
      }}
    />
  );
}

function Snow() {
  const { width, height } = useWindowDimensions();
  const flakes = useMemo(() => Array.from({ length: 36 }, (_, i) => ({
    x: rand(i) * width,
    r: 2 + rand(i + 30) * 3,
    dur: 5000 + rand(i + 60) * 5000,
    delay: rand(i + 90) * 4000,
    sway: 10 + rand(i + 120) * 30,
  })), [width]);
  return (
    <>
      {flakes.map((f, i) => <Flake key={i} {...f} height={height} />)}
    </>
  );
}

function Flake({ x, r, dur, delay, sway, height }: { x: number; r: number; dur: number; delay: number; sway: number; height: number }) {
  const v = useLoop(dur, delay);
  return (
    <Animated.View
      style={{
        position: 'absolute', left: x, top: -10, width: r * 2, height: r * 2, borderRadius: r,
        backgroundColor: 'rgba(255,255,255,0.75)',
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, height + 20] }) },
          { translateX: v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, sway, 0, -sway, 0] }) },
        ],
      }}
    />
  );
}

function Stars() {
  const { width, height } = useWindowDimensions();
  const stars = useMemo(() => Array.from({ length: 60 }, (_, i) => ({
    x: rand(i) * width, y: rand(i + 70) * height * 0.6, r: 0.6 + rand(i + 140) * 1.1, op: 0.3 + rand(i + 210) * 0.6,
  })), [width, height]);
  const tw = useLoop(4000);
  return (
    <>
      {stars.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: s.x, top: s.y, width: s.r * 2, height: s.r * 2, borderRadius: s.r,
            backgroundColor: '#FFFFFF',
            opacity: i % 3 === 0
              ? tw.interpolate({ inputRange: [0, 0.5, 1], outputRange: [s.op, s.op * 0.25, s.op] })
              : s.op,
          }}
        />
      ))}
    </>
  );
}

function Clouds({ dense }: { dense: boolean }) {
  const { width } = useWindowDimensions();
  const list = dense
    ? [{ y: 30, s: 1.5, dur: 90000, op: 0.22 }, { y: 170, s: 1.1, dur: 70000, op: 0.16 }, { y: 330, s: 1.7, dur: 110000, op: 0.12 }]
    : [{ y: 60, s: 1.2, dur: 80000, op: 0.2 }, { y: 240, s: 0.9, dur: 65000, op: 0.14 }];
  return (
    <>
      {list.map((c, i) => <Cloud key={i} {...c} width={width} offset={0.15 + i * 0.3} />)}
    </>
  );
}

const PUFFS: [number, number, number, number][] = [
  [85, 110, 65, 50], [150, 85, 80, 65], [215, 105, 70, 55], [120, 128, 70, 42], [185, 130, 75, 42],
];

function Cloud({ y, s, dur, op, width, offset }: { y: number; s: number; dur: number; op: number; width: number; offset: number }) {
  const [v] = useState(() => new Animated.Value(offset));
  useEffect(() => {
    let stopped = false;
    // Premier passage depuis la position de départ, puis boucle complète.
    Animated.timing(v, { toValue: 1, duration: dur * (1 - offset), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (!finished || stopped) return;
      v.setValue(0);
      Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })).start();
    });
    return () => { stopped = true; v.stopAnimation(); };
  }, [v, dur, offset]);
  const w = 220 * s;
  const [gid] = useState(() => `cloud${Math.random().toString(36).slice(2, 8)}`);
  return (
    <Animated.View
      style={{
        position: 'absolute', top: y, left: 0, opacity: op,
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w, width] }) }],
      }}
    >
      {/* Nuage doux : plusieurs « bouffées » floues, entièrement dans le cadre (rien n'est coupé). */}
      <Svg width={w} height={w * 0.6} viewBox="0 0 300 180">
        <Defs>
          <RadialGradient id={gid} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {PUFFS.map(([cx, cy, rx, ry], i) => (
          <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${gid})`} />
        ))}
      </Svg>
    </Animated.View>
  );
}

function Flash() {
  const v = useLoop(7000, 1500);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, {
        backgroundColor: '#FFFFFF',
        opacity: v.interpolate({ inputRange: [0, 0.9, 0.92, 0.94, 0.96, 1], outputRange: [0, 0, 0.18, 0.02, 0.12, 0] }),
      }]}
    />
  );
}
