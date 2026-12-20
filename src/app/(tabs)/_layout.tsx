import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/Icon';
import { useSession } from '../../store/session';
import { alpha, colors } from '../../theme';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'accueil', label: 'Accueil', icon: 'home' },
  { name: 'notes', label: 'Notes', icon: 'chart' },
  { name: 'devoirs', label: 'Devoirs', icon: 'book' },
  { name: 'planning', label: 'Planning', icon: 'calendar' },
  { name: 'messages', label: 'Messages', icon: 'mail' },
];

export default function TabsLayout() {
  const { ready, student, profile, accent } = useSession();
  const insets = useSafeAreaInsets();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!student) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/profil?setup=1" />;

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={({ state, navigateToTab }) => (
        <View style={[s.bar, { bottom: Math.max(insets.bottom, 12) }]}>
          {state.routes.map((route, i) => {
            const tab = TABS.find((t) => t.name === route.name);
            if (!tab) return null;
            const focused = state.index === i;
            return (
              <Pressable
                key={route.key}
                style={s.item}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync();
                  if (!focused) navigateToTab(route.key);
                }}
              >
                <View style={[s.pill, focused && { backgroundColor: alpha(accent, 0.18) }]}>
                  <Icon name={tab.icon} color={focused ? accent : colors.muted} size={22} />
                </View>
                <Text style={[s.label, { color: focused ? colors.text : colors.muted }]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} />
      ))}
    </Tabs>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute', left: 14, right: 14, flexDirection: 'row', backgroundColor: alpha(colors.surface, 0.97),
    borderRadius: 28, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 4,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12,
  },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  pill: { width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '600' },
});
