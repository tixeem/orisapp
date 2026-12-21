import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { T } from '../components/CityView';
import { animateLayout, FadeIn, PressScale } from '../components/motion';
import { Toggle } from '../components/Toggle';
import { UiIcon } from '../components/WeatherIcon';
import { DEFAULT_LAYOUT, Section, SECTIONS } from '../store/layout';
import { usePlaces } from '../store/places';

const BLUE = '#4A9BF5';

export default function Reglages() {
  const insets = useSafeAreaInsets();
  const { layout, setLayout } = usePlaces();
  const visible = layout.filter((s) => s.on).length;

  function commit(next: Section[]) {
    animateLayout(220);
    if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
    setLayout(next);
  }
  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= layout.length) return;
    const next = [...layout];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  }
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <PressScale onPress={close} style={s.close} hitSlop={8}>
          <UiIcon name="close" size={16} />
        </PressScale>
        <T size={17} weight="600" style={{ flex: 1, textAlign: 'center' }}>Modifier l&apos;accueil</T>
        <View style={{ width: 32 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }}>
        <FadeIn>
          <T size={15} color="rgba(255,255,255,0.6)" style={{ marginBottom: 14, marginHorizontal: 4, lineHeight: 20 }}>
            Choisis les blocs affichés sur l&apos;écran météo et leur ordre avec les flèches. Le réglage vaut pour toutes les villes.
          </T>
        </FadeIn>
        <FadeIn delay={60}>
          <View style={s.card}>
            {layout.map((sec, i) => {
              const meta = SECTIONS[sec.id];
              return (
                <View key={sec.id}>
                  {i > 0 ? <View style={s.divider} /> : null}
                  <View style={s.row}>
                    <View style={[s.icon, { backgroundColor: sec.on ? 'rgba(74,155,245,0.18)' : 'rgba(255,255,255,0.08)' }]}>
                      <UiIcon name={meta.icon} size={16} color={sec.on ? BLUE : 'rgba(255,255,255,0.5)'} />
                    </View>
                    <View style={{ flex: 1, opacity: sec.on ? 1 : 0.5 }}>
                      <T size={16} weight="500" lines={1}>{meta.label}</T>
                      <T size={12} color="rgba(255,255,255,0.55)" lines={1}>{meta.hint}</T>
                    </View>
                    <Arrow up disabled={i === 0} onPress={() => move(i, -1)} />
                    <Arrow disabled={i === layout.length - 1} onPress={() => move(i, 1)} />
                    <View style={{ marginLeft: 4 }}>
                      <Toggle
                        value={sec.on}
                        color={BLUE}
                        disabled={sec.on && visible <= 1}
                        onChange={(on) => commit(layout.map((x, k) => (k === i ? { ...x, on } : x)))}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </FadeIn>
        <FadeIn delay={120}>
          <PressScale onPress={() => commit(DEFAULT_LAYOUT)} style={s.reset}>
            <T size={16} weight="600">Rétablir l&apos;affichage par défaut</T>
          </PressScale>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

function Arrow({ up, disabled, onPress }: { up?: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityLabel={up ? 'Monter' : 'Descendre'}
      style={({ pressed }) => [s.arrow, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}
    >
      <Svg width={14} height={14} viewBox="0 0 24 24">
        <Path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  close: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: '#1C1C1E', borderRadius: 16, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.15)', marginLeft: 56 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, minHeight: 58 },
  icon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  arrow: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#2C2C2E', alignItems: 'center', justifyContent: 'center' },
  reset: { marginTop: 20, height: 50, borderRadius: 14, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' },
});
