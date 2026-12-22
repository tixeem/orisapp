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
export const isReducedMotion = () => reduceMotion;
if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);

/**
 * Courbes de mouvement de l'app. Tout passe par ici pour que chaque écran
 * bouge de la même façon : départ franc, arrivée douce, sans rebond gratuit.
 */
export const ease = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
};
export const spring = {
  /** Pastilles, sélections, retours au toucher. */
  snappy: { stiffness: 420, damping: 36, mass: 0.9, useNativeDriver: true },
  /** Grands éléments qui se déplacent. */
  smooth: { stiffness: 210, damping: 27, mass: 1, useNativeDriver: true },
  /** Validation : un seul petit dépassement. */
  pop: { stiffness: 340, damping: 20, mass: 0.8, useNativeDriver: true },
};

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
export function FadeIn({ children, style, delay = 0, distance = 14 }: {
  children: React.ReactNode; delay?: number; distance?: number; style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, {
      toValue: 1,
      duration: 460,
      delay: Math.min(delay * 0.7, 240),
      easing: ease.out,
      useNativeDriver: true,
    }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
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
  // S'enfonce vite, revient avec un ressort amorti.
  const to = (value: number) =>
    (value === 1
      ? Animated.spring(s, { toValue: 1, ...spring.snappy })
      : Animated.timing(s, { toValue: value, duration: 110, easing: ease.out, useNativeDriver: true })
    ).start();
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
    const id = anim.addListener(({ value: t }) => {
      // On retient la valeur affichée : une animation interrompue repart de là.
      from.current = start + (target - start) * t;
      setValue(from.current);
    });
    const run = Animated.timing(anim, { toValue: 1, duration, easing: ease.out, useNativeDriver: false });
    run.start(({ finished }) => {
      if (!finished) return;
      from.current = target;
      setValue(target);
    });
    return () => {
      anim.removeListener(id);
      run.stop();
    };
  }, [target, duration, anim]);
  return value;
}

/* ---------- Apparition au défilement ---------- */

/** Vrai quand le bloc qui contient le composant est visible à l'écran. */
export const Seen = React.createContext(true);

/** Va de 0 à 1 quand le bloc devient visible : barres qui poussent, aiguilles qui tournent. */
export function useGrow(delay = 0, duration = 900) {
  const seen = React.useContext(Seen);
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (!seen || reduceMotion) return;
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing: ease.out, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, seen, delay, duration]);
  return v;
}

/** Aiguille : tourne jusqu'à l'angle voulu par le chemin le plus court. */
export function Needle({ angle, start = 0, size, wrap, children }: {
  angle: number; start?: number; size: number; wrap?: boolean; children: React.ReactNode;
}) {
  const seen = React.useContext(Seen);
  const [v] = useState(() => new Animated.Value(start));
  const cur = useRef(start);
  useEffect(() => {
    if (!seen) return;
    const delta = wrap ? ((((angle - cur.current) % 360) + 540) % 360) - 180 : angle - cur.current;
    cur.current += delta;
    if (reduceMotion) v.setValue(cur.current);
    else Animated.spring(v, { toValue: cur.current, stiffness: 38, damping: 9, mass: 1, useNativeDriver: true }).start();
  }, [v, angle, seen, wrap]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', width: size, height: size,
        transform: [{ rotate: v.interpolate({ inputRange: [-720, 720], outputRange: ['-720deg', '720deg'] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Petite entrée en douceur (logo de l'écran de connexion). */
export function Pop({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(v, { toValue: 1, ...spring.smooth }).start();
  }, [v]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}
