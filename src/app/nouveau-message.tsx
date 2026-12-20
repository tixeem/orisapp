import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Contact } from '../api/types';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { animateLayout } from '../components/motion';
import { Button, Divider, ErrorBox, IconButton, Monogram, Txt } from '../components/ui';
import { useLoader } from '../hooks/useLoader';
import { useSession } from '../store/session';
import { alpha, colors, radius, textOn } from '../theme';

export default function NouveauMessage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ to?: string; subject?: string }>();
  const { api, student, accent } = useSession();
  const { data: contacts, error, loading, reload } = useLoader(() => api.contacts(student?.classeId), [api, student?.classeId]);

  const [picked, setPicked] = useState<Contact[] | null>(null);
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState(!params.to);
  const [subject, setSubject] = useState(params.subject ?? '');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  // Réponse : on présélectionne l'expéditeur dès que la liste est chargée.
  const to = useMemo<Contact[]>(() => {
    if (picked) return picked;
    if (params.to && contacts) {
      const c = contacts.find((x) => String(x.id) === params.to);
      return c ? [c] : [];
    }
    return [];
  }, [picked, params.to, contacts]);

  // Destinataire de la réponse introuvable : on ouvre la liste.
  const showPicker = picking || (!loading && to.length === 0);
  const q = query.trim().toLowerCase();
  const list = (contacts ?? []).filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.detail.toLowerCase().includes(q),
  );

  function toggle(c: Contact) {
    animateLayout(180);
    const has = to.some((x) => x.id === c.id && x.type === c.type);
    setPicked(has ? to.filter((x) => !(x.id === c.id && x.type === c.type)) : [...to, c]);
  }

  const canSend = to.length > 0 && subject.trim().length > 0 && body.trim().length > 0 && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    setSendError(null);
    try {
      await api.sendMessage(to, subject.trim(), body.trim());
      if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.back();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "L'envoi a échoué.");
    } finally {
      setSending(false);
    }
  }

  function close() {
    if (!body.trim() || Platform.OS === 'web') return router.back();
    Alert.alert('Abandonner ce message ?', 'Ce que tu as écrit sera perdu.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: () => router.back() },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 44 : 0}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <IconButton icon="close" onPress={close} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Nouveau message</Txt>
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityLabel="Envoyer"
          style={[s.send, { backgroundColor: canSend ? accent : colors.surface2 }]}
        >
          {sending ? <ActivityIndicator color={textOn(accent)} size="small" /> : <Icon name="send" size={17} color={canSend ? textOn(accent) : colors.faint} />}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {/* Destinataires */}
        <Pressable onPress={() => { animateLayout(200); setPicking(!showPicker); }} style={s.field}>
          <Txt variant="callout" muted style={{ width: 54 }}>À</Txt>
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {to.length ? to.map((c) => (
              <Pressable key={`${c.type}${c.id}`} onPress={() => toggle(c)} style={[s.chip, { backgroundColor: alpha(accent, 0.18) }]}>
                <Txt variant="callout" weight="600" color={accent} numberOfLines={1}>{c.name}</Txt>
                <Icon name="close" size={12} color={accent} />
              </Pressable>
            )) : (
              <Txt variant="callout" color={colors.faint}>{loading ? 'Chargement…' : 'Choisis un destinataire'}</Txt>
            )}
          </View>
          <View style={{ transform: [{ rotate: showPicker ? '-90deg' : '90deg' }] }}>
            <Icon name="chevronRight" size={15} color={colors.faint} />
          </View>
        </Pressable>
        <Divider inset={20} />

        {showPicker ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
            {loading ? (
              <ActivityIndicator color={colors.muted} style={{ marginVertical: 20 }} />
            ) : error ? (
              <ErrorBox message={error} onRetry={reload} />
            ) : (
              <>
                <View style={s.search}>
                  <Icon name="search" size={16} color={colors.muted} />
                  <Input value={query} onChangeText={setQuery} placeholder="Professeur, matière…" style={s.searchInput} placeholderTextColor={colors.faint} />
                </View>
                <View style={s.listCard}>
                  {list.length ? list.map((c, i) => {
                    const on = to.some((x) => x.id === c.id && x.type === c.type);
                    const header = i === 0 || list[i - 1].group !== c.group;
                    return (
                      <View key={`${c.type}${c.id}`}>
                        {header ? (
                          <Txt variant="caption" muted style={[s.group, i > 0 && { marginTop: 8 }]}>{c.group}</Txt>
                        ) : <Divider inset={60} />}
                        <Pressable onPress={() => toggle(c)} style={({ pressed }) => [s.contact, pressed && { backgroundColor: colors.surface2 }]}>
                          <Monogram name={c.name} size={34} />
                          <View style={{ flex: 1 }}>
                            <Txt variant="headline" weight="500" numberOfLines={1}>{c.name}</Txt>
                            <Txt variant="caption" muted numberOfLines={1} style={{ fontWeight: '400' }}>{c.detail}</Txt>
                          </View>
                          <View style={[s.radio, on && { backgroundColor: accent, borderColor: accent }]}>
                            {on ? <Icon name="check" size={13} color={textOn(accent)} strokeWidth={3} /> : null}
                          </View>
                        </Pressable>
                      </View>
                    );
                  }) : (
                    <Txt variant="callout" muted style={{ padding: 16 }}>Aucun résultat.</Txt>
                  )}
                </View>
                {to.length ? (
                  <Button label="Valider" variant="secondary" onPress={() => { animateLayout(200); setPicking(false); }} style={{ marginTop: 12 }} />
                ) : null}
              </>
            )}
          </View>
        ) : null}

        {/* Objet */}
        <View style={s.field}>
          <Txt variant="callout" muted style={{ width: 54 }}>Objet</Txt>
          <Input
            value={subject}
            onChangeText={setSubject}
            placeholder="Objet du message"
            placeholderTextColor={colors.faint}
            style={s.inline}
            maxLength={150}
            onFocus={() => { if (picking && to.length) { animateLayout(200); setPicking(false); } }}
          />
        </View>
        <Divider inset={20} />

        {/* Message */}
        <Input
          value={body}
          onChangeText={setBody}
          placeholder="Écris ton message…"
          placeholderTextColor={colors.faint}
          multiline
          textAlignVertical="top"
          style={s.body}
          onFocus={() => { if (picking && to.length) { animateLayout(200); setPicking(false); } }}
        />

        {sendError ? (
          <View style={{ paddingHorizontal: 20 }}>
            <ErrorBox message={sendError} />
          </View>
        ) : null}
        <Txt variant="caption" muted style={{ paddingHorizontal: 20, marginTop: 12, fontWeight: '400' }}>
          Le message est envoyé avec ta messagerie École Directe, sous ton nom.
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
    <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 52, paddingVertical: 8, gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, maxWidth: 240 },
  inline: { flex: 1, color: colors.text, fontSize: 17, paddingVertical: 8 },
  body: { color: colors.text, fontSize: 17, lineHeight: 23, paddingHorizontal: 20, paddingTop: 14, minHeight: 220 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md,
    paddingHorizontal: 12, height: 40, marginBottom: 10,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16 },
  listCard: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', paddingBottom: 4 },
  group: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, fontWeight: '600' },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  radio: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.surface3,
    alignItems: 'center', justifyContent: 'center',
  },
});
