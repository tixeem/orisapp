import React, { forwardRef } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOris } from '../store/oris';
import { alpha, colors, radius, textOn, type, TypeName } from '../theme';
import { Icon, IconName } from './Icon';
import { PressScale } from './motion';

export function Txt({ children, style, variant = 'body', color, muted, numberOfLines, weight }: {
  children: React.ReactNode; style?: StyleProp<TextStyle>; variant?: TypeName; color?: string; muted?: boolean;
  numberOfLines?: number; weight?: TextStyle['fontWeight'];
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[type[variant], { color: color ?? (muted ? colors.muted : colors.text) }, weight != null && { fontWeight: weight }, style]}
    >
      {children}
    </Text>
  );
}

export const Input = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps>(function Input(props, ref) {
  return <TextInput ref={ref} keyboardAppearance="dark" placeholderTextColor={colors.muted} {...props} />;
});

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Txt variant="overline" muted style={{ marginTop: 26, marginBottom: 8, paddingHorizontal: 4 }}>{children}</Txt>;
}

export function Note({ children }: { children: React.ReactNode }) {
  return <Txt variant="caption" muted style={{ marginTop: 8, paddingHorizontal: 4, lineHeight: 18 }}>{children}</Txt>;
}

export function Divider({ inset = 16 }: { inset?: number }) {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: inset }} />;
}

export function Row({ icon, label, detail, value, onPress, color, right }: {
  icon?: IconName; label: string; detail?: string; value?: string; onPress?: () => void; color?: string; right?: React.ReactNode;
}) {
  const content = (
    <View style={styles.row}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: alpha(color ?? colors.muted, 0.16) }]}>
          <Icon name={icon} size={17} color={color ?? colors.muted} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt weight="500" color={color === colors.bad ? colors.bad : undefined}>{label}</Txt>
        {detail ? <Txt variant="caption" muted style={{ marginTop: 2, lineHeight: 17 }}>{detail}</Txt> : null}
      </View>
      {value ? <Txt variant="callout" muted>{value}</Txt> : null}
      {right ?? (onPress ? <Icon name="chevronRight" size={16} color={colors.faint} /> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { backgroundColor: colors.surface2 }}>
      {content}
    </Pressable>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { accent } = useOris();
  const bg = variant === 'primary' ? accent : variant === 'danger' ? alpha(colors.bad, 0.14) : colors.surface2;
  const fg = variant === 'primary' ? textOn(accent) : variant === 'danger' ? colors.bad : colors.text;
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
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

/** Écran présenté en feuille : titre, bouton fermer, contenu défilant. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.sheetTop}>
        <View style={{ width: 36 }} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>{title}</Txt>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer" style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
          <Icon name="close" size={16} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 4, paddingBottom: insets.bottom + 32, width: '100%', maxWidth: 640, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11, minHeight: 52, gap: 12 },
  rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  button: { height: 50, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  sheetTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
});
