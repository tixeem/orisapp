/**
 * Petites briques d'animation basées sur l'API Animated de React Native
 * (pilote natif quand c'est possible, donc fluide même sur de vieux iPhone).
 */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, LayoutAnimation, Platform, Pressable, PressableProps, StyleProp, StyleSheet, UIManager, ViewStyle,
} from 'react-native';

/** Propriétés de placement qui doivent s'appliquer au conteneur cliquable, pas au contenu. */
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom'] as const;

export let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduceMotion = v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { reduceMotion = v; });
if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

/**
 * Anime le prochain changement de mise en page (éléments qui apparaissent, disparaissent
 * ou se déplacent dans une liste). À appeler juste avant la mise à jour d'état.
 */
export function animateLayout(duration = 240) {
  if (reduceMotion || Platform.OS === 'web') return;
  LayoutAnimation.configureNext({
    duration,
    create: { type: 'easeInEaseOut', property: 'opacity' },
    update: { type: 'spring', springDamping: 0.85 },
    delete: { type: 'easeInEaseOut', property: 'opacity' },
  });
}

/**
 * Apparition douce : fondu + légère remontée. Le délai crée un petit décalage
 * entre les blocs, volontairement court (plafonné) pour rester discret.
 */
export function FadeIn({ children, style, delay = 0, distance = 10 }: {
  children: React.ReactNode; delay?: number; distance?: number; style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, {
      toValue: 1,
      duration: 340,
      delay: Math.min(delay * 0.6, 160),
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [Math.min(distance, 12), 0] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

/** Zone cliquable qui « s'enfonce » légèrement au toucher, avec retour haptique. */
export function PressScale({ children, style, onPress, scaleTo = 0.97, haptic = true, disabled, ...rest }: PressableProps & {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean;
}) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (value: number) =>
    Animated.spring(s, { toValue: value, useNativeDriver: true, speed: 40, bounciness: value === 1 ? 6 : 0 }).start();
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = { ...flat };
  for (const k of OUTER) {
    if (k in flat) {
      outer[k] = flat[k];
      delete inner[k];
    }
  }
  return (
    <Pressable
      {...rest}
      style={outer as ViewStyle}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptic && Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
    >
      <Animated.View style={[inner as ViewStyle, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Secousse horizontale (mauvais mot de passe…). */
export function useShake() {
  const [v] = useState(() => new Animated.Value(0));
  const shake = () => {
    if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (reduceMotion) return;
    v.setValue(0);
    Animated.sequence(
      [10, -9, 7, -5, 3, 0].map((x) => Animated.timing(v, { toValue: x, duration: 55, useNativeDriver: true })),
    ).start();
  };
  return { style: { transform: [{ translateX: v }] }, shake };
}
