import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { checkKey, GEMINI_KEY_URL } from '../api/gemini';
import { Icon } from '../components/Icon';
import { FadeIn } from '../components/motion';
import { Button, IconButton, Txt } from '../components/ui';
import { getGeminiKey, setGeminiKey } from '../store/cours';
import { useSession } from '../store/session';
import { alpha, colors, radius, textOn } from '../theme';
import { Input, KeyboardBar } from '../components/KeyboardDone';

export default function GeminiSetup() {
  const insets = useSafeAreaInsets();
  const { accent } = useSession();
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getGeminiKey().then((k) => {
      if (k) {
        setKey(k);
        setSaved(true);
      }
    });
  }, []);

  async function paste() {
    const t = (await Clipboard.getStringAsync()).trim();
    if (t) setKey(t);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await checkKey(key.trim());
      await setGeminiKey(key.trim());
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clé refusée.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    await setGeminiKey(null);
    router.back();
  }

  const steps = [
    'Ouvre Google AI Studio avec le bouton ci-dessous et connecte-toi avec un compte Google.',
    'Appuie sur « Create API key » (Créer une clé API), puis copie la clé.',
    'Reviens ici et colle-la. Elle reste uniquement sur ton iPhone.',
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 44 : 0}>
      <View style={[styles.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Clé Gemini</Txt>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <FadeIn>
          <View style={[styles.badge, { backgroundColor: alpha(accent, 0.16) }]}>
            <Icon name="key" color={accent} size={26} />
          </View>
          <Txt variant="title" style={{ textAlign: 'center', marginTop: 14 }}>Connecte Gemini gratuitement</Txt>
          <Txt variant="callout" muted style={{ textAlign: 'center', marginTop: 6, lineHeight: 20 }}>
            La clé est gratuite et n'a pas besoin de carte bancaire. Google limite juste le nombre de fiches par minute et par jour.
          </Txt>
        </FadeIn>

        {steps.map((s, i) => (
          <FadeIn key={s} delay={80 + i * 60}>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
              <View style={[styles.num, { backgroundColor: accent }]}>
                <Txt variant="callout" weight="700" color={textOn(accent)}>{i + 1}</Txt>
              </View>
              <Txt variant="body" style={{ flex: 1, lineHeight: 21 }}>{s}</Txt>
            </View>
          </FadeIn>
        ))}

        <FadeIn delay={280}>
          <Button label="Ouvrir Google AI Studio" icon="share" variant="secondary" onPress={() => Linking.openURL(GEMINI_KEY_URL)} style={{ marginTop: 22 }} />

          <View style={styles.field}>
            <Input
              value={key}
              onChangeText={(t) => {
                setKey(t);
                setSaved(false);
              }}
              placeholder="Colle ta clé ici (AIza…)"
          returnKeyType="done"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={saved}
              style={{ flex: 1, color: colors.text, fontSize: 15 }}
            />
            <Button label="Coller" variant="secondary" onPress={paste} style={{ height: 34, paddingHorizontal: 12 }} />
          </View>
          {error ? (
            <View style={styles.error}>
              <Icon name="alert" color={colors.bad} size={16} />
              <Txt variant="callout" color={colors.bad} style={{ flex: 1 }}>{error}</Txt>
            </View>
          ) : null}
          <Button label={saved ? 'Clé enregistrée' : 'Vérifier et enregistrer'} icon="check" loading={busy} disabled={key.trim().length < 20 || saved} onPress={save} style={{ marginTop: 16 }} />
          {saved ? <Button label="Supprimer la clé" variant="danger" onPress={remove} style={{ marginTop: 10 }} /> : null}
          <Txt variant="caption" color={colors.faint} style={{ marginTop: 16, textAlign: 'center', fontWeight: '400', lineHeight: 17 }}>
            Avec l'offre gratuite, Google peut utiliser ce que tu envoies pour améliorer ses produits. N'envoie pas d'informations personnelles.
          </Txt>
        </FadeIn>
      </ScrollView>
    </KeyboardAvoidingView>
    <KeyboardBar />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  badge: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 10 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 14, paddingRight: 8, marginTop: 18,
    borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: alpha(colors.bad, 0.1) },
});
