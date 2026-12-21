import React, { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

/** Logo d'Azur : un soleil derrière un nuage. `spinning` : les rayons tournent (chargement). */
export function Logo({ size = 96, spinning }: { size?: number; spinning?: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!spinning) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spinning, v]);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <SvgGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3D8BE8" />
            <Stop offset="1" stopColor="#1B4FA0" />
          </SvgGradient>
        </Defs>
        <Path d="M22 0h56a22 22 0 0 1 22 22v56a22 22 0 0 1-22 22H22A22 22 0 0 1 0 78V22A22 22 0 0 1 22 0z" fill="url(#bg)" />
      </Svg>
      <Animated.View
        style={{
          position: 'absolute', width: size, height: size,
          transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
          transformOrigin: '40% 40%',
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i * Math.PI) / 5;
            return (
              <Path
                key={i}
                d={`M${40 + Math.cos(a) * 21} ${40 + Math.sin(a) * 21}L${40 + Math.cos(a) * 28} ${40 + Math.sin(a) * 28}`}
                stroke="#FFD60A" strokeWidth={4} strokeLinecap="round"
              />
            );
          })}
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Circle cx={40} cy={40} r={15} fill="#FFD60A" />
        <Path d="M33 78h38a14 14 0 0 0 2-27.8A21 21 0 0 0 32.4 54 12 12 0 0 0 33 78z" fill="#FFFFFF" />
      </Svg>
    </View>
  );
}
