import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { EventRow, newEvent, openOccurrence } from '../../components/agenda';
import { GlassButton } from '../../components/Glass';
import { Icon } from '../../components/Icon';
import { FadeIn, goToTab, PressScale, Pulse } from '../../components/motion';
import { Avatar, Button, Screen, SectionTitle, Txt } from '../../components/ui';
import { dayOccurrences, Occurrence, occurrences, useAccount, useColorOf } from '../../store/account';
import { alpha, colors, textOn } from '../../theme';
import { addDays, cap, duration, hm, JOURS, longDate, parse, relativeDay, sameDay, startOfDay, ymd } from '../../utils/date';

function greeting(d: Date) {
  const h = d.getHours();
  return h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour';
}

/** Se met à jour toutes les 30 s (pour « dans 12 min », l'événement en cours…). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function until(start: Date, now: Date): string {
  const min = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (min <= 0) return 'Maintenant';
  if (min < 60 * 12 && sameDay(start, now)) return `Dans ${duration(min)}`;
  if (sameDay(start, addDays(now, 1))) return `Demain à ${hm(start)}`;
  return `${cap(JOURS[start.getDay()])} à ${hm(start)}`;
}

export default function Aujourdhui() {
  const { account, accent, visibleEvents } = useAccount();
  const colorOf = useColorOf();
  const now = useNow();
  const dayKey = ymd(now);
  const today = useMemo(() => parse(dayKey), [dayKey]);

  const todayList = useMemo(() => dayOccurrences(visibleEvents, today), [visibleEvents, today]);
  const week = useMemo(() => occurrences(visibleEvents, addDays(today, 1), addDays(today, 8)), [visibleEvents, today]);

  const timed = [...todayList, ...week].filter((o) => !o.ev.allDay);
  const current = timed.find((o) => o.start <= now && o.end > now);
  const next = timed.find((o) => o.start > now);
  const hero = current ?? next;

  const groups: { day: Date; list: Occurrence[] }[] = [];
  for (const o of week) {
    const d = startOfDay(o.start);
    const g = groups.find((x) => sameDay(x.day, d));
    if (g) g.list.push(o);
    else groups.push({ day: d, list: [o] });
  }

  return (
    <Screen>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Txt variant="callout" muted>{cap(longDate(now))}</Txt>
          <Txt variant="largeTitle" size={28} numberOfLines={1}>{greeting(now)}, {account?.prenom}</Txt>
        </View>
        <GlassButton onPress={() => newEvent(today)} tint={accent} label="Nouvel événement">
          <Icon name="plus" size={20} color={textOn(accent)} strokeWidth={2.4} />
        </GlassButton>
        <Pressable onPress={() => goToTab('compte')} hitSlop={6}>
          <Avatar size={44} />
        </Pressable>
      </View>

      <FadeIn>
        {hero ? (
          <Hero o={hero} live={hero === current} now={now} color={colorOf(hero.ev)} />
        ) : (
          <View style={[s.hero, { alignItems: 'center', paddingVertical: 28, gap: 6 }]}>
            <View style={[s.heroIcon, { backgroundColor: alpha(accent, 0.16) }]}>
              <Icon name="calendar" size={24} color={accent} />
            </View>
            <Txt variant="headline" style={{ marginTop: 6 }}>Rien de prévu cette semaine</Txt>
            <Txt variant="callout" muted style={{ textAlign: 'center' }}>Ajoute un cours, un entraînement ou une sortie.</Txt>
            <Button label="Ajouter un événement" icon="plus" onPress={() => newEvent(today)} style={{ marginTop: 12, alignSelf: 'stretch' }} />
          </View>
        )}
      </FadeIn>

      <FadeIn delay={60}>
        <WeekStrip today={today} />
      </FadeIn>

      <FadeIn delay={110}>
        <SectionTitle right={<Txt variant="callout" muted>{todayList.length || ''}</Txt>}>Aujourd&apos;hui</SectionTitle>
        {todayList.length ? (
          <View style={{ gap: 8 }}>
            {todayList.map((o) => <EventRow key={o.key} o={o} />)}
          </View>
        ) : (
          <PressScale onPress={() => newEvent(today)} style={s.emptyRow}>
            <Icon name="plus" size={16} color={colors.muted} />
            <Txt variant="callout" muted>Rien aujourd&apos;hui. Touche pour ajouter.</Txt>
          </PressScale>
        )}
      </FadeIn>

      {groups.length ? (
        <FadeIn delay={160}>
          <SectionTitle>À venir</SectionTitle>
          <View style={{ gap: 18 }}>
            {groups.map((g) => (
              <View key={g.day.toDateString()} style={{ gap: 8 }}>
                <Txt variant="callout" weight="600" muted style={{ marginLeft: 4 }}>{relativeDay(g.day, now)}</Txt>
                {g.list.map((o) => <EventRow key={o.key} o={o} />)}
              </View>
            ))}
          </View>
        </FadeIn>
      ) : null}
    </Screen>
  );
}

function Hero({ o, live, now, color }: { o: Occurrence; live: boolean; now: Date; color: string }) {
  const total = o.end.getTime() - o.start.getTime();
  const done = live && total > 0 ? Math.min(1, (now.getTime() - o.start.getTime()) / total) : 0;
  const left = Math.max(0, Math.round((o.end.getTime() - now.getTime()) / 60_000));
  return (
    <PressScale onPress={() => openOccurrence(o)} style={s.hero} scaleTo={0.98}>
      <View style={[s.heroBar, { backgroundColor: color }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {live ? <Pulse color={color} size={8} /> : <Icon name="clock" size={15} color={color} />}
        <Txt variant="caption" weight="700" color={color} style={{ letterSpacing: 0.4 }}>{(live ? 'En cours' : until(o.start, now)).toUpperCase()}</Txt>
      </View>
      <Txt variant="title" size={26} numberOfLines={2} style={{ marginTop: 8 }}>{o.ev.title || 'Sans titre'}</Txt>
      <Txt variant="callout" muted style={{ marginTop: 4 }}>
        {hm(o.start)} – {hm(o.end)}{o.ev.location ? ` · ${o.ev.location}` : ''}
      </Txt>
      {live ? (
        <View style={{ marginTop: 16, gap: 6 }}>
          <View style={s.track}>
            <View style={[s.fill, { width: `${done * 100}%`, backgroundColor: color }]} />
          </View>
          <Txt variant="caption" muted>Encore {duration(left)}</Txt>
        </View>
      ) : null}
    </PressScale>
  );
}

/** Les 7 prochains jours, avec une pastille par jour chargé. */
function WeekStrip({ today }: { today: Date }) {
  const { accent, visibleEvents } = useAccount();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const counts = days.map((d) => dayOccurrences(visibleEvents, d).length);
  return (
    <View style={s.strip}>
      {days.map((d, i) => (
        <PressScale
          key={d.toDateString()}
          onPress={() => router.navigate({ pathname: '/calendrier', params: { date: ymd(d) } })}
          style={[s.stripDay, i === 0 && { backgroundColor: accent }]}
          scaleTo={0.92}
        >
          <Txt variant="caption" weight="600" color={i === 0 ? textOn(accent) : colors.muted}>{cap(JOURS[d.getDay()].slice(0, 3))}</Txt>
          <Txt variant="headline" color={i === 0 ? textOn(accent) : colors.text} num>{d.getDate()}</Txt>
          <View style={[s.stripDot, { backgroundColor: counts[i] ? (i === 0 ? textOn(accent) : accent) : 'transparent' }]} />
        </PressScale>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 22, gap: 12 },
  hero: { backgroundColor: colors.surface, borderRadius: 18, padding: 18, paddingLeft: 22, overflow: 'hidden' },
  heroBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  heroIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: alpha('#FFFFFF', 0.1), overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  strip: { flexDirection: 'row', gap: 6, marginTop: 14 },
  stripDay: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 9, borderRadius: 14, backgroundColor: colors.surface },
  stripDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },
  emptyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 14, padding: 16,
  },
});
