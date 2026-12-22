import '../utils/legacyEvents';
import { DarkTheme, type ErrorBoundaryProps, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../store/session';
import { colors } from '../theme';

// Sans thème, le fond du navigateur est blanc : il se voyait pendant les chargements.
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text } };

/** Si un écran plante : un message lisible à la place d'un écran vide. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 28, gap: 10 }}>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: '700' }}>Oris a eu un problème</Text>
      <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>
        Réessaie. Si ça recommence, fais une capture de cet écran.
      </Text>
      <Text selectable style={{ color: colors.faint, fontSize: 13, lineHeight: 18 }}>
        {error.message}{'\n'}{Platform.OS} {String(Platform.Version ?? '')}
      </Text>
      <Pressable
        onPress={() => { retry(); }}
        style={{ height: 50, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}
      >
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>Réessayer</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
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
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
