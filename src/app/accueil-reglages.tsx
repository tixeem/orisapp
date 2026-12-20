import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { animateLayout } from '../components/motion';
import { Button, Card, Divider, IconButton, Txt } from '../components/ui';
import { DEFAULT_HOME, HOME_SECTIONS, HomeSection, normalizeHome } from '../store/home';
import { DEFAULT_PROFILE, useSession } from '../store/session';
import { alpha, colors } from '../theme';

export default function AccueilReglages() {
  const insets = useSafeAreaInsets();
  const { profile, student, saveProfile, accent } = useSession();
  const list = normalizeHome(profile?.home);

  function commit(next: HomeSection[]) {
    if (!student) return;
    animateLayout(220);
    if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
    saveProfile({ ...(profile ?? DEFAULT_PROFILE(student)), home: next });
  }

  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  }

  function toggle(i: number, on: boolean) {
    commit(list.map((s, k) => (k === i ? { ...s, on } : s)));
  }

  const visible = list.filter((s) => s.on).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Personnaliser l'accueil</Txt>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }}>
        <Txt variant="callout" muted style={{ marginBottom: 14 }}>
          Choisis les blocs affichés sur l'accueil et leur ordre avec les flèches.
        </Txt>
        <Card padded={false}>
          {list.map((s, i) => {
            const meta = HOME_SECTIONS[s.id];
            return (
              <View key={s.id}>
                {i > 0 ? <Divider inset={58} /> : null}
                <View style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: alpha(s.on ? accent : colors.muted, 0.16) }]}>
                    <Icon name={meta.icon} size={17} color={s.on ? accent : colors.muted} />
                  </View>
                  <View style={{ flex: 1, opacity: s.on ? 1 : 0.5 }}>
                    <Txt variant="headline" weight="500" numberOfLines={2}>{meta.label}</Txt>
                    <Txt variant="caption" muted numberOfLines={1} style={{ fontWeight: '400' }}>{meta.hint}</Txt>
                  </View>
                  <Arrow dir="up" disabled={i === 0} onPress={() => move(i, -1)} />
                  <Arrow dir="down" disabled={i === list.length - 1} onPress={() => move(i, 1)} />
                  <Switch
                    value={s.on}
                    onValueChange={(v) => toggle(i, v)}
                    disabled={s.on && visible <= 1}
                    trackColor={{ true: accent, false: colors.surface3 }}
                    style={{ marginLeft: 4 }}
                  />
                </View>
              </View>
            );
          })}
        </Card>
        <Button
          label="Rétablir l'accueil par défaut"
          variant="secondary"
          onPress={() => commit(DEFAULT_HOME)}
          style={{ marginTop: 20 }}
        />
      </ScrollView>
    </View>
  );
}

function Arrow({ dir, disabled, onPress }: { dir: 'up' | 'down'; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityLabel={dir === 'up' ? 'Monter' : 'Descendre'}
      style={({ pressed }) => [styles.arrow, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}
    >
      <View style={{ transform: [{ rotate: dir === 'up' ? '-90deg' : '90deg' }] }}>
        <Icon name="chevronRight" size={15} color={colors.text} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, minHeight: 60 },
  icon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  arrow: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
});
