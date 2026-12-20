import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { FadeIn } from '../components/motion';
import { Button, Chips, IconButton, Txt } from '../components/ui';
import { getCours, deleteMyFiche, loadMyFiches, saveMyFiche } from '../store/cours';
import { setDeck } from '../store/deck';
import { useSession } from '../store/session';
import { alpha, colors, radius } from '../theme';
import { cardsFromText } from '../utils/fiches';

export default function MaFiche() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const { student, api, accent } = useSession();
  const [ficheId] = useState(() => id ?? `${Date.now()}`);
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!student) return;
    if (id) {
      loadMyFiches(student.id).then((list) => {
        const f = list.find((x) => x.id === id);
        if (f) {
          setSubject(f.subject);
          setTitle(f.title);
          setBody(f.body);
        }
      });
    }
    getCours(api)
      .then((d) => setSubjects([...new Set(d.seances.map((s) => s.subject))].sort()))
      .catch(() => {});
  }, [id, student, api]);

  const cards = useMemo(() => cardsFromText(body), [body]);
  const subjectOptions = [{ value: '', label: 'Perso' }, ...[...new Set([...subjects, subject].filter(Boolean))].map((s) => ({ value: s, label: s }))];

  async function save(close = true) {
    if (!student) return;
    setSaving(true);
    await saveMyFiche(student.id, { id: ficheId, subject, title: title.trim(), body, updatedAt: Date.now() });
    setSaving(false);
    if (close) router.back();
  }

  function remove() {
    Alert.alert('Supprimer la fiche ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          if (student) await deleteMyFiche(student.id, ficheId);
          router.back();
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>{id ? 'Modifier la fiche' : 'Nouvelle fiche'}</Txt>
        {id ? <IconButton icon="trash" color={colors.bad} onPress={remove} /> : <View style={{ width: 36 }} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
        <FadeIn>
          <Txt variant="overline" muted style={{ marginBottom: 8 }}>Matière</Txt>
          <Chips options={subjectOptions} value={subject} onChange={setSubject} />
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Titre (ex. La Révolution française)"
            placeholderTextColor={colors.faint}
            style={styles.title}
          />
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            textAlignVertical="top"
            placeholder={'Écris ta fiche ici…\n\nAstuce : une ligne « terme : définition » devient une carte de révision.\nEx. Photosynthèse : fabrication de matière organique grâce à la lumière'}
            placeholderTextColor={colors.faint}
            style={styles.body}
          />
          <View style={[styles.tip, { backgroundColor: alpha(accent, 0.1) }]}>
            <Icon name="cards" color={accent} size={16} />
            <Txt variant="callout" color={accent} style={{ flex: 1 }}>
              {cards.length ? `${cards.length} carte${cards.length > 1 ? 's' : ''} de révision détectée${cards.length > 1 ? 's' : ''}` : 'Ajoute des lignes « terme : définition » pour créer des cartes'}
            </Txt>
          </View>
          <View style={{ gap: 10, marginTop: 18 }}>
            <Button label="Enregistrer" icon="check" loading={saving} onPress={() => save()} disabled={!title.trim() && !body.trim()} />
            {cards.length ? (
              <Button
                label="Réviser cette fiche"
                icon="cards"
                variant="secondary"
                onPress={async () => {
                  await save(false);
                  setDeck(title.trim() || subject || 'Ma fiche', cards);
                  router.push('/revision');
                }}
              />
            ) : null}
          </View>
        </FadeIn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  title: {
    color: colors.text, fontSize: 22, fontWeight: '700', marginTop: 20, paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong,
  },
  body: {
    color: colors.text, fontSize: 16, lineHeight: 23, minHeight: 260, marginTop: 14, padding: 14,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, marginTop: 12 },
});
