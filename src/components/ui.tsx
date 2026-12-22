import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Image, Platform, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text,
  TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha, colors, textOn, hashColor, initials, radius, type, TypeName } from '../theme';
import { useSession } from '../store/session';
import { Icon, IconName } from './Icon';
import { ease, FadeIn, PressScale, spring, TabName, useAnimatedNumber, useTabEnter } from './motion';
import { BlurView } from 'expo-blur';
import { KeyboardBar } from './KeyboardDone';
import { useFocusEffect } from 'expo-router';

/* ---------- Texte ---------- */

export function Txt({ children, style, variant = 'body', color, muted, num, numberOfLines, size, weight }: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  variant?: TypeName;
  color?: string;
  muted?: boolean;
  /** Chiffres à chasse fixe (alignement des notes). */
  num?: boolean;
  numberOfLines?: number;
  size?: number;
  weight?: TextStyle['fontWeight'];
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        type[variant],
        { color: color ?? (muted ? colors.muted : colors.text) },
        num && { fontVariant: ['tabular-nums'] },
        size != null && { fontSize: size },
        weight != null && { fontWeight: weight },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/**
 * Nombre qui défile jusqu'à sa valeur. Isolé dans son composant : pendant
 * l'animation, seul ce texte est redessiné, pas tout l'écran.
 */
export function CountUp({ value, format, duration = 900, ...txt }: {
  value: number | null | undefined; format: (v: number | null | undefined) => string; duration?: number;
} & Omit<React.ComponentProps<typeof Txt>, 'children'>) {
  const v = useAnimatedNumber(value, duration);
  return <Txt num {...txt}>{format(v ?? value)}</Txt>;
}

/* ---------- Mise en page ---------- */

export function Screen({
  title, subtitle, right, children, refreshing, onRefresh, header = true, onBack, compactTitle, tab,
}: {
  /** Nom de l'onglet, pour animer son arrivée. */
  tab?: TabName;
  /** Titre de la barre réduite, si l'écran n'a pas de grand titre. */
  compactTitle?: string;
  /** Affiche un bouton retour au-dessus du titre. */
  onBack?: () => void;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => unknown;
  /** false pour les écrans affichés sous un en-tête de navigation natif. */
  header?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { accent } = useSession();
  const enter = useTabEnter(tab);
  useFocusEffect(enter.run);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsetY = useRef(0);
  const [y] = useState(() => new Animated.Value(0));
  const [onScroll] = useState(() => Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
    useNativeDriver: true,
    listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => { offsetY.current = e.nativeEvent.contentOffset.y; },
  }));
  const barTitle = header ? compactTitle ?? title : undefined;
  const dragging = useRef(false);
  const [pulling, setPulling] = useState(false);
  void refreshing;
  const busy = pulling;

  // iOS laisse parfois le contenu décalé vers le bas après un « tirer pour
  // actualiser » (quand le chargement finit trop vite ou pendant que le doigt
  // tire encore). On garde l'indicateur au moins 700 ms, puis on remet
  // l'écran en place si besoin.
  const settle = useCallback(() => {
    setTimeout(() => {
      if (!dragging.current && offsetY.current < 0) scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 350);
  }, []);
  const handleRefresh = useCallback(async () => {
    if (!onRefresh) return;
    setPulling(true);
    const started = Date.now();
    try {
      await onRefresh();
    } finally {
      const wait = Math.max(0, 700 - (Date.now() - started));
      setTimeout(() => {
        setPulling(false);
        settle();
      }, wait);
    }
  }, [onRefresh, settle]);

  return (
    <Animated.View style={[styles.screen, { paddingTop: header ? insets.top : 0 }, enter.style]}>
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onScrollBeginDrag={() => { dragging.current = true; }}
      onScrollEndDrag={() => { dragging.current = false; if (!pulling) settle(); }}
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: header ? 14 : 12,
        // iPhone : la barre d'onglets native ajoute déjà sa marge au défilement.
        paddingBottom: Platform.OS === 'ios' ? 32 : insets.bottom + 84,
        paddingHorizontal: 20,
      }}
      refreshControl={onRefresh ? <RefreshControl refreshing={busy} onRefresh={handleRefresh} tintColor={accent} /> : undefined}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      // Laisse iOS ajouter la place de la barre d'onglets (Liquid Glass) en bas.
      contentInsetAdjustmentBehavior="automatic"
    >
      {onBack ? (
        <View style={{ marginBottom: 10, alignSelf: 'flex-start' }}>
          <IconButton icon="chevronLeft" onPress={onBack} />
        </View>
      ) : null}
      {title ? (
        <FadeIn style={styles.header} distance={8}>
          <View style={{ flex: 1 }}>
            {/* Le grand titre s'étire un peu quand on tire l'écran vers le bas. */}
            <Animated.View
              style={{
                transformOrigin: 'left bottom',
                transform: [{ scale: y.interpolate({ inputRange: [-120, 0], outputRange: [1.1, 1], extrapolate: 'clamp' }) }],
              }}
            >
              <Txt variant="largeTitle">{title}</Txt>
            </Animated.View>
            {subtitle ? <Txt variant="callout" muted style={{ marginTop: 2 }}>{subtitle}</Txt> : null}
          </View>
          {right}
        </FadeIn>
      ) : null}
      {children}
    </Animated.ScrollView>
    {barTitle ? (
      // Barre réduite : apparaît quand le grand titre passe sous le haut de l'écran.
      <Animated.View
        pointerEvents="none"
        style={[styles.compact, {
          height: insets.top + 44, paddingTop: insets.top,
          opacity: y.interpolate({ inputRange: [26, 54], outputRange: [0, 1], extrapolate: 'clamp' }),
        }]}
      >
        {Platform.OS === 'ios' ? <BlurView tint="systemChromeMaterialDark" intensity={90} style={StyleSheet.absoluteFill} /> : null}
        <Animated.View style={{ transform: [{ translateY: y.interpolate({ inputRange: [26, 60], outputRange: [8, 0], extrapolate: 'clamp' }) }] }}>
          <Txt variant="headline" numberOfLines={1}>{barTitle}</Txt>
        </Animated.View>
      </Animated.View>
    ) : null}
    <KeyboardBar />
    </Animated.View>
  );
}

