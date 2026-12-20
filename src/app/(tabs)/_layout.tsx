import { BlurView } from 'expo-blur';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/Icon';
import { useSession } from '../../store/session';
import { alpha, colors } from '../../theme';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'accueil', label: 'Accueil', icon: 'home' },
  { name: 'notes', label: 'Notes', icon: 'chart' },
  { name: 'cours', label: 'Cours', icon: 'cards' },
  { name: 'devoirs', label: 'Devoirs', icon: 'book' },
  { name: 'planning', label: 'Planning', icon: 'calendar' },
];

function TabBar({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const { accent } = useSession();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.spring(x, { toValue: index, useNativeDriver: true, speed: 16, bounciness: 7 }).start();
  }, [index, x]);
  const itemW = w / TABS.length;

  const content = (
    <View style={s.row} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Animated.View
          style={[s.indicator, {
            width: itemW - 12,
            backgroundColor: alpha(accent, 0.16),
            transform: [{ translateX: Animated.add(Animated.multiply(x, itemW), 6) }],
          }]}
        />
      ) : null}
      {TABS.map((tab, i) => {
        const focused = i === index;
        return (
          <Pressable
            key={tab.name}
            style={s.item}
            onPress={() => {
              if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
              onSelect(i);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
          >
            <Icon name={tab.icon} color={focused ? accent : colors.muted} size={22} strokeWidth={focused ? 2.2 : 1.9} />
            <Text style={[s.label, { color: focused ? colors.text : colors.muted }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[s.wrap, { bottom: Math.max(insets.bottom - 6, 10) }]}>
      {Platform.OS === 'ios' ? (
        <BlurView tint="systemChromeMaterialDark" intensity={90} style={s.blur}>{content}</BlurView>
      ) : (
        <View style={[s.blur, { backgroundColor: alpha(colors.surface, 0.97) }]}>{content}</View>
      )}
    </View>
  );
}

export default function TabsLayout() {
  const { ready, student, profile } = useSession();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!student) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/profil?setup=1" />;

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={({ state, navigateToTab }) => {
        const index = TABS.findIndex((t) => t.name === state.routes[state.index]?.name);
        return (
          <TabBar
            index={Math.max(0, index)}
            onSelect={(i) => {
              const route = state.routes.find((r) => r.name === TABS[i].name);
              if (route && i !== index) navigateToTab(route.key);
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

const s = StyleSheet.create({
  wrap: {
    position: 'absolute', left: 12, right: 12, borderRadius: 30,
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 14,
  },
  blur: {
    borderRadius: 30, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  row: { flexDirection: 'row', paddingVertical: 8 },
  indicator: { position: 'absolute', top: 5, bottom: 5, left: 0, borderRadius: 22 },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 3 },
  label: { fontSize: 10.5, fontWeight: '600' },
});
