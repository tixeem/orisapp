import '../utils/legacyEvents';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../store/session';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            // Retour en glissant depuis n'importe où sur l'écran, comme dans les apps Apple.
            fullScreenGestureEnabled: true,
            animationDuration: 350,
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="profil" options={{ presentation: 'modal' }} />
          <Stack.Screen name="fiche/[id]" options={{ headerShown: true, title: '', headerBackTitle: 'Cours' }} />
          <Stack.Screen name="revision" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
          <Stack.Screen name="gemini" options={{ presentation: 'modal' }} />
          <Stack.Screen name="accueil-reglages" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom', gestureEnabled: false }} />
          <Stack.Screen name="nouveau-message" options={{ presentation: 'modal' }} />
          <Stack.Screen name="simulateur" options={{ presentation: 'modal' }} />
          <Stack.Screen name="travail" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
          <Stack.Screen name="message/[id]" options={{ headerShown: true, title: 'Message', headerBackTitle: 'Retour' }} />
          <Stack.Screen name="matiere/[code]" options={{ headerShown: true, title: '', headerBackTitle: 'Notes' }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
