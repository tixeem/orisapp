import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlacesProvider } from '../store/places';

export default function Root() {
  return (
    <SafeAreaProvider>
      <PlacesProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#080D18' }, animationDuration: 350 }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="reglages" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="villes" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
        </Stack>
      </PlacesProvider>
    </SafeAreaProvider>
  );
}