export function Card({ children, style, onPress, padded = true }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; padded?: boolean;
}) {
  const base = [styles.card, padded && { padding: 16 }, style];
  if (onPress) {
    return (
      <PressScale onPress={onPress} style={base} scaleTo={0.975}>
        {children}
      </PressScale>
    );
  }
  return <View style={base}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={[styles.row, { marginTop: 26, marginBottom: 8, paddingHorizontal: 4 }]}>
      <Txt variant="overline" muted style={{ flex: 1 }}>{children}</Txt>
      {right}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: inset }} />;
}

/** Ligne de liste type « Réglages » (dans une Card padded={false}). */
export function ListRow({ icon, label, value, onPress, color, chevron = true, children }: {
  icon?: IconName; label: string; value?: string; onPress?: () => void; color?: string; chevron?: boolean;
  children?: React.ReactNode;
}) {
  const content = (
    <View style={[styles.row, { paddingHorizontal: 16, minHeight: 52, gap: 12 }]}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: alpha(color ?? colors.muted, 0.16) }]}>
          <Icon name={icon} size={17} color={color ?? colors.muted} />
        </View>
      ) : null}
      <Txt variant="headline" weight="500" color={color === colors.bad ? colors.bad : undefined} style={{ flex: 1 }}>{label}</Txt>
      {children}
      {value ? <Txt variant="callout" muted>{value}</Txt> : null}
      {onPress && chevron ? <Icon name="chevronRight" size={16} color={colors.faint} /> : null}
    </View>
  );
  if (!onPress) return content;
  return <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: colors.surface2 }}>{content}</Pressable>;
}

/* ---------- Contrôles ---------- */

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { accent } = useSession();
  const bg = variant === 'primary' ? accent : variant === 'danger' ? alpha(colors.bad, 0.12) : colors.surface2;
  const custom = StyleSheet.flatten(style)?.backgroundColor;
  const fg = variant === 'primary' ? textOn(typeof custom === 'string' ? custom : accent) : variant === 'danger' ? colors.bad : colors.text;
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} color={fg} size={18} /> : null}
          <Text style={{ color: fg, fontSize: 17, fontWeight: '600', letterSpacing: -0.4 }}>{label}</Text>
        </>
      )}
    </PressScale>
  );
}

