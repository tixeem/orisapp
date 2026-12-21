import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { Logo } from '../components/Logo';
import { FadeIn, Pop, PressScale, Slide, useShake } from '../components/motion';
import { Button, IconButton, Monogram, Txt } from '../components/ui';
import { useAccount } from '../store/account';
import { ACCENT_LABELS, ACCENTS, AccentName, alpha, colors, textOn } from '../theme';
import { cap, longDate } from '../utils/date';

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: 'Mois, semaine ou jour', text: 'Vois ton planning comme tu préfères.' },
  { icon: 'bell', title: 'Rappels', text: 'Une notification avant chaque événement.' },
  { icon: 'lock', title: 'Compte local', text: 'Tout reste sur ton téléphone, sans e-mail ni mot de passe.' },
];

export default function Bienvenue() {
  const insets = useSafeAreaInsets();
  const { createAccount } = useAccount();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [accent, setAccent] = useState<AccentName>('indigo');
  const [saving, setSaving] = useState(false);
  const nomRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { style: shakeStyle, shake } = useShake();
  const color = ACCENTS[accent];

  function go(n: number) {
    setDir(n > step ? 1 : -1);
    setStep(n);
  }

  function next() {
    if (step === 1 && !prenom.trim()) {
      shake();
      return;
    }
    go(step + 1);
  }

  async function finish() {
    setSaving(true);
    if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await createAccount({ prenom: cap(prenom.trim()), nom: nom.trim(), accent });
    router.replace('/aujourdhui');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={s.top}>
        {step > 0 ? <IconButton icon="chevronLeft" onPress={() => go(step - 1)} /> : <View style={{ width: 36 }} />}
        <View style={s.progress}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[s.pip, { backgroundColor: i <= step ? color : colors.surface3, width: i === step ? 22 : 7 }]} />
          ))}
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Slide id={String(step)} dir={dir} style={{ flex: 1 }}>
          {step === 0 ? (
            <View style={{ flex: 1 }}>
              <View style={{ alignItems: 'center', marginTop: 30, marginBottom: 34 }}>
                <Pop><Logo size={96} /></Pop>
                <FadeIn delay={120}>
                  <Txt variant="largeTitle" style={{ marginTop: 22, textAlign: 'center' }}>Oris Agenda</Txt>
                  <Txt variant="body" muted style={{ textAlign: 'center', marginTop: 6 }}>Ton agenda, simple et privé.</Txt>
                </FadeIn>
              </View>
              <View style={{ gap: 22 }}>
                {FEATURES.map((f, i) => (
                  <FadeIn key={f.title} delay={220 + i * 90} style={s.feature}>
                    <View style={[s.featureIcon, { backgroundColor: alpha(color, 0.16) }]}>
                      <Icon name={f.icon} size={22} color={color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt variant="headline">{f.title}</Txt>
                      <Txt variant="callout" muted>{f.text}</Txt>
                    </View>
                  </FadeIn>
                ))}
              </View>
              <View style={{ flex: 1, minHeight: 30 }} />
              <FadeIn delay={520}>
                <Button label="Créer mon compte" onPress={() => go(1)} style={{ backgroundColor: color }} />
              </FadeIn>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={{ flex: 1 }}>
              <Txt variant="largeTitle" style={{ marginTop: 18 }}>Comment tu t&apos;appelles ?</Txt>
              <Txt variant="callout" muted style={{ marginTop: 6, marginBottom: 26 }}>
                Ton prénom s&apos;affiche dans l&apos;app. Il n&apos;est envoyé nulle part.
              </Txt>
              <View style={{ alignItems: 'center', marginBottom: 26 }}>
                <Monogram name={`${prenom} ${nom}`.trim() || '?'} size={84} color={color} />
              </View>
              <Animated.View style={[s.field, shakeStyle]}>
                <Input
                  value={prenom}
                  onChangeText={setPrenom}
                  placeholder="Prénom"
                  placeholderTextColor={colors.faint}
                  style={s.input}
                  autoFocus
                  autoCapitalize="words"
                  autoComplete="given-name"
                  returnKeyType="next"
                  onSubmitEditing={() => nomRef.current?.focus()}
                />
                <View style={s.sep} />
                <Input
                  ref={nomRef}
                  value={nom}
                  onChangeText={setNom}
                  placeholder="Nom (facultatif)"
                  placeholderTextColor={colors.faint}
                  style={s.input}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  returnKeyType="done"
                  onSubmitEditing={next}
                />
              </Animated.View>
              <View style={{ flex: 1, minHeight: 30 }} />
              <Button label="Continuer" onPress={next} disabled={!prenom.trim()} style={{ backgroundColor: color }} />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={{ flex: 1 }}>
              <Txt variant="largeTitle" style={{ marginTop: 18 }}>Choisis ta couleur</Txt>
              <Txt variant="callout" muted style={{ marginTop: 6, marginBottom: 26 }}>
                Tu pourras la changer plus tard dans Compte.
              </Txt>

              <View style={s.previewCard}>
                <Txt variant="callout" muted>{cap(longDate(new Date()))}</Txt>
                <Txt variant="title" style={{ marginTop: 2 }}>Bonjour, {cap(prenom.trim()) || 'toi'}</Txt>
                <View style={[s.previewEvent, { backgroundColor: alpha(color, 0.18), borderLeftColor: color }]}>
                  <Txt variant="headline">Entraînement</Txt>
                  <Txt variant="caption" muted>17:30 – 19:00 · Gymnase</Txt>
                </View>
              </View>

              <View style={s.swatches}>
                {(Object.keys(ACCENTS) as AccentName[]).map((k) => {
                  const active = k === accent;
                  return (
                    <PressScale key={k} onPress={() => setAccent(k)} style={{ alignItems: 'center', gap: 8 }} scaleTo={0.9}>
                      <View style={[s.swatchRing, { borderColor: active ? ACCENTS[k] : 'transparent' }]}>
                        <View style={[s.swatch, { backgroundColor: ACCENTS[k] }]}>
                          {active ? <Icon name="check" size={20} color={textOn(ACCENTS[k])} strokeWidth={3} /> : null}
                        </View>
                      </View>
                      <Txt variant="caption" weight={active ? '600' : '400'} color={active ? colors.text : colors.muted}>
                        {ACCENT_LABELS[k]}
                      </Txt>
                    </PressScale>
                  );
                })}
              </View>
              <View style={{ flex: 1, minHeight: 30 }} />
              <Button label="C'est parti" onPress={finish} loading={saving} style={{ backgroundColor: color }} />
            </View>
          ) : null}
        </Slide>
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  progress: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  pip: { height: 7, borderRadius: 4 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  featureIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  field: { backgroundColor: colors.surface, borderRadius: 14 },
  input: { color: colors.text, fontSize: 17, paddingHorizontal: 16, height: 52 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: 16 },
  previewCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 18 },
  previewEvent: { marginTop: 16, borderRadius: 10, borderLeftWidth: 4, padding: 12, gap: 2 },
  swatches: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 28 },
  swatchRing: { width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
