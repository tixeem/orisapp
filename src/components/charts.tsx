import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { alpha, colors } from '../theme';
import { ease, useProgress } from './motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Anneau de progression vers l'objectif (se remplit à l'affichage). */
export function Ring({ value, max = 20, size = 120, stroke = 10, color, children }: {
  value: number; max?: number; size?: number; stroke?: number; color: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  const [p] = useState(() => new Animated.Value(0));
  const first = useRef(true);
  useEffect(() => {
    // Au premier affichage l'anneau se remplit ; ensuite il glisse vers la nouvelle valeur.
    Animated.timing(p, {
      toValue: pct, duration: first.current ? 1100 : 320, delay: first.current ? 120 : 0, easing: ease.out, useNativeDriver: false,
    }).start();
    first.current = false;
  }, [p, pct]);
  const offset = p.interpolate({ inputRange: [0, 1], outputRange: [c, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(color, 0.16)} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={offset} strokeLinecap="round"
          rotation={-90} originX={size / 2} originY={size / 2}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Courbe d'évolution avec ligne d'objectif, dévoilée de gauche à droite. */
export function LineChart({ points, target, color, width, height = 150 }: {
  points: number[]; target?: number; color: string; width: number; height?: number;
}) {
  const reveal = useProgress([points.length, width], 1000, 150);
  if (points.length < 2 || width <= 0) return <View style={{ height }} />;
  const padL = 26;
  const padT = 10;
  const padB = 10;
  const all = target != null ? [...points, target] : points;
  const min = Math.max(0, Math.floor(Math.min(...all) - 1));
  // Écart pair : le repère du milieu tombe sur un nombre entier.
  const top = Math.ceil(Math.max(...all) + 1);
  const max = (top - min) % 2 ? top + 1 : top;
  const w = width - padL - 6;
  const h = height - padT - padB;
  const x = (i: number) => padL + (i / (points.length - 1)) * w;
  const y = (v: number) => padT + (1 - (v - min) / (max - min)) * h;
  let d = `M${x(0)},${y(points[0])}`;
  for (let i = 1; i < points.length; i++) {
    const cx = (x(i - 1) + x(i)) / 2;
    d += ` C${cx},${y(points[i - 1])} ${cx},${y(points[i])} ${x(i)},${y(points[i])}`;
  }
  const area = `${d} L${x(points.length - 1)},${padT + h} L${x(0)},${padT + h} Z`;
  const ticks = [...new Set([min, Math.round((min + max) / 2), max])];
  const last = points.length - 1;
  const clipW = reveal.interpolate({ inputRange: [0, 1], outputRange: [padL, width] });
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={{ position: 'absolute' }}>
        {ticks.map((t) => (
          <React.Fragment key={t}>
            <Line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
            <SvgText x={0} y={y(t) + 4} fill={colors.faint} fontSize={11} fontFamily="Helvetica">{t}</SvgText>
          </React.Fragment>
        ))}
        {target != null ? (
          <Line x1={padL} x2={width} y1={y(target)} y2={y(target)} stroke={colors.good} strokeDasharray="5 5" strokeWidth={1.5} />
        ) : null}
      </Svg>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, height, width: clipW, overflow: 'hidden' }}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#fill)" />
          <Path d={d} stroke={color} strokeWidth={2.5} fill="none" />
          <Circle cx={x(last)} cy={y(points[last])} r={5} fill="#fff" stroke={color} strokeWidth={3} />
        </Svg>
      </Animated.View>
    </View>
  );
}