/** Contrôle segmenté pleine largeur, avec une pastille qui glisse. */
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: index, ...spring.snappy }).start();
  }, [index, x]);
  const segW = width / options.length;
  return (
    <View style={styles.segmented} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 4)}>
      {width > 0 ? (
        <Animated.View
          style={[styles.segmentThumb, { width: segW, transform: [{ translateX: Animated.multiply(x, segW) }] }]}
        />
      ) : null}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={styles.segment}>
            <Txt variant="caption" weight={active ? '600' : '500'} size={13} color={active ? colors.text : colors.muted} numberOfLines={1}>
              {o.label}{o.count ? ` (${o.count})` : ''}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fond coloré qui apparaît en fondu derrière un élément sélectionné. */
export function Fill({ on, color }: { on: boolean; color: string }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: 220, easing: ease.out, useNativeDriver: true }).start();
  }, [on, v]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: v }]} />;
}

/** Puces défilantes (périodes…). */
export function Chips<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const { accent } = useSession();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -20 }}>
      <View style={{ width: 12 }} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <PressScale key={o.value} onPress={() => onChange(o.value)} style={styles.chip}>
            <Fill on={active} color={accent} />
            <Txt variant="callout" weight="600" color={active ? textOn(accent) : colors.muted}>{o.label}</Txt>
          </PressScale>
        );
      })}
      <View style={{ width: 12 }} />
    </ScrollView>
  );
}

export function IconButton({ icon, onPress, color }: { icon: IconName; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color={color ?? colors.text} size={18} />
    </Pressable>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: alpha(color, 0.16), borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Txt variant="caption" weight="600" color={color} style={{ fontSize: 12 }}>{label}</Txt>
    </View>
  );
}

/* ---------- Avatars ---------- */

/** Avatar du profil : photo, sinon initiales sur la couleur d'accent. */
export function Avatar({ size = 44 }: { size?: number }) {
  const { profile, student, accent } = useSession();
  const name = profile?.pseudo || `${student?.prenom ?? ''} ${student?.nom ?? ''}`;
  if (profile?.avatarUri) {
    return <Image source={{ uri: profile.avatarUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  return <Monogram name={name} size={size} color={accent} />;
}

export function Monogram({ name, size = 40, color }: { name: string; size?: number; color?: string }) {
  const c = color ?? hashColor(name);
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(c, 0.2) }]}>
      <Text style={{ color: c, fontSize: size * 0.38, fontWeight: '700' }}>{initials(name)}</Text>
    </View>
  );
}

/* ---------- États ---------- */

/** Bloc gris animé affiché pendant le chargement. */
export function Skeleton({ height = 16, width = '100%', radius: r = 8, style }: {
  height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle>;
}) {
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ height, width, borderRadius: r, backgroundColor: colors.surface2, opacity: o }, style]} />;
}

/** Liste de cartes squelettes. */
export function SkeletonList({ count = 4, height = 72 }: { count?: number; height?: number }) {
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} style={{ height, justifyContent: 'center', gap: 8 }}>
          <Skeleton width="45%" height={14} />
          <Skeleton width="75%" height={11} />
        </Card>
      ))}
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
      <View style={[styles.center, { width: 44, height: 44, borderRadius: 22, backgroundColor: alpha(colors.bad, 0.14) }]}>
        <Icon name="alert" color={colors.bad} size={20} />
      </View>
      <Txt variant="headline">Chargement impossible</Txt>
      <Txt variant="callout" muted style={{ textAlign: 'center' }}>{message}</Txt>
      {onRetry ? <Button label="Réessayer" variant="secondary" onPress={onRetry} style={{ marginTop: 6, height: 42 }} /> : null}
    </Card>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <FadeIn>
    <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 32 }}>
      <View style={[styles.center, { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface2, marginBottom: 6 }]}>
        <Icon name={icon} color={colors.muted} size={22} />
      </View>
      <Txt variant="headline">{title}</Txt>
      {text ? <Txt variant="callout" muted style={{ textAlign: 'center' }}>{text}</Txt> : null}
    </Card>
    </FadeIn>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12 },
  compact: {
    position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: Platform.OS === 'ios' ? alpha(colors.bg, 0.5) : alpha(colors.bg, 0.96),
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden',
  },
  button: {
    height: 50, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingHorizontal: 18,
  },
  segmented: {
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 9, padding: 2,
  },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 7 },
  segmentThumb: { position: 'absolute', top: 2, bottom: 2, left: 2, borderRadius: 7, backgroundColor: colors.surface3 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface, overflow: 'hidden',
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
