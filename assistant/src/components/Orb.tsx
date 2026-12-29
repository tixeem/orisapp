import React, { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Phase } from '../hooks/useAssistant';
import { shift } from '../theme';
import { reduceMotion } from './motion';

/** Durée d'un tour du satellite selon ce que fait Oris. */
const TURN: Record<Phase, number> = { repos: 14_000, ecoute: 7000, reflexion: 1100, parole: 5000 };
/** Lumière du cœur au repos dans chaque état, avant d'ajouter le volume. */
const GLOW: Record<Phase, number> = { repos: 0.5, ecoute: 0.62, reflexion: 0.72, parole: 0.66 };

const LABEL: Record<Phase, string> = {
  repos: 'Parler à Oris', ecoute: "J'ai fini de parler", reflexion: 'Annuler', parole: 'Interrompre Oris',
};
export const orbLabel = (p: Phase) => LABEL[p];

/** Fait tourner sans fin. Change de vitesse sans à-coup : on repart de l'angle actuel. */
function useSpin(duration: number) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    let loop: Animated.CompositeAnimation | null = null;
    let gone = false;
    v.stopAnimation((now) => {
      if (gone) return;
      const from = now % 1;
      v.setValue(from);
      loop = Animated.loop(Animated.timing(v, { toValue: from + 1, duration, easing: Easing.linear, useNativeDriver: true }));
      loop.start();
    });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [duration, v]);
  return v;
}

/** Tache de lumière qui tourne dans le cœur. */
function Blob({ size, color, id, x, y, r }: { size: number; color: string; id: string; x: number; y: number; r: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx={x} cy={y} r={r} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * L'orbe : l'anneau et le satellite du logo d'Oris, mais vivants.
 * Le cœur est une lumière liquide qui gonfle avec ta voix puis avec la sienne ;
 * le satellite accélère quand il réfléchit.
 */
export function Orb({ size, phase, volume, color }: { size: number; phase: Phase; volume?: Animated.Value; color: string }) {
  const turn = useSpin(TURN[phase]);
  const swirl = useSpin(phase === 'reflexion' ? 2600 : 11_000);
  const [breath] = useState(() => new Animated.Value(0));
  const [glow] = useState(() => new Animated.Value(GLOW.repos));
  const [still] = useState(() => new Animated.Value(0));
  const vol = volume ?? still;
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const light = shift(color, 0, 0.55);
  const cool = shift(color, -38, 0.18);
  const warm = shift(color, 44, 0.12);

  useEffect(() => {
    if (reduceMotion) return;
    const beat = (toValue: number) => Animated.timing(breath, { toValue, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([beat(1), beat(0)]));
    loop.start();
    return () => loop.stop();
  }, [breath]);

  useEffect(() => {
    Animated.timing(glow, { toValue: GLOW[phase], duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [glow, phase]);

  const layer = { position: 'absolute' as const, left: 0, top: 0, width: size, height: size };
  const halo = size * 1.9;
  const core = size * 0.42;
  const spin = (v: Animated.Value, way: 1 | -1) => ({ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${way * 360}deg`] }) });
  const breathe = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] });

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', left: (size - halo) / 2, top: (size - halo) / 2, width: halo, height: halo,
          opacity: Animated.add(Animated.multiply(glow, 0.7), Animated.multiply(vol, 0.45)),
          transform: [{ scale: Animated.add(breathe, Animated.multiply(vol, 0.12)) }],
        }}
      >
        <Svg width={halo} height={halo} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`halo${uid}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={0.8} />
              <Stop offset="0.3" stopColor={color} stopOpacity={0.42} />
              <Stop offset="0.62" stopColor={warm} stopOpacity={0.12} />
              <Stop offset="1" stopColor={warm} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#halo${uid})`} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', left: (size - core) / 2, top: (size - core) / 2, width: core, height: core, borderRadius: core / 2,
          overflow: 'hidden', backgroundColor: shift(color, 8), opacity: Animated.add(Animated.multiply(glow, 0.5), 0.58),
          transform: [{ scale: Animated.add(0.86, Animated.multiply(vol, 0.14)) }],
        }}
      >
        <Animated.View style={{ position: 'absolute', transform: [spin(swirl, 1)] }}><Blob size={core} id={`a${uid}`} color={cool} x={28} y={34} r={48} /></Animated.View>
        <Animated.View style={{ position: 'absolute', transform: [spin(swirl, -1)] }}><Blob size={core} id={`b${uid}`} color={warm} x={74} y={66} r={50} /></Animated.View>
        <Animated.View style={{ position: 'absolute', transform: [spin(swirl, 1)] }}><Blob size={core} id={`c${uid}`} color={shift(color, -14, 0.78)} x={62} y={26} r={36} /></Animated.View>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[layer, { transform: [{ scale: Animated.add(breathe, Animated.multiply(vol, 0.07)) }] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={`ring${uid}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.55" stopColor={light} />
              <Stop offset="1" stopColor={shift(color, 24, 0.35)} />
            </LinearGradient>
          </Defs>
          <Circle cx={50} cy={50} r={40} stroke={light} strokeOpacity={0.2} strokeWidth={0.5} fill="none" />
          <Circle cx={50} cy={50} r={25} stroke={`url(#ring${uid})`} strokeWidth={6} fill="none" />
        </Svg>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[layer, { transform: [spin(turn, 1)] }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={`trail${uid}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={light} stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.9} />
            </LinearGradient>
          </Defs>
          <Path d="M10 50A40 40 0 0 1 78.28 21.72" stroke={`url(#trail${uid})`} strokeWidth={1.3} strokeLinecap="round" fill="none" />
          <Circle cx={78.28} cy={21.72} r={4.6} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
    </View>
  );
}
