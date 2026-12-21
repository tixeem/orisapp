import '../utils/legacyEvents';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AccountProvider } from '../store/account';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AccountProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            fullScreenGestureEnabled: true,
            animationDuration: 320,
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="bienvenue" options={{ animation: 'fade' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="evenement" options={{ presentation: 'modal' }} />
          <Stack.Screen name="details" options={{ presentation: 'modal' }} />
          <Stack.Screen name="recherche" options={{ presentation: 'modal' }} />
          <Stack.Screen name="agenda" options={{ presentation: 'modal' }} />
          <Stack.Screen name="profil" options={{ presentation: 'modal' }} />
        </Stack>
      </AccountProvider>
    </SafeAreaProvider>
  );
}
