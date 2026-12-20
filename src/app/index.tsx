import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { Loading } from '../components/ui';
import { useSession } from '../store/session';
import { colors } from '../theme';

/** Aiguillage : connexion → création du profil → appli. */
export default function Index() {
  const { ready, student, profile } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <Loading />
      </View>
    );
  }
  if (!student) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/profil?setup=1" />;
  return <Redirect href="/accueil" />;
}
