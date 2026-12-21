import { BlurView } from 'expo-blur';
import { Redirect } from 'expo-router';
import { NativeTabs, type SFSymbolIcon } from 'expo-router/native-tabs';
import { Tabs } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { tabNav } from '../../components/motion';
import { useAccount } from '../../store/account';
import { alpha, colors } from '../../theme';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'aujourdhui', label: "Aujourd'hui", icon: 'home' },
  { name: 'calendrier', label: 'Calendrier', icon: 'calendar' },
  { name: 'compte', label: 'Compte', icon: 'user' },
];

/** L'icône de l'onglet choisi fait un petit rebond. */
function TabIcon({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const prev = useRef(focused);
  useEffect(() => {
    if (focused && !prev.current) {
      v.setValue(0.82);
      Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 14 }).start();
    }
    prev.current = focused;
  }, [focused, v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** Barre d'onglets façon iOS : pleine largeur, floutée, filet en haut. */
function TabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const { accent } = useAccount();
  const insets = useSafeAreaInsets();
  const content = (
    <View style={[s.row, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {TABS.map((tab, i) => {
        const focused = i === index;
        return (
          <Pressable
            key={tab.name}
            style={s.item}
            onPress={() => {
              if (Platform.OS === 'ios' && !focused) Haptics.selectionAsync().catch(() => {});
              onSelect(i);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
          >
            <TabIcon focused={focused}>
              <Icon name={tab.icon} color={focused ? accent : colors.faint} size={25} strokeWidth={focused ? 2.1 : 1.8} />
            </TabIcon>
            <Text style={[s.label, { color: focused ? accent : colors.faint }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <View style={s.wrap}>
      {Platform.OS === 'ios' ? (
        <BlurView tint="systemChromeMaterialDark" intensity={100}>{content}</BlurView>
      ) : (
        <View style={{ backgroundColor: alpha(colors.surface, 0.98) }}>{content}</View>
      )}
    </View>
  );
}

export default function TabsLayout() {
  const { ready, account } = useAccount();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Logo size={88} spinning />
      </View>
    );
  }
  if (!account) return <Redirect href="/bienvenue" />;

  // Sur iPhone : vraie barre d'onglets iOS (Liquid Glass sur iOS 26, icônes SF Symbols).
  if (Platform.OS === 'ios') return <IosTabs />;

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg }, animation: 'none' }}
      tabBar={({ state, navigateToTab }) => {
        const index = TABS.findIndex((t) => t.name === state.routes[state.index]?.name);
        tabNav.index = Math.max(0, index);
        return (
          <TabBar
            index={Math.max(0, index)}
            onSelect={(i) => {
              const route = state.routes.find((r) => r.name === TABS[i].name);
              if (route && i !== index) {
                tabNav.dir = i > index ? 1 : -1;
                tabNav.pending = true;
                navigateToTab(route.key);
              }
            }}
          />
        );
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} />
      ))}
    </Tabs>
  );
}

const SF: Record<string, SFSymbolIcon['sf']> = {
  aujourdhui: { default: 'sun.max', selected: 'sun.max.fill' },
  calendrier: { default: 'calendar', selected: 'calendar' },
  compte: { default: 'person.crop.circle', selected: 'person.crop.circle.fill' },
};

function IosTabs() {
  const { accent } = useAccount();
  return (
    <NativeTabs
      tintColor={accent}
      iconColor={{ default: colors.muted, selected: accent }}
      labelStyle={{ default: { color: colors.muted }, selected: { color: accent } }}
      minimizeBehavior="onScrollDown"
    >
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name} contentStyle={{ backgroundColor: colors.bg }}>
          <NativeTabs.Trigger.Icon sf={SF[t.name]} />
          <NativeTabs.Trigger.Label>{t.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong,
  },
  row: { flexDirection: 'row', paddingTop: 7 },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontSize: 10, fontWeight: '500', letterSpacing: 0.1 },
});
