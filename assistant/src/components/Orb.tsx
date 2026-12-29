import React, { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Phase } from '../hooks/useAssistant';
import { reduceMotion } from './motion';

/** Durée d'un tour du satellite selon ce que fait Oris. */
const TURN: Record<Phase, number> = { repos: 14_000, ecoute: 7000, reflexion: 1300, parole: 5000 };

const LABEL: Record<Phase, string> = {
  repos: 'Parler à Oris', ecoute: "J'ai fini de parler", reflexion: 'Annuler', parole: 'Interrompre Oris',
};
export const orbLabel = (p: Phase) => LABEL[p];

/** Mélange une couleur #RRGGBB avec du blanc. */
function lighten(hex: string, k: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Onde qui part de l'anneau et s'efface, quand Oris parle. */
function Wave({ size, color, delay, on }: { size: number; color: string; delay: number; on: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on || reduceMotion) return;
    v.setValue(0);
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2100, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    const t = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(t);
      loop.stop();
      Animated.timing(v, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    };
  }, [on, delay, v]);
  const d = size * 0.52;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: (size - d) / 2, top: (size - d) / 2, width: d, height: d, borderRadius: d / 2, borderWidth: 2, borderColor: color,
        opacity: v.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 0.55, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.85] }) }],
      }}
    />
  );
}

/**
 * L'orbe : l'anneau et le satellite du logo d'Oris, mais vivants.
 * Le cœur gonfle avec ta voix, le satellite accélère quand il réfléchit, des ondes partent quand il parle.
 */
export function Orb({ size, phase, volume, color }: { size: number; phase: Phase; volume: number; color: string }) {
  const [turn] = useState(() => new Animated.Value(0));
  const [breath] = useState(() => new Animated.Value(0));
  const [heart] = useState(() => new Animated.Value(0));
  const light = lighten(color, 0.55);

  useEffect(() => {
    if (reduceMotion) return;
    let loop: Animated.CompositeAnimation | null = null;
    let gone = false;
    // On repart de l'angle actuel pour changer de vitesse sans à-coup.
    turn.stopAnimation((now) => {
      if (gone) return;
      const from = now % 1;
      turn.setValue(from);
      loop = Animated.loop(Animated.timing(turn, { toValue: from + 1, duration: TURN[phase], easing: Easing.linear, useNativeDriver: true }));
      loop.start();
    });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [phase, turn]);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breath]);

  useEffect(() => {
    const to = phase === 'ecoute' ? 0.25 + volume * 0.75 : phase === 'parole' ? 0.45 : phase === 'reflexion' ? 0.12 : 0;
    Animated.timing(heart, { toValue: to, duration: phase === 'ecoute' ? 110 : 350, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [phase, volume, heart]);

  const layer = { position: 'absolute' as const, width: size, height: size };
  const breathe = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        pointerEvents="none"
        style={[layer, {
          opacity: Animated.add(breath.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.6] }), Animated.multiply(heart, 0.4)),
          transform: [{ scale: Animated.add(1, Animated.multiply(heart, 0.14)) }],
        }]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={0.75} />
              <Stop offset="0.5" stopColor={color} stopOpacity={0.3} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill="url(#halo)" />
        </Svg>
      </Animated.View>

      <Wave size={size} color={light} delay={0} on={phase === 'parole'} />
      <Wave size={size} color={light} delay={700} on={phase === 'parole'} />
      <Wave size={size} color={light} delay={1400} on={phase === 'parole'} />

      <Animated.View pointerEvents="none" style={[layer, { transform: [{ scale: breathe }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="anneau" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="1" stopColor={light} />
            </LinearGradient>
          </Defs>
          <Circle cx={50} cy={50} r={39} stroke={light} strokeOpacity={0.22} strokeWidth={0.6} fill="none" />
          <Circle cx={50} cy={50} r={23} stroke="url(#anneau)" strokeWidth={7} fill="#000" fillOpacity={0.35} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[layer, { opacity: heart.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 1] }), transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={17} fill={light} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[layer, { transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="trainee" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={light} stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.9} />
            </LinearGradient>
          </Defs>
          <Path d="M11 50A39 39 0 0 1 77.6 22.4" stroke="url(#trainee)" strokeWidth={1.4} strokeLinecap="round" fill="none" />
          <Circle cx={77.6} cy={22.4} r={5} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
    </View>
  );
}
