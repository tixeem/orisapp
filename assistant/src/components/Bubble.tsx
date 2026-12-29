import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, View } from 'react-native';
import { DONE_LABELS } from '../api/oris';
import type { Message } from '../store/oris';
import { alpha, colors, textOn } from '../theme';
import { Icon, IconName } from './Icon';
import { FadeIn, reduceMotion } from './motion';
import { Txt } from './ui';

const ACTION_ICONS: Record<string, IconName> = { retenir: 'memory', oublier: 'memory', creer_rappel: 'bell', annuler_rappel: 'bell', ouvrir_appli: 'app' };

/** Trois points qui ondulent : quelque chose arrive. */
export function Dots({ color, size = 7 }: { color: string; size?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.7, height: 23, alignItems: 'center' }}>
      {[0, 1, 2].map((i) => {
        const at = 0.12 + i * 0.16;
        return (
          <Animated.View
            key={i}
            style={{
              width: size, height: size, borderRadius: size / 2, backgroundColor: color,
              opacity: v.interpolate({ inputRange: [0, at, at + 0.2, at + 0.4, 1], outputRange: [0.3, 0.3, 1, 0.3, 0.3] }),
              transform: [{ translateY: v.interpolate({ inputRange: [0, at, at + 0.2, at + 0.4, 1], outputRange: [0, 0, -3, 0, 0] }) }],
            }}
          />
        );
      })}
    </View>
  );
}

export const Draft = React.memo(function Draft({ text }: { text: string }) {
  return <View style={styles.oris}><Txt variant="speech">{text}</Txt></View>;
});

export const Bubble = React.memo(function Bubble({ m, accent, last, onRetry, onReplay }: {
  m: Message; accent: string; last: boolean; onRetry: (id: string) => void; onReplay: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  if (m.role === 'user') {
    return (
      <FadeIn style={[styles.user, { backgroundColor: accent }]}>
        {m.pending ? <Dots color={textOn(accent)} /> : <Txt color={textOn(accent)} style={{ lineHeight: 23 }}>{m.text}</Txt>}
      </FadeIn>
    );
  }
  if (m.role === 'erreur') {
    return (
      <FadeIn style={styles.error}>
        <Icon name="alert" size={18} color={colors.bad} />
        <Txt variant="callout" style={{ flex: 1, lineHeight: 20 }}>{m.text}</Txt>
        <Pressable onPress={() => onRetry(m.id)} hitSlop={12} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Txt variant="callout" weight="600" color={colors.bad}>Réessayer</Txt>
        </Pressable>
      </FadeIn>
    );
  }
  // Pas d'apparition animée ici : le texte était déjà à l'écran pendant qu'il s'écrivait.
  return (
    <View style={styles.oris}>
      <Txt variant="speech">{m.text}</Txt>
      {m.actions?.length || m.sources?.length ? (
        <View style={styles.chips}>
          {m.actions?.map((a) => (
            <View key={a} style={[styles.chip, { backgroundColor: alpha(accent, 0.18) }]}>
              <Icon name={ACTION_ICONS[a] ?? 'check'} size={15} color={accent} weight="semibold" />
              <Txt variant="caption" weight="600">{DONE_LABELS[a] ?? a}</Txt>
            </View>
          ))}
          {m.sources?.map((s) => (
            <Pressable
              key={s.url} onPress={() => { Linking.openURL(s.url).catch(() => {}); }} accessibilityRole="link"
              style={({ pressed }) => [styles.chip, { backgroundColor: colors.surface }, pressed && { opacity: 0.6 }]}
            >
              <Icon name="globe" size={14} color={colors.muted} />
              <Txt variant="caption" muted numberOfLines={1} style={{ maxWidth: 190 }}>{s.title}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
      {last ? (
        <FadeIn style={styles.tools}>
          <Pressable onPress={() => onReplay(m.text)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Réécouter" style={({ pressed }) => pressed && { opacity: 0.5 }}>
            <Icon name="speaker" size={18} color={colors.muted} />
          </Pressable>
          <Pressable
            onPress={() => { Clipboard.setStringAsync(m.text).then(() => setCopied(true)).catch(() => {}); }} hitSlop={10}
            accessibilityRole="button" accessibilityLabel={copied ? 'Copié' : 'Copier'} style={({ pressed }) => pressed && { opacity: 0.5 }}
          >
            <Icon name={copied ? 'check' : 'copy'} size={18} color={copied ? colors.good : colors.muted} />
          </Pressable>
        </FadeIn>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  user: { alignSelf: 'flex-end', maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, borderBottomRightRadius: 7 },
  oris: { alignSelf: 'stretch', paddingRight: 20 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14, borderRadius: 16, backgroundColor: alpha(colors.bad, 0.14) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  tools: { flexDirection: 'row', gap: 22, marginTop: 14 },
});
