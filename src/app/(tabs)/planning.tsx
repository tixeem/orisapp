import React, { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/Icon';
import { FadeIn, Pulse, Slide, SwipeArea } from '../../components/motion';
import { Badge, Card, Empty, ErrorBox, Screen, SkeletonList, Txt } from '../../components/ui';
import { WeekBar } from '../../components/WeekBar';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { colors } from '../../theme';
import { addDays, hm, longDate, parseYmd, sameDay, startOfWeek, ymd } from '../../utils/date';

function initialDay() {
  const d = new Date();
  if (d.getDay() === 6) return addDays(d, 2);
  if (d.getDay() === 0) return addDays(d, 1);
  return d;
}

export default function Planning() {
  const { api } = useSession();
  const [day, setDayState] = useState(initialDay);
  const [dir, setDir] = useState(1);
  const setDay = (d: Date) => {
    setDir(d.getTime() >= day.getTime() ? 1 : -1);
    setDayState(d);
  };
  /** Jour de classe suivant / précédent (on saute le week-end). */
  const shiftDay = (n: number) => {
    let d = addDays(day, n);
    while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, n);
    setDay(d);
  };
  const now = new Date();
  const monday = startOfWeek(day);
  const { data, error, loading, refreshing, refresh, reload } = useLoader(
    () => api.timetable(ymd(monday), ymd(addDays(monday, 6))),
    [api, ymd(monday)],
  );

  const lessons = (data ?? [])
    .filter((l) => sameDay(parseYmd(l.start), day))
    .sort((a, b) => a.start.localeCompare(b.start));
  const active = lessons.filter((l) => !l.cancelled && l.subject);
  const minutes = active.reduce((m, l) => m + (parseYmd(l.end).getTime() - parseYmd(l.start).getTime()) / 60000, 0);
  const range = active.length ? `${hm(parseYmd(active[0].start))} – ${hm(parseYmd(active[active.length - 1].end))}` : null;

  return (
    <Screen tab="planning" title="Planning" subtitle={longDate(day)} refreshing={refreshing} onRefresh={refresh}>
      <WeekBar
        monday={monday}
        onWeek={(m) => setDay(m)}
        selected={day}
        onSelect={setDay}
        dots={(d) => Math.min(3, Math.ceil((data ?? []).filter((l) => sameDay(parseYmd(l.start), d) && !l.cancelled && l.subject).length / 2))}
      />

      {!loading && range ? (
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 18, paddingHorizontal: 2 }}>
          <Meta icon="clock" text={`${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, '0')} de cours`} />
          <Meta icon="calendar" text={range} />
        </View>
      ) : null}

      <SwipeArea onPrev={() => shiftDay(-1)} onNext={() => shiftDay(1)}>
      <Slide id={ymd(day)} dir={dir} style={{ marginTop: 14, gap: 8, minHeight: 300 }}>
        {loading ? <SkeletonList count={4} /> : error ? <ErrorBox message={error} onRetry={reload} /> : lessons.length === 0 ? (
          <Empty icon="calendar" title="Aucun cours" text="Pas de cours prévu ce jour-là." />
        ) : (
          lessons.map((l, i) => {
            const live = !l.cancelled && parseYmd(l.start) <= now && parseYmd(l.end) > now;
            const holiday = !l.subject || /cong/i.test(l.label);
            return (
              <FadeIn key={l.id} delay={i * 40} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 44, paddingTop: 14, alignItems: 'flex-end' }}>
                  <Txt variant="callout" weight="600" num>{hm(parseYmd(l.start))}</Txt>
                  <Txt variant="caption" muted num>{hm(parseYmd(l.end))}</Txt>
                </View>
                <Card style={{ flex: 1, flexDirection: 'row', gap: 12, padding: 14, opacity: l.cancelled ? 0.6 : 1 }}>
                  <View style={{ width: 3, borderRadius: 2, backgroundColor: holiday ? colors.faint : l.color }} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Txt variant="headline" style={{ flexShrink: 1, textDecorationLine: l.cancelled ? 'line-through' : 'none' }}>
                        {holiday ? l.label || 'Congés' : l.subject}
                      </Txt>
                      {l.cancelled ? <Badge label="Annulé" color={colors.bad} /> : null}
                      {live ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Pulse color={colors.good} />
                          <Txt variant="caption" color={colors.good}>En cours</Txt>
                        </View>
                      ) : null}
                    </View>
                    {!holiday ? (
                      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
                        {l.room ? <Meta icon="pin" text={l.room} small /> : null}
                        {l.teacher ? <Meta icon="user" text={l.teacher} small /> : null}
                      </View>
                    ) : null}
                  </View>
                </Card>
              </FadeIn>
            );
          })
        )}
      </Slide>
      </SwipeArea>
    </Screen>
  );
}

function Meta({ icon, text, small }: { icon: 'clock' | 'calendar' | 'pin' | 'user'; text: string; small?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name={icon} size={small ? 13 : 15} color={colors.muted} />
      <Txt variant={small ? 'caption' : 'callout'} muted style={small ? { fontWeight: '400' } : undefined}>{text}</Txt>
    </View>
  );
}

