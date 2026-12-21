/** Animations reprises d'Oris : fondus décalés, appui qui s'enfonce, nombres qui défilent. */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, LayoutAnimation, Platform, Pressable, PressableProps, StyleProp, StyleSheet, UIManager, ViewStyle,
} from 'react-native';

/** Propriétés de placement qui doivent s'appliquer au conteneur cliquable, pas au contenu. */
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom'] as const;

let reduceMotion = false;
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
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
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
  const s = useRef(new Animated.Value(1)).current;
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

/** Nombre qui défile jusqu'à sa valeur (moyennes, compteurs). */
export function useAnimatedNumber(target: number | null | undefined, duration = 900): number | null {
  const [value, setValue] = useState<number | null>(target == null ? null : reduceMotion ? target : 0);
  const anim = useRef(new Animated.Value(0)).current;
  const from = useRef(0);
  useEffect(() => {
    if (target == null) {
      setValue(null);
      return;
    }
    if (reduceMotion) {
      setValue(target);
      return;
    }
    const start = from.current;
    anim.setValue(0);
    const id = anim.addListener(({ value: t }) => setValue(start + (target - start) * t));
    Animated.timing(anim, { toValue: 1, duration, easing: Easing.out(Easing.exp), useNativeDriver: false }).start(() => {
      from.current = target;
      setValue(target);
    });
    return () => anim.removeListener(id);
  }, [target, duration, anim]);
  return value;
}

/** Petite entrée en douceur (logo de l'écran de connexion). */
export function Pop({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 8 }).start();
  }, [v]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}
