import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const BLUE = '#1F5BE0';
// Centre de l'orbite, en % du logo (le satellite tourne autour de ce point).
const CX = 50;
const CY = 60;

/** Page de calendrier blanche avec l'orbite d'Oris dessinée dessus. */
function Base() {
  return (
    <>
      <Rect x={0} y={0} width={100} height={100} rx={23} fill={BLUE} />
      <Rect x={19} y={22} width={62} height={60} rx={11} fill="#fff" />
      <Path d="M19 33a11 11 0 0 1 11-11h40a11 11 0 0 1 11 11v4H19z" fill="#C9D8FB" />
      <Rect x={33} y={15} width={7} height={14} rx={3.5} fill="#fff" />
      <Rect x={60} y={15} width={7} height={14} rx={3.5} fill="#fff" />
      <Circle cx={CX} cy={CY} r={12} stroke={BLUE} strokeWidth={6} fill="none" />
    </>
  );
}

/**
 * Logo Oris Agenda : une page de calendrier avec l'orbite d'Oris.
 * Avec `spinning`, le satellite fait le tour de l'orbite (écran de chargement).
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

  const satellite = <Circle cx={64} cy={46} r={5} fill={BLUE} />;

  if (!spinning) {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Base />
        {satellite}
      </Svg>
    );
  }

  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="progressbar" accessibilityLabel="Chargement">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Base />
      </Svg>
      <Animated.View
        style={{
          position: 'absolute', width: size, height: size, transformOrigin: `${CX}% ${CY}%`,
          transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">{satellite}</Svg>
      </Animated.View>
    </View>
  );
}
