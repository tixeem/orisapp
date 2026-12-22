/**
 * Petites briques d'animation basées sur l'API Animated de React Native
 * (pilote natif quand c'est possible, donc fluide même sur de vieux iPhone).
 */
import { Href, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, LayoutAnimation, PanResponder, Platform, Pressable, PressableProps, StyleProp, StyleSheet, UIManager, View, ViewStyle,
} from 'react-native';
import { Icon } from './Icon';
import { colors, textOn } from '../theme';

/** Propriétés de placement qui doivent s'appliquer au conteneur cliquable, pas au contenu. */
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom'] as const;

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduceMotion = v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { reduceMotion = v; });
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

/** Case à cocher ronde qui se remplit avec un petit rebond. */
export function Check({ checked, color, size = 24 }: { checked: boolean; color: string; size?: number }) {
  const v = useRef(new Animated.Value(checked ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current || reduceMotion) {
      first.current = false;
      v.setValue(checked ? 1 : 0);
      return;
    }
    (checked
      ? Animated.spring(v, { toValue: 1, ...spring.pop })
      : Animated.timing(v, { toValue: 0, duration: 160, easing: ease.out, useNativeDriver: true })
    ).start();
  }, [checked, v]);
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', inset: 0, borderRadius: size / 2, borderWidth: 2, borderColor: colors.faint }} />
      <Animated.View
        style={{
          position: 'absolute', inset: 0, borderRadius: size / 2, backgroundColor: color,
          alignItems: 'center', justifyContent: 'center',
          opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      >
        <Icon name="check" size={size * 0.55} color={textOn(color)} strokeWidth={3} />
      </Animated.View>
    </View>
  );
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

/**
 * Sens du dernier changement d'onglet (1 = vers la droite, -1 = vers la gauche).
 * La barre d'onglets le renseigne, l'écran qui apparaît le consomme.
 */
export const tabNav = { dir: 0, pending: false, index: 0 };

const TAB_ORDER = ['accueil', 'notes', 'cours', 'devoirs', 'planning'];

/** Ouvre un onglet depuis un écran (ex. carte de l'accueil) avec le bon sens de glissement. */
export function goToTab(name: string) {
  const i = TAB_ORDER.indexOf(name);
  if (i >= 0 && i !== tabNav.index) {
    tabNav.dir = i > tabNav.index ? 1 : -1;
    tabNav.pending = true;
  }
  router.navigate(`/${name}` as Href);
}

/**
 * Glissement de l'écran quand on change d'onglet, dans le sens du mouvement,
 * comme une page qu'on tourne. Renvoie le style animé à poser sur l'écran.
 */
export function useTabEnter() {
  // Écran monté par un changement d'onglet : il part caché pour éviter un flash.
  const v = useRef(new Animated.Value(tabNav.pending && !reduceMotion ? 0 : 1)).current;
  const d = useRef(new Animated.Value(tabNav.dir * 34)).current;
  const run = React.useCallback(() => {
    if (tabNav.pending) {
      tabNav.pending = false;
      if (!reduceMotion) {
        d.setValue(tabNav.dir * 34);
        v.setValue(0);
        Animated.spring(v, { toValue: 1, useNativeDriver: true, stiffness: 260, damping: 28, mass: 0.9 }).start();
      }
    } else {
      v.setValue(1);
    }
    return () => {
      // On quitte cet onglet pour un autre : on le cache pour son prochain retour.
      if (tabNav.pending && !reduceMotion) v.setValue(0);
    };
  }, [v, d]);
  const style = {
    opacity: v,
    transform: [
      { translateX: Animated.multiply(v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), d) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
    ],
  };
  return { style, run };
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

/** Valeur animée 0 → 1 au montage (pour dessiner une courbe, remplir un anneau…). */
export function useProgress(deps: unknown[], duration = 900, delay = 100) {
  const v = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration, delay, easing: ease.out, useNativeDriver: false }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return v;
}

/**
 * Contenu qui glisse depuis la gauche ou la droite quand `id` change
 * (changement de jour, de semaine, de période). `dir` : 1 = vers l'avant, -1 = vers l'arrière.
 */
export function Slide({ id, dir, children, style }: {
  id: string; dir: number; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(1)).current;
  const prev = useRef(id);
  const from = useRef(0);
  if (prev.current !== id) {
    prev.current = id;
    from.current = dir >= 0 ? 1 : -1;
    if (!reduceMotion) v.setValue(0);
  }
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration: 380, easing: ease.out, useNativeDriver: true }).start();
  }, [id, v]);
  return (
    <Animated.View
      style={[style, {
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [from.current * 36, 0] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

/** Contenu qui s'estompe en douceur quand `on` passe à vrai (devoir terminé…). */
export function Dim({ on, to = 0.45, children, style }: {
  on: boolean; to?: number; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(on ? to : 1)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? to : 1, duration: reduceMotion ? 0 : 240, easing: ease.out, useNativeDriver: true }).start();
  }, [on, to, v]);
  return <Animated.View style={[style, { opacity: v }]}>{children}</Animated.View>;
}

/** Secousse horizontale (mauvais mot de passe…). */
export function useShake() {
  const v = useRef(new Animated.Value(0)).current;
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

/**
 * Zone qui détecte un glissement horizontal (page suivante / précédente)
 * sans gêner le défilement vertical.
 */
export function SwipeArea({ onPrev, onNext, children, style }: {
  onPrev: () => void; onNext: () => void; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const cb = useRef({ onPrev, onNext });
  useEffect(() => {
    cb.current = { onPrev, onNext };
  });
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50 || g.vx < -0.5) cb.current.onNext();
        else if (g.dx > 50 || g.vx > 0.5) cb.current.onPrev();
      },
    }),
  ).current;
  return <View style={style} {...responder.panHandlers}>{children}</View>;
}

/** Point qui « respire » (cours en cours, élément en direct). */
export function Pulse({ color, size = 8 }: { color: string; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        style={{
          position: 'absolute', inset: 0, borderRadius: size / 2, backgroundColor: color,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
        }}
      />
      <View style={{ position: 'absolute', inset: 0, borderRadius: size / 2, backgroundColor: color }} />
    </View>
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
