import React, { useState } from 'react';
import { View } from 'react-native';
import { Card, Empty, ErrorBox, Loading, Screen, Txt } from '../../components/ui';
import { WeekBar } from '../../components/WeekBar';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { alpha, colors } from '../../theme';
import { addDays, hm, longDate, parseYmd, sameDay, startOfWeek, ymd } from '../../utils/date';

function initialDay() {
  const d = new Date();
  if (d.getDay() === 6) return addDays(d, 2);
  if (d.getDay() === 0) return addDays(d, 1);
  return d;
}

export default function Planning() {
  const { api } = useSession();
  const [day, setDay] = useState(initialDay);
  const monday = startOfWeek(day);
  const { data, error, loading, refreshing, refresh, reload } = useLoader(
    () => api.timetable(ymd(monday), ymd(addDays(monday, 6))),
    [api, ymd(monday)],
  );

  const lessons = (data ?? [])
    .filter((l) => sameDay(parseYmd(l.start), day))
    .sort((a, b) => a.start.localeCompare(b.start));
  const minutes = lessons.filter((l) => !l.cancelled).reduce((m, l) => m + (parseYmd(l.end).getTime() - parseYmd(l.start).getTime()) / 60000, 0);

  return (
    <Screen
      title="Planning"
      subtitle={`${longDate(day)}${minutes ? ` · ${Math.floor(minutes / 60)}h${String(Math.round(minutes % 60)).padStart(2, '0')} de cours` : ''}`}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      <WeekBar
        monday={monday}
        onWeek={(m) => setDay(m)}
        selected={day}
        onSelect={setDay}
        dots={(d) => Math.min(3, Math.ceil((data ?? []).filter((l) => sameDay(parseYmd(l.start), d) && !l.cancelled).length / 2))}
      />
      <View style={{ marginTop: 16, gap: 10 }}>
        {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : lessons.length === 0 ? (
          <Empty icon="calendar" title="Aucun cours" text="Profite de ta journée !" />
        ) : (
          lessons.map((l) => {
            const holiday = !l.subject || /cong/i.test(l.label);
            return (
              <View key={l.id} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 46, paddingTop: 14 }}>
                  <Txt weight="700" size={14}>{hm(parseYmd(l.start))}</Txt>
                  <Txt muted size={12}>{hm(parseYmd(l.end))}</Txt>
                </View>
                <Card
                  style={{
                    flex: 1, flexDirection: 'row', gap: 12, padding: 14,
                    backgroundColor: alpha(l.color, 0.12), borderColor: alpha(l.color, 0.35),
                    opacity: l.cancelled ? 0.55 : 1,
                  }}
                >
                  <View style={{ width: 4, borderRadius: 2, backgroundColor: l.color }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt weight="700" style={{ textDecorationLine: l.cancelled ? 'line-through' : 'none' }}>
                      {holiday ? l.label || 'Congés' : l.subject}
                    </Txt>
                    <Txt muted size={13}>{[l.room && `Salle ${l.room}`, l.teacher].filter(Boolean).join(' · ')}</Txt>
                    {l.cancelled ? <Txt size={12} weight="700" style={{ color: colors.bad }}>ANNULÉ</Txt> : null}
                  </View>
                </Card>
              </View>
            );
          })
        )}
      </View>
    </Screen>
  );
}
