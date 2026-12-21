import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { animateLayout, FadeIn, PressScale, useAnimatedNumber } from '../../components/motion';
import { Toggle } from '../../components/Toggle';
import { Avatar, Card, Divider, ListRow, Screen, SectionTitle, Txt } from '../../components/ui';
import { askNotifications, occurrences, useAccount } from '../../store/account';
import { ACCENT_LABELS, ACCENTS, AccentName, colors, textOn } from '../../theme';
import { addDays, MOIS, startOfDay } from '../../utils/date';

function plural(n: number) {
  return n === 0 ? 'Aucun événement' : n === 1 ? '1 événement' : `${n} événements`;
}

export default function Compte() {
  const { account, accent, agendas, events, saveAgenda, updateAccount, deleteAccount } = useAccount();
  const today = startOfDay(new Date());
  const week = useMemo(() => {
    const t = startOfDay(new Date());
    return occurrences(events, t, addDays(t, 7)).length;
  }, [events]);
  const animWeek = useAnimatedNumber(week);
  const animTotal = useAnimatedNumber(events.length);
  const since = account ? new Date(account.createdAt) : today;

  function confirmDelete() {
    const go = async () => {
      await deleteAccount();
      router.replace('/bienvenue');
    };
    if (Platform.OS === 'web') return go();
    Alert.alert(
      'Supprimer ton compte ?',
      'Tous tes événements et agendas seront effacés de ce téléphone. Cette action est définitive.',
      [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }],
    );
  }

  return (
    <Screen title="Compte">
      <FadeIn>
        <Card onPress={() => router.push('/profil')} style={s.profile}>
          <Avatar size={64} />
          <View style={{ flex: 1 }}>
            <Txt variant="title" numberOfLines={1}>{`${account?.prenom ?? ''} ${account?.nom ?? ''}`.trim()}</Txt>
            <Txt variant="callout" muted>Compte local · depuis {MOIS[since.getMonth()]} {since.getFullYear()}</Txt>
          </View>
          <Icon name="chevronRight" size={16} color={colors.faint} />
        </Card>
      </FadeIn>

      <FadeIn delay={50} style={s.stats}>
        <View style={s.stat}>
          <Txt variant="display" size={34} color={accent} num>{Math.round(animWeek ?? 0)}</Txt>
          <Txt variant="caption" muted>cette semaine</Txt>
        </View>
        <View style={s.stat}>
          <Txt variant="display" size={34} num>{Math.round(animTotal ?? 0)}</Txt>
          <Txt variant="caption" muted>événements au total</Txt>
        </View>
      </FadeIn>

      <FadeIn delay={100}>
        <SectionTitle right={
          <PressScale onPress={() => router.push('/agenda')} style={s.addAgenda} scaleTo={0.92}>
            <Icon name="plus" size={14} color={accent} strokeWidth={2.5} />
            <Txt variant="callout" weight="600" color={accent}>Ajouter</Txt>
          </PressScale>
        }>
          Agendas
        </SectionTitle>
        <Card padded={false}>
          {agendas.map((a, i) => (
            <View key={a.id}>
              {i > 0 ? <Divider inset={52} /> : null}
              <View style={s.agendaRow}>
                <PressScale onPress={() => router.push({ pathname: '/agenda', params: { id: a.id } })} style={s.agendaMain} haptic={false} scaleTo={0.98}>
                  <View style={[s.agendaDot, { backgroundColor: a.color, opacity: a.visible ? 1 : 0.35 }]} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="headline" weight="500" color={a.visible ? colors.text : colors.muted}>{a.name}</Txt>
                    <Txt variant="caption" muted>{plural(events.filter((e) => e.agendaId === a.id).length)}</Txt>
                  </View>
                </PressScale>
                <Toggle
                  value={a.visible}
                  onChange={(v) => { animateLayout(200); saveAgenda({ ...a, visible: v }); }}
                  color={a.color}
                />
              </View>
            </View>
          ))}
        </Card>
        <Txt variant="caption" muted style={{ marginTop: 8, marginHorizontal: 6 }}>
          Désactive un agenda pour cacher ses événements du calendrier.
        </Txt>
      </FadeIn>

      <FadeIn delay={150}>
        <SectionTitle>Couleur de l&apos;app</SectionTitle>
        <Card style={s.swatches}>
          {(Object.keys(ACCENTS) as AccentName[]).map((k) => {
            const active = account?.accent === k;
            return (
              <PressScale key={k} onPress={() => updateAccount({ accent: k })} style={{ alignItems: 'center', gap: 6 }} scaleTo={0.88}>
                <View style={[s.swatchRing, { borderColor: active ? ACCENTS[k] : 'transparent' }]}>
                  <View style={[s.swatch, { backgroundColor: ACCENTS[k] }]}>
                    {active ? <Icon name="check" size={17} color={textOn(ACCENTS[k])} strokeWidth={3} /> : null}
                  </View>
                </View>
                <Txt variant="caption" color={active ? colors.text : colors.muted}>{ACCENT_LABELS[k]}</Txt>
              </PressScale>
            );
          })}
        </Card>
      </FadeIn>

      <FadeIn delay={200}>
        <SectionTitle>Réglages</SectionTitle>
        <Card padded={false}>
          <ListRow icon="bell" label="Activer les rappels" color={accent} onPress={async () => {
            const ok = await askNotifications();
            if (Platform.OS !== 'web') {
              Alert.alert(
                ok ? 'Rappels activés' : 'Rappels bloqués',
                ok ? 'Tu recevras une notification avant tes événements.' : 'Autorise les notifications pour Expo Go dans Réglages > Notifications.',
              );
            }
          }} />
          <Divider inset={58} />
          <ListRow icon="search" label="Rechercher" color={accent} onPress={() => router.push('/recherche')} />
          <Divider inset={58} />
          <ListRow icon="lock" label="Tes données restent sur ce téléphone" color={colors.good} chevron={false} />
        </Card>
      </FadeIn>

      <FadeIn delay={250}>
        <Card padded={false} style={{ marginTop: 26 }}>
          <ListRow icon="trash" label="Supprimer mon compte" color={colors.bad} onPress={confirmDelete} chevron={false} />
        </Card>
        <Txt variant="caption" muted style={{ textAlign: 'center', marginTop: 18 }}>Oris Agenda · version 1.0</Txt>
      </FadeIn>
    </Screen>
  );
}

const s = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 10 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 14 },
  addAgenda: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  agendaRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 16 },
  agendaMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 18, paddingVertical: 11 },
  agendaDot: { width: 20, height: 20, borderRadius: 10 },
  swatches: { flexDirection: 'row', justifyContent: 'space-between' },
  swatchRing: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
