import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

const BLUE = '#1F5BE0';
// Centre de l'anneau, en % du logo (le satellite tourne autour de ce point).
const CX = 47;
const CY = 53;

/**
 * Logo Oris : une orbite et son satellite, en aplat.
 * Avec `spinning`, le satellite fait le tour de l'anneau (écran de chargement).
 */
export function Logo({ size = 64, spinning = false }: { size?: number; spinning?: boolean }) {
  const turn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!spinning) return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        turn.setValue(0);
        loop = Animated.loop(
          Animated.timing(turn, { toValue: 1, duration: 1300, easing: Easing.linear, useNativeDriver: true }),
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [spinning, turn]);

  if (!spinning) {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect x={0} y={0} width={100} height={100} rx={23} fill={BLUE} />
        <Circle cx={CX} cy={CY} r={21} stroke="#fff" strokeWidth={9} fill="none" />
        <Circle cx={73} cy={27} r={7.5} fill="#fff" />
      </Svg>
    );
  }

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Chargement"
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Rect x={0} y={0} width={100} height={100} rx={23} fill={BLUE} />
        <Circle cx={CX} cy={CY} r={21} stroke="#fff" strokeWidth={9} fill="none" />
      </Svg>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          transformOrigin: `${CX}% ${CY}%`,
          transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={73} cy={27} r={7.5} fill="#fff" />
        </Svg>
      </Animated.View>
    </View>
  );
}
