import React from 'react';
import Svg, { Circle, Rect } from 'react-native-svg';

/** Logo Oris : une orbite et son satellite, en aplat. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x={0} y={0} width={100} height={100} rx={23} fill="#1F5BE0" />
      <Circle cx={47} cy={53} r={21} stroke="#fff" strokeWidth={9} fill="none" />
      <Circle cx={73} cy={27} r={7.5} fill="#fff" />
    </Svg>
  );
}
