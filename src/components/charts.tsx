import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { alpha, colors } from '../theme';

/** Anneau de progression vers l'objectif. */
export function Ring({ value, max = 20, size = 120, stroke = 10, color, children }: {
  value: number; max?: number; size?: number; stroke?: number; color: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(color, 0.18)} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeDasharray={`${c * pct} ${c}`} strokeLinecap="round" rotation={-90} originX={size / 2} originY={size / 2}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Courbe d'évolution simple avec ligne d'objectif. */
export function LineChart({ points, target, color, width, height = 150 }: {
  points: number[]; target?: number; color: string; width: number; height?: number;
}) {
  if (points.length < 2 || width <= 0) return <View style={{ height }} />;
  const padL = 26;
  const padT = 10;
  const padB = 10;
  const all = target != null ? [...points, target] : points;
  const min = Math.floor(Math.min(...all) - 1);
  const max = Math.ceil(Math.max(...all) + 1);
  const w = width - padL;
  const h = height - padT - padB;
  const x = (i: number) => padL + (i / (points.length - 1)) * w;
  const y = (v: number) => padT + (1 - (v - min) / (max - min)) * h;
  let d = `M${x(0)},${y(points[0])}`;
  for (let i = 1; i < points.length; i++) {
    const cx = (x(i - 1) + x(i)) / 2;
    d += ` C${cx},${y(points[i - 1])} ${cx},${y(points[i])} ${x(i)},${y(points[i])}`;
  }
  const area = `${d} L${x(points.length - 1)},${padT + h} L${x(0)},${padT + h} Z`;
  const ticks = [min, Math.round((min + max) / 2), max];
  const last = points.length - 1;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.35} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {ticks.map((t) => (
        <React.Fragment key={t}>
          <Line x1={padL} x2={width} y1={y(t)} y2={y(t)} stroke={colors.border} strokeWidth={1} />
          <SvgText x={0} y={y(t) + 4} fill={colors.faint} fontSize={11}>{t}</SvgText>
        </React.Fragment>
      ))}
      {target != null ? (
        <Line x1={padL} x2={width} y1={y(target)} y2={y(target)} stroke={colors.good} strokeDasharray="5 5" strokeWidth={1.5} />
      ) : null}
      <Path d={area} fill="url(#fill)" />
      <Path d={d} stroke={color} strokeWidth={2.5} fill="none" />
      <Circle cx={x(last)} cy={y(points[last])} r={5} fill="#fff" stroke={color} strokeWidth={3} />
    </Svg>
  );
}
