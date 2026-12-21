import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow } from '../components/agenda';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { FadeIn } from '../components/motion';
import { Empty, Txt } from '../components/ui';
import { Occurrence, occurrences, useAccount } from '../store/account';
import { colors } from '../theme';
import { addDays, parse, relativeDay, startOfDay } from '../utils/date';

const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Recherche() {
  const insets = useSafeAreaInsets();
  const { events, accent } = useAccount();
  const [q, setQ] = useState('');

  const results = useMemo(() => {
    const query = norm(q.trim());
    if (!query) return [];
    const today = startOfDay(new Date());
    const out: Occurrence[] = [];
    for (const ev of events) {
      if (!norm(`${ev.title} ${ev.location} ${ev.notes}`).includes(query)) continue;
      // Prochaine apparition (ou la date d'origine si elle est passée).
      const next = occurrences([ev], today, addDays(today, 400))[0] ?? occurrences([ev], parse(ev.start), addDays(parse(ev.start), 1))[0];
      if (next) out.push(next);
    }
    return out.sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [q, events]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <View style={s.search}>
          <Icon name="search" size={17} color={colors.muted} />
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Rechercher un événement"
            placeholderTextColor={colors.faint}
            style={s.input}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Txt variant="body" color={accent}>Annuler</Txt>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 8 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {!q.trim() ? (
          <Txt variant="callout" muted style={{ textAlign: 'center', marginTop: 30 }}>
            Cherche par titre, lieu ou note.
          </Txt>
        ) : results.length ? (
          results.map((o, i) => (
            <FadeIn key={o.key} delay={Math.min(i, 8) * 30} style={{ gap: 6 }}>
              <Txt variant="caption" weight="600" muted style={{ marginLeft: 4, marginTop: i ? 8 : 0 }}>{relativeDay(o.start)}</Txt>
              <EventRow o={o} />
            </FadeIn>
          ))
        ) : (
          <Empty icon="search" title="Aucun résultat" text={`Rien ne correspond à « ${q.trim()} ».`} />
        )}
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface2, borderRadius: 11, paddingHorizontal: 10 },
  input: { flex: 1, color: colors.text, fontSize: 17, height: 40 },
});
