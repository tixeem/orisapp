import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { FadeIn, PressScale } from '../components/motion';
import { Monogram, Txt } from '../components/ui';
import { useAccount } from '../store/account';
import { colors, textOn } from '../theme';
import { cap } from '../utils/date';

/** Modifier le prénom et le nom du compte local. */
export default function Profil() {
  const insets = useSafeAreaInsets();
  const { account, accent, updateAccount } = useAccount();
  const [prenom, setPrenom] = useState(account?.prenom ?? '');
  const [nom, setNom] = useState(account?.nom ?? '');

  function save() {
    if (!prenom.trim()) return;
    updateAccount({ prenom: cap(prenom.trim()), nom: nom.trim() });
    router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 80 }}>
          <Txt variant="body" color={accent}>Annuler</Txt>
        </Pressable>
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Mon profil</Txt>
        <View style={{ width: 80, alignItems: 'flex-end' }}>
          <PressScale onPress={save} style={[s.saveBtn, { backgroundColor: prenom.trim() ? accent : colors.surface2 }]}>
            <Txt variant="callout" weight="700" color={prenom.trim() ? textOn(accent) : colors.muted}>OK</Txt>
          </PressScale>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <FadeIn style={{ alignItems: 'center', marginVertical: 22 }}>
          <Monogram name={`${prenom} ${nom}`.trim() || '?'} size={92} color={accent} />
        </FadeIn>
        <FadeIn delay={50}>
          <View style={s.card}>
            <Input value={prenom} onChangeText={setPrenom} placeholder="Prénom" placeholderTextColor={colors.faint} style={s.input} autoCapitalize="words" />
            <View style={s.sep} />
            <Input value={nom} onChangeText={setNom} placeholder="Nom (facultatif)" placeholderTextColor={colors.faint} style={s.input} autoCapitalize="words" />
          </View>
          <Txt variant="caption" muted style={{ marginTop: 8, marginHorizontal: 6 }}>
            Ton compte est enregistré uniquement sur ce téléphone.
          </Txt>
        </FadeIn>
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10 },
  saveBtn: { height: 32, paddingHorizontal: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 14 },
  input: { color: colors.text, fontSize: 17, paddingHorizontal: 16, height: 52 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: 16 },
});
