import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { Message } from '../store/oris';
import { alpha, colors, textOn } from '../theme';
import { Icon } from './Icon';
import { FadeIn } from './motion';
import { Txt } from './ui';

export const Bubble = React.memo(function Bubble({ m, accent, onRetry }: { m: Message; accent: string; onRetry: (id: string) => void }) {
  if (m.role === 'user') {
    return (
      <FadeIn style={[styles.user, { backgroundColor: accent }]}>
        <Txt color={textOn(accent)} style={{ lineHeight: 23 }}>{m.text}</Txt>
      </FadeIn>
    );
  }
  if (m.role === 'erreur') {
    return (
      <FadeIn style={styles.error}>
        <Icon name="alert" size={17} color={colors.bad} />
        <Txt variant="callout" color={colors.bad} style={{ flex: 1, lineHeight: 20 }}>{m.text}</Txt>
        <Pressable onPress={() => onRetry(m.id)} hitSlop={12} accessibilityRole="button">
          <Txt variant="callout" weight="600">Réessayer</Txt>
        </Pressable>
      </FadeIn>
    );
  }
  return (
    <FadeIn style={{ alignSelf: 'stretch', paddingRight: 24 }}>
      <Txt style={{ lineHeight: 25 }}>{m.text}</Txt>
      {m.sources?.length ? (
        <View style={styles.sources}>
          {m.sources.map((s) => (
            <Pressable
              key={s.url} onPress={() => { Linking.openURL(s.url).catch(() => {}); }} accessibilityRole="link"
              style={({ pressed }) => [styles.source, pressed && { opacity: 0.6 }]}
            >
              <Txt variant="caption" muted numberOfLines={1}>{s.title}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </FadeIn>
  );
});

const styles = StyleSheet.create({
  user: { alignSelf: 'flex-end', maxWidth: '82%', paddingHorizontal: 15, paddingVertical: 9, borderRadius: 20, borderBottomRightRadius: 6 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 14, backgroundColor: alpha(colors.bad, 0.12) },
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 },
  source: { maxWidth: 200, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surface },
});
