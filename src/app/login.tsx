import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LoginNeeds2FA } from '../api/ecoledirecte';
import { Icon } from '../components/Icon';
import { Button, Card, Txt } from '../components/ui';
import { useSession } from '../store/session';
import { alpha, ACCENTS, colors, radius } from '../theme';

export default function Login() {
  const insets = useSafeAreaInsets();
  const { signIn, answer2fa, startDemo } = useSession();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<LoginNeeds2FA | null>(null);
  const [choice, setChoice] = useState<string | null>(null);

  const done = () => router.replace('/');

  async function submit() {
    if (!id.trim() || !pw) return setError('Entre ton identifiant et ton mot de passe.');
    setBusy(true);
    setError(null);
    try {
      const c = await signIn(id.trim(), pw);
      if (c) setChallenge(c);
      else done();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function submit2fa() {
    if (!challenge || !choice) return;
    setBusy(true);
    setError(null);
    try {
      await answer2fa(challenge, choice);
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vérification impossible.');
      setChallenge(null);
      setChoice(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: 22, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 30, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.logo}>
          <Text style={{ fontSize: 34 }}>🪐</Text>
        </View>
        <Txt size={36} weight="800" style={{ letterSpacing: -1 }}>Oris</Txt>
        <Txt muted size={16} style={{ marginBottom: 14 }}>
          Tes notes, devoirs, cours et messages École Directe, dans une appli simple.
        </Txt>

        {challenge ? (
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="user" color={ACCENTS.violet} />
              <Txt weight="700" size={17} style={{ flex: 1 }}>Vérification École Directe</Txt>
            </View>
            <Txt muted>{challenge.question}</Txt>
            <View style={{ gap: 8 }}>
              {challenge.choices.map((c) => {
                const active = choice === c.raw;
                return (
                  <Pressable
                    key={c.raw}
                    onPress={() => setChoice(c.raw)}
                    style={[s.choice, active && { borderColor: ACCENTS.violet, backgroundColor: alpha(ACCENTS.violet, 0.15) }]}
                  >
                    <Txt weight={active ? '700' : '400'}>{c.label}</Txt>
                  </Pressable>
                );
              })}
            </View>
            {error ? <Txt style={{ color: colors.bad }}>{error}</Txt> : null}
            <Button label="Valider" onPress={submit2fa} loading={busy} disabled={!choice} />
            <Button label="Annuler" variant="ghost" onPress={() => setChallenge(null)} />
          </Card>
        ) : (
          <>
            <View style={{ gap: 10 }}>
              <TextInput
                placeholder="Identifiant École Directe"
                placeholderTextColor={colors.faint}
                value={id}
                onChangeText={setId}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                style={s.input}
              />
              <TextInput
                placeholder="Mot de passe"
                placeholderTextColor={colors.faint}
                value={pw}
                onChangeText={setPw}
                secureTextEntry
                textContentType="password"
                onSubmitEditing={submit}
                style={s.input}
              />
            </View>
            {error ? <Txt style={{ color: colors.bad }}>{error}</Txt> : null}
            <Button label="Se connecter" onPress={submit} loading={busy} />
            <Button
              label="Essayer sans compte (démo)"
              variant="ghost"
              onPress={async () => {
                await startDemo();
                done();
              }}
            />
            <Txt muted size={13} style={{ textAlign: 'center', marginTop: 10, lineHeight: 19 }}>
              Tes identifiants sont envoyés uniquement à École Directe et gardés chiffrés sur ton téléphone.
              Oris n'est pas une application officielle d'École Directe.
            </Txt>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  logo: {
    width: 68, height: 68, borderRadius: 22, backgroundColor: alpha(ACCENTS.violet, 0.2), alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: alpha(ACCENTS.violet, 0.5),
  },
  input: {
    height: 54, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 16, color: colors.text, fontSize: 16,
  },
  choice: {
    padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2,
  },
});
