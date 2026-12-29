import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ensureHandler } from '../api/rappels';
import { OrisProvider } from '../store/oris';
import { colors } from '../theme';

export default function RootLayout() {
  useEffect(() => ensureHandler(), []);
  return (
    <SafeAreaProvider>
      <OrisProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="bienvenue" options={{ animation: 'fade' }} />
          <Stack.Screen name="oris" options={{ animation: 'fade' }} />
          <Stack.Screen name="reglages" options={{ presentation: 'modal' }} />
          <Stack.Screen name="memoire" options={{ presentation: 'modal' }} />
          <Stack.Screen name="cle" options={{ presentation: 'modal' }} />
        </Stack>
      </OrisProvider>
    </SafeAreaProvider>
  );
}
