import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Logo Oris : une orbite et son satellite. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="oris-bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#8A7DFF" />
          <Stop offset="1" stopColor="#3F6BF5" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={100} rx={26} fill="url(#oris-bg)" />
      <Circle cx={47} cy={53} r={21} stroke="#fff" strokeWidth={9} fill="none" />
      <Circle cx={73} cy={27} r={7.5} fill="#fff" />
    </Svg>
  );
}
