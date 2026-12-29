import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Animated, Linking, StyleSheet, View } from 'react-native';
import { checkKey, GEMINI_KEY_URL } from '../api/gemini';
import { useOris } from '../store/oris';
import { alpha, colors, radius, textOn } from '../theme';
import { Icon } from './Icon';
import { useShake } from './motion';
import { Button, Input, Note, Txt } from './ui';

const STEPS = [
  'Ouvre Google AI Studio et connecte-toi avec ton compte Google.',
  'Appuie sur « Create API key », puis copie la clé. Si tu en as déjà une, copie celle-là.',
  'Reviens ici et colle-la.',
];

/** Saisie de la clé Gemini, vérifiée avant d'être enregistrée. */
export function KeyForm({ onDone }: { onDone: () => void }) {
  const { accent, setGeminiKey } = useOris();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shake = useShake();

  async function paste() {
    const t = (await Clipboard.getStringAsync().catch(() => '')).trim();
    if (t) { setKey(t); setError(null); }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await checkKey(key);
      await setGeminiKey(key.trim());
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clé refusée.');
      shake.shake();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <View style={[styles.num, { backgroundColor: accent }]}>
            <Txt variant="callout" weight="700" color={textOn(accent)}>{i + 1}</Txt>
          </View>
          <Txt style={{ flex: 1, lineHeight: 23 }}>{s}</Txt>
        </View>
      ))}
      <Button label="Ouvrir Google AI Studio" icon="key" variant="secondary" onPress={() => { Linking.openURL(GEMINI_KEY_URL).catch(() => {}); }} style={{ marginTop: 22 }} />
      <Animated.View style={shake.style}>
        <View style={styles.field}>
          <Input
            value={key}
            onChangeText={(t) => { setKey(t); setError(null); }}
            placeholder="Colle ta clé ici"
            accessibilityLabel="Clé Gemini"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            returnKeyType="done"
            style={{ flex: 1, color: colors.text, fontSize: 16 }}
          />
          <Button label="Coller" variant="secondary" onPress={paste} style={{ height: 36, paddingHorizontal: 12 }} />
        </View>
      </Animated.View>
      {error ? (
        <View style={styles.error}>
          <Icon name="alert" color={colors.bad} size={16} />
          <Txt variant="callout" color={colors.bad} style={{ flex: 1 }}>{error}</Txt>
        </View>
      ) : null}
      <Button label="Vérifier et enregistrer" loading={busy} disabled={key.trim().length < 20} onPress={save} style={{ marginTop: 14 }} />
      <Note>
        Ta clé reste chiffrée sur ce téléphone. Avec l&apos;offre gratuite, Google peut utiliser ce que tu dis à Oris pour améliorer ses produits : ne lui confie rien de confidentiel.
      </Note>
    </View>
  );
}

const styles = StyleSheet.create({
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 14, paddingRight: 8, marginTop: 14,
    borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: alpha(colors.bad, 0.1) },
});
