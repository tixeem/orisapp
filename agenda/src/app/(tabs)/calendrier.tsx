import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow, MonthGrid, newEvent, Timeline } from '../../components/agenda';
import { Glass, GlassButton } from '../../components/Glass';
import { Icon } from '../../components/Icon';
import { FadeIn, PressScale, Slide, SwipeArea, useTabEnter } from '../../components/motion';
import { Segmented, Txt } from '../../components/ui';
import { dayOccurrences, useAccount } from '../../store/account';
import { colors, textOn } from '../../theme';
import {
  addDays, addMonths, cap, JOURS, longDate, MOIS_COURTS, monthTitle, parse, relativeDay, sameDay, startOfDay, startOfWeek,
} from '../../utils/date';

type Mode = 'mois' | 'semaine' | 'jour';

export default function Calendrier() {
  const insets = useSafeAreaInsets();
  const { accent, visibleEvents } = useAccount();
  const params = useLocalSearchParams<{ date?: string }>();
  const [mode, setMode] = useState<Mode>('mois');
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [month, setMonth] = useState(() => startOfDay(new Date()));
  const [dir, setDir] = useState(1);
  const enter = useTabEnter();
  useFocusEffect(enter.run);

  // Ouvert depuis l'accueil sur un jour précis.
  useEffect(() => {
    if (!params.date) return;
    const d = parse(params.date);
    setSelected(d);
    setMonth(d);
    setMode('jour');
    router.setParams({ date: undefined });
  }, [params.date]);

  function select(d: Date) {
    setDir(d > selected ? 1 : -1);
    setSelected(startOfDay(d));
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) setMonth(d);
  }

  function step(n: number) {
    setDir(n);
    if (mode === 'mois') setMonth((m) => addMonths(new Date(m.getFullYear(), m.getMonth(), 1), n));
    else select(addDays(selected, mode === 'semaine' ? 7 * n : n));
  }

  function goToday() {
    const t = startOfDay(new Date());
    setDir(t > selected ? 1 : -1);
    setSelected(t);
    setMonth(t);
  }

  const weekStart = startOfWeek(selected);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const dayList = useMemo(() => dayOccurrences(visibleEvents, selected), [visibleEvents, selected]);

  const title =
    mode === 'mois' ? monthTitle(month)
      : mode === 'semaine'
        ? weekDays[0].getMonth() === weekDays[6].getMonth()
          ? monthTitle(weekDays[0])
          : `${cap(MOIS_COURTS[weekDays[0].getMonth()])} – ${MOIS_COURTS[weekDays[6].getMonth()]} ${weekDays[6].getFullYear()}`
        : monthTitle(selected);
  const isToday = mode === 'mois'
    ? month.getMonth() === new Date().getMonth() && month.getFullYear() === new Date().getFullYear() && sameDay(selected, new Date())
    : mode === 'semaine' ? sameDay(weekStart, startOfWeek(new Date())) : sameDay(selected, new Date());

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }, enter.style]}>
      <View style={s.head}>
        <Pressable onPress={goToday} style={{ flex: 1 }} hitSlop={6}>
          <Slide id={title} dir={dir}>
            <Txt variant="largeTitle" size={30} numberOfLines={1}>{title}</Txt>
          </Slide>
        </Pressable>
        <GlassButton onPress={() => router.push('/recherche')} label="Rechercher">
          <Icon name="search" size={18} color={colors.text} />
        </GlassButton>
        <GlassButton onPress={() => newEvent(selected)} tint={accent} label="Nouvel événement">
          <Icon name="plus" size={20} color={textOn(accent)} strokeWidth={2.4} />
        </GlassButton>
      </View>

      <View style={s.controls}>
        <View style={{ flex: 1 }}>
          <Segmented
            options={[{ value: 'mois', label: 'Mois' }, { value: 'semaine', label: 'Semaine' }, { value: 'jour', label: 'Jour' }]}
            value={mode}
            onChange={(m) => setMode(m as Mode)}
          />
        </View>
        <Glass style={s.navGroup} interactive>
          <Pressable onPress={() => step(-1)} hitSlop={6} style={({ pressed }) => [s.navBtn, pressed && { opacity: 0.5 }]} accessibilityLabel="Précédent">
            <Icon name="chevronLeft" size={15} color={colors.text} />
          </Pressable>
          <Pressable onPress={goToday} hitSlop={4} style={({ pressed }) => [s.navToday, pressed && { opacity: 0.5 }]}>
            <Txt variant="caption" weight="700" color={isToday ? accent : colors.text}>Auj.</Txt>
          </Pressable>
          <Pressable onPress={() => step(1)} hitSlop={6} style={({ pressed }) => [s.navBtn, pressed && { opacity: 0.5 }]} accessibilityLabel="Suivant">
            <Icon name="chevronRight" size={15} color={colors.text} />
          </Pressable>
        </Glass>
      </View>

      {mode === 'mois' ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 140 }} contentInsetAdjustmentBehavior="automatic">
          <SwipeArea onPrev={() => step(-1)} onNext={() => step(1)}>
            <Slide id={`${month.getFullYear()}-${month.getMonth()}`} dir={dir}>
              <MonthGrid month={month} selected={selected} onSelect={select} events={visibleEvents} />
            </Slide>
          </SwipeArea>
          <View style={{ paddingHorizontal: 8, marginTop: 14 }}>
            <View style={s.dayHead}>
              <Txt variant="overline" style={{ flex: 1 }}>{relativeDay(selected)}</Txt>
              {relativeDay(selected).length < 12 ? <Txt variant="callout" muted>{cap(longDate(selected))}</Txt> : null}
            </View>
            <Slide id={selected.toDateString()} dir={dir} style={{ gap: 8 }}>
              {dayList.length ? (
                dayList.map((o) => <EventRow key={o.key} o={o} />)
              ) : (
                <PressScale onPress={() => newEvent(selected)} style={s.emptyRow}>
                  <Icon name="plus" size={16} color={colors.muted} />
                  <Txt variant="callout" muted>Aucun événement. Touche pour ajouter.</Txt>
                </PressScale>
              )}
            </Slide>
          </View>
        </ScrollView>
      ) : null}

      {mode === 'semaine' ? (
        <View style={{ flex: 1 }}>
          <View style={s.weekHead}>
            <View style={{ width: 44 }} />
            {weekDays.map((d) => {
              const today = sameDay(d, new Date());
              return (
                <Pressable key={d.toDateString()} style={s.weekHeadDay} onPress={() => { select(d); setMode('jour'); }}>
                  <Txt variant="caption" weight="600" color={today ? accent : colors.muted}>{cap(JOURS[d.getDay()].slice(0, 3))}</Txt>
                  <View style={[s.weekNum, today && { backgroundColor: accent }]}>
                    <Txt variant="callout" weight="700" color={today ? textOn(accent) : colors.text} num>{d.getDate()}</Txt>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <SwipeArea onPrev={() => step(-1)} onNext={() => step(1)} style={{ flex: 1 }}>
            <Slide id={weekStart.toDateString()} dir={dir} style={{ flex: 1 }}>
              <Timeline days={weekDays} events={visibleEvents} onPressDay={(d) => { select(d); setMode('jour'); }} />
            </Slide>
          </SwipeArea>
        </View>
      ) : null}

      {mode === 'jour' ? (
        <View style={{ flex: 1 }}>
          <View style={s.dayStrip}>
            {weekDays.map((d) => {
              const sel = sameDay(d, selected);
              const today = sameDay(d, new Date());
              const has = dayOccurrences(visibleEvents, d).length > 0;
              return (
                <PressScale key={d.toDateString()} onPress={() => select(d)} style={[s.stripDay, sel && { backgroundColor: today ? accent : colors.text }]} scaleTo={0.9}>
                  <Txt variant="caption" weight="600" color={sel ? textOn(today ? accent : '#FFFFFF') : today ? accent : colors.muted}>
                    {cap(JOURS[d.getDay()].slice(0, 1))}
                  </Txt>
                  <Txt variant="headline" color={sel ? textOn(today ? accent : '#FFFFFF') : today ? accent : colors.text} num>{d.getDate()}</Txt>
                  <View style={[s.stripDot, { backgroundColor: has ? (sel ? textOn(today ? accent : '#FFFFFF') : colors.muted) : 'transparent' }]} />
                </PressScale>
              );
            })}
          </View>
          <FadeIn distance={4}>
            <Txt variant="callout" muted style={{ textAlign: 'center', marginBottom: 6 }}>{cap(longDate(selected))}</Txt>
          </FadeIn>
          <SwipeArea onPrev={() => step(-1)} onNext={() => step(1)} style={{ flex: 1 }}>
            <Slide id={selected.toDateString()} dir={dir} style={{ flex: 1 }}>
              <Timeline days={[selected]} events={visibleEvents} />
            </Slide>
          </SwipeArea>
        </View>
      ) : null}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginBottom: 12 },
  navGroup: { flexDirection: 'row', alignItems: 'center', borderRadius: 17, height: 34, paddingHorizontal: 4, overflow: 'hidden' },
  navBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  navToday: { paddingHorizontal: 6, height: 30, alignItems: 'center', justifyContent: 'center' },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10, marginLeft: 4 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 14, padding: 16 },
  weekHead: {
    flexDirection: 'row', paddingRight: 4, paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong,
  },
  weekHeadDay: { flex: 1, alignItems: 'center', gap: 3 },
  weekNum: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dayStrip: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 8 },
  stripDay: { flex: 1, alignItems: 'center', gap: 1, paddingVertical: 7, borderRadius: 14 },
  stripDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },
});
