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
          }}
        >
          <Stack.Screen name="profil" options={{ presentation: 'modal' }} />
          <Stack.Screen name="fiche/[subject]" options={{ headerShown: true, title: '', headerBackTitle: 'Cours', headerTransparent: false }} />
          <Stack.Screen name="revision" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
          <Stack.Screen name="ma-fiche" options={{ presentation: 'modal' }} />
          <Stack.Screen name="message/[id]" options={{ headerShown: true, title: 'Message', headerBackTitle: 'Retour' }} />
          <Stack.Screen name="matiere/[code]" options={{ headerShown: true, title: '', headerBackTitle: 'Notes' }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
