import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../components/Icon';
import { FadeIn } from '../components/motion';
import { Button, Empty, Txt } from '../components/ui';
import { ALERTS, REPEAT_LABELS, useAccount } from '../store/account';
import { colors } from '../theme';
import { cap, duration, hm, longDate, parse, sameDay } from '../utils/date';

export default function Details() {
  const insets = useSafeAreaInsets();
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>();
  const { events, agendas, accent, deleteEvent } = useAccount();
  const ev = events.find((e) => e.id === id);

  if (!ev) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 20, paddingTop: 60 }}>
        <Empty icon="calendar" title="Événement introuvable" text="Il a peut-être été supprimé." />
      </View>
    );
  }

  const s0 = parse(ev.start);
  const e0 = parse(ev.end);
  const start = at ? new Date(Number(at)) : s0;
  const end = new Date(start.getTime() + (e0.getTime() - s0.getTime()));
  const agenda = agendas.find((a) => a.id === ev.agendaId);
  const color = agenda?.color ?? accent;
  const mins = Math.round((end.getTime() - start.getTime()) / 60_000);

  const when = ev.allDay
    ? sameDay(start, end) ? `${cap(longDate(start))} · toute la journée` : `Du ${longDate(start)} au ${longDate(end)}`
    : sameDay(start, end)
      ? `${cap(longDate(start))}\n${hm(start)} – ${hm(end)} (${duration(mins)})`
      : `Du ${longDate(start)} à ${hm(start)}\nau ${longDate(end)} à ${hm(end)}`;

  function remove() {
    const go = () => {
      deleteEvent(ev!.id);
      router.back();
    };
    if (Platform.OS === 'web') return go();
    Alert.alert(
      'Supprimer cet événement ?',
      ev!.repeat !== 'none' ? 'Toutes les répétitions de cet événement seront supprimées.' : undefined,
      [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }],
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[st.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Txt variant="body" color={accent}>Fermer</Txt>
        </Pressable>
        <Pressable onPress={() => router.push({ pathname: '/evenement', params: { id: ev.id } })} hitSlop={10}>
          <Txt variant="body" weight="600" color={accent}>Modifier</Txt>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        <FadeIn>
          <View style={st.hero}>
            <View style={[st.heroBar, { backgroundColor: color }]} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[st.dot, { backgroundColor: color }]} />
              <Txt variant="callout" weight="600" color={color}>{agenda?.name ?? 'Agenda'}</Txt>
            </View>
            <Txt variant="largeTitle" size={30} style={{ marginTop: 10 }}>{ev.title || 'Sans titre'}</Txt>
            <Txt variant="body" muted style={{ marginTop: 8, lineHeight: 23 }}>{when}</Txt>
          </View>
        </FadeIn>

        <FadeIn delay={70}>
          <View style={st.card}>
            {ev.location ? <Line icon="pin" label="Lieu" value={ev.location} /> : null}
            <Line icon="repeat" label="Répétition" value={REPEAT_LABELS[ev.repeat]} />
            <Line icon="bell" label="Rappel" value={ALERTS.find((a) => a.value === ev.alert)?.label ?? 'Aucun'} last />
          </View>
        </FadeIn>

        {ev.notes ? (
          <FadeIn delay={120}>
            <View style={[st.card, { padding: 16, gap: 6 }]}>
              <Txt variant="caption" weight="600" muted>NOTES</Txt>
              <Txt variant="body">{ev.notes}</Txt>
            </View>
          </FadeIn>
        ) : null}

        <FadeIn delay={170}>
          <Button label="Supprimer l'événement" variant="danger" icon="trash" onPress={remove} style={{ marginTop: 22 }} />
        </FadeIn>
      </ScrollView>
    </View>
  );
}

function Line({ icon, label, value, last }: { icon: IconName; label: string; value: string; last?: boolean }) {
  return (
    <View style={[st.line, !last && st.lineBorder]}>
      <Icon name={icon} size={17} color={colors.muted} />
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <Txt variant="callout" muted numberOfLines={2} style={{ flexShrink: 1, textAlign: 'right', maxWidth: '60%' }}>{value}</Txt>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 6 },
  hero: { borderRadius: 18, padding: 20, paddingLeft: 24, backgroundColor: colors.surface, overflow: 'hidden' },
  heroBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  card: { backgroundColor: colors.surface, borderRadius: 14, marginTop: 14, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 50, paddingVertical: 10 },
  lineBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
});
