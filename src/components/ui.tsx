import React from 'react';
import {
  ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextStyle,
  View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha, colors, radius } from '../theme';
import { useSession } from '../store/session';
import { Icon, IconName } from './Icon';

export function Screen({
  title, subtitle, right, children, refreshing, onRefresh, scroll = true,
}: {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { accent } = useSession();
  const header = title ? (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  ) : null;
  const pad = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 };
  if (!scroll) return <View style={[styles.screen, pad]}>{header}{children}</View>;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={pad}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={accent} /> : undefined}
    >
      {header}
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.8 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Txt({ children, style, muted, size, weight, numberOfLines }: {
  children: React.ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; size?: number;
  weight?: TextStyle['fontWeight']; numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ color: muted ? colors.muted : colors.text, fontSize: size ?? 15, fontWeight: weight ?? '400' }, style]}
    >
      {children}
    </Text>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { accent } = useSession();
  const bg = variant === 'primary' ? accent : variant === 'danger' ? alpha(colors.bad, 0.15) : colors.surface2;
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? colors.bad : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Icon name={icon} color={fg} size={18} /> : null}
          <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Rangée de choix horizontaux (filtres, périodes…). */
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const { accent } = useSession();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.chip, active && { backgroundColor: alpha(accent, 0.2), borderColor: accent }]}
          >
            <Text style={{ color: active ? colors.text : colors.muted, fontWeight: '600', fontSize: 14 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function IconButton({ icon, onPress, color }: { icon: IconName; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} color={color ?? colors.text} size={20} />
    </Pressable>
  );
}

export function Avatar({ size = 48 }: { size?: number }) {
  const { profile, accent } = useSession();
  const s = { width: size, height: size, borderRadius: size / 2 };
  if (profile?.avatarUri) return <Image source={{ uri: profile.avatarUri }} style={[s, { borderWidth: 2, borderColor: accent }]} />;
  return (
    <View style={[s, styles.center, { backgroundColor: alpha(accent, 0.25), borderWidth: 2, borderColor: accent }]}>
      <Text style={{ fontSize: size * 0.5 }}>{profile?.emoji ?? '🙂'}</Text>
    </View>
  );
}

export function Loading() {
  const { accent } = useSession();
  return (
    <View style={[styles.center, { paddingVertical: 60 }]}>
      <ActivityIndicator color={accent} size="large" />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 12, borderColor: alpha(colors.bad, 0.4) }}>
      <Icon name="alert" color={colors.bad} size={28} />
      <Txt style={{ textAlign: 'center' }}>{message}</Txt>
      {onRetry ? <Button label="Réessayer" variant="ghost" onPress={onRetry} /> : null}
    </Card>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 36 }}>
      <Icon name={icon} color={colors.faint} size={40} strokeWidth={1.6} />
      <Txt size={18} weight="700">{title}</Txt>
      {text ? <Txt muted style={{ textAlign: 'center' }}>{text}</Txt> : null}
    </Card>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={[styles.row, { marginTop: 22, marginBottom: 10 }]}>
      <Txt size={13} weight="700" muted style={{ flex: 1, letterSpacing: 1, textTransform: 'uppercase' }}>{children}</Txt>
      {right}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, gap: 12 },
  title: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 2 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.border,
  },
  button: {
    height: 52, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingHorizontal: 18,
  },
  chip: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
