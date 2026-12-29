import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyForm } from '../components/KeyForm';
import { FadeIn } from '../components/motion';
import { Orb } from '../components/Orb';
import { Input, Txt } from '../components/ui';
import { useOris } from '../store/oris';
import { colors, radius } from '../theme';

export default function Bienvenue() {
  const insets = useSafeAreaInsets();
  const { accent, settings, update } = useOris();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 24, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, width: '100%', maxWidth: 560, alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={{ alignItems: 'center' }}>
        <Orb size={190} phase="repos" volume={0} color={accent} />
      </View>
      <FadeIn>
        <Txt variant="largeTitle" style={{ textAlign: 'center' }}>Je suis Oris</Txt>
        <Txt muted style={{ textAlign: 'center', marginTop: 6, lineHeight: 23 }}>
          Parle-moi, je réponds, je retiens et je m&apos;occupe du reste.
        </Txt>
        <Input
          value={settings.nom}
          onChangeText={(nom) => update({ nom })}
          placeholder="Comment je t'appelle ?"
          accessibilityLabel="Ton prénom"
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={30}
          returnKeyType="done"
          style={styles.name}
        />
        <Txt variant="title" style={{ marginTop: 30 }}>Donne-moi un cerveau</Txt>
        <Txt variant="callout" muted style={{ marginTop: 4, lineHeight: 21 }}>Je réfléchis avec Gemini. La clé est gratuite, sans carte bancaire.</Txt>
        <KeyForm onDone={() => router.replace('/oris')} />
      </FadeIn>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  name: {
    height: 52, marginTop: 24, paddingHorizontal: 16, borderRadius: radius.md, color: colors.text, fontSize: 17, textAlign: 'center',
    backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
});
