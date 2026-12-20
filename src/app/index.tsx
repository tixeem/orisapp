import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Logo } from '../components/Logo';
import { useSession } from '../store/session';
import { colors } from '../theme';

/** Aiguillage : connexion → configuration du profil → appli. */
export default function Index() {
  const { ready, student, profile } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <Logo size={80} />
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }
  if (!student) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/profil?setup=1" />;
  return <Redirect href="/accueil" />;
}
