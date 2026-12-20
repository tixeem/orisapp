import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, TextInputInstance, View, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LoginNeeds2FA } from '../api/ecoledirecte';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Button, Card, Txt } from '../components/ui';
import { useSession } from '../store/session';
import { alpha, colors, radius } from '../theme';
import { Input } from '../components/KeyboardDone';
import { Pop, useShake } from '../components/motion';

export default function Login() {
  const insets = useSafeAreaInsets();
  const { signIn, answer2fa, accent } = useSession();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shake = useShake();
  const [challenge, setChallenge] = useState<LoginNeeds2FA | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const pwRef = useRef<TextInputInstance>(null);

  const done = () => router.replace('/');

  async function submit() {
    if (!id.trim() || !pw) {
      shake.shake();
      return setError('Renseigne ton identifiant et ton mot de passe.');
    }
    setBusy(true);
    setError(null);
    try {
      const c = await signIn(id.trim(), pw);
      if (c) setChallenge(c);
      else done();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
      shake.shake();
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
        contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={{ alignItems: 'center', marginBottom: 36 }}>
          <Pop><Logo size={72} /></Pop>
          <Txt variant="largeTitle" style={{ marginTop: 20 }}>{challenge ? 'Vérification' : 'Bienvenue sur Oris'}</Txt>
          <Txt variant="body" muted style={{ textAlign: 'center', marginTop: 6, maxWidth: 300 }}>
            {challenge
              ? 'École Directe demande de confirmer ton identité.'
              : 'Connecte-toi avec tes identifiants École Directe.'}
          </Txt>
        </View>

        {challenge ? (
          <View style={{ gap: 14 }}>
            <Card>
              <Txt variant="headline">{challenge.question}</Txt>
            </Card>
            <Card padded={false}>
              {challenge.choices.map((c, i) => {
                const active = choice === c.raw;
                return (
                  <Pressable
                    key={c.raw}
                    onPress={() => setChoice(c.raw)}
                    style={[s.choice, i > 0 && s.choiceBorder, active && { backgroundColor: alpha(accent, 0.12) }]}
                  >
                    <Txt variant="body" style={{ flex: 1 }} weight={active ? '600' : '400'}>{c.label}</Txt>
                    <View style={[s.radio, active && { borderColor: accent, backgroundColor: accent }]}>
                      {active ? <Icon name="check" size={12} color="#fff" strokeWidth={3} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </Card>
            {error ? <ErrorLine text={error} /> : null}
            <Button label="Valider" onPress={submit2fa} loading={busy} disabled={!choice} />
            <Button label="Annuler" variant="secondary" onPress={() => { setChallenge(null); setChoice(null); }} />
          </View>
        ) : (
          <Animated.View style={[{ gap: 12 }, shake.style]}>
            <Field icon="user">
              <Input
                placeholder="Identifiant"
                placeholderTextColor={colors.faint}
                value={id}
                onChangeText={setId}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => pwRef.current?.focus()}
                style={s.input}
              />
            </Field>
            <Field icon="lock">
              <Input
                ref={pwRef}
                placeholder="Mot de passe"
                placeholderTextColor={colors.faint}
                value={pw}
                onChangeText={setPw}
                secureTextEntry={!showPw}
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                style={s.input}
              />
              <Pressable onPress={() => setShowPw(!showPw)} hitSlop={12}>
                <Icon name={showPw ? 'eyeOff' : 'eye'} size={20} color={colors.muted} />
              </Pressable>
            </Field>
            {error ? <ErrorLine text={error} /> : null}
            <Button label="Se connecter" onPress={submit} loading={busy} style={{ marginTop: 6 }} />
          </Animated.View>
        )}

        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 40, paddingHorizontal: 4 }}>
          <Icon name="shield" size={18} color={colors.faint} />
          <Txt variant="caption" muted style={{ flex: 1, lineHeight: 17, fontWeight: '400' }}>
            Tes identifiants sont transmis uniquement à École Directe et stockés chiffrés sur cet appareil.
            Oris est une application indépendante, non affiliée à École Directe.
          </Txt>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ icon, children }: { icon: 'user' | 'lock'; children: React.ReactNode }) {
  return (
    <View style={s.field}>
      <Icon name={icon} size={19} color={colors.muted} />
      {children}
    </View>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <View style={s.error}>
      <Icon name="alert" size={16} color={colors.bad} />
      <Txt variant="callout" color={colors.bad} style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  field: {
    height: 56, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  input: { flex: 1, height: '100%', color: colors.text, fontSize: 16 },
  choice: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 52 },
  choiceBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong },
  radio: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center',
  },
  error: {
    flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: alpha(colors.bad, 0.1), borderRadius: radius.sm,
    paddingHorizontal: 12, paddingVertical: 10,
  },
});
