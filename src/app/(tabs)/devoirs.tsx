import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { Homework } from '../../api/types';
import { animateLayout, Check, Dim, FadeIn, Slide, SwipeArea } from '../../components/motion';
import { Badge, Card, Divider, Empty, ErrorBox, Screen, Segmented, SectionTitle, SkeletonList, Txt } from '../../components/ui';
import { WeekBar } from '../../components/WeekBar';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { colors } from '../../theme';
import { addDays, parseYmd, relativeDay, shortDate, startOfWeek, ymd } from '../../utils/date';

type Filter = 'tout' | 'afaire' | 'controles';

const FILTERS: Filter[] = ['tout', 'afaire', 'controles'];

export default function Devoirs() {
  const { api } = useSession();
  const { data, setData, error, loading, refreshing, refresh, reload } = useLoader(() => api.homework(), [api]);
  const [monday, setMonday] = useState(() => {
    const now = new Date();
    // Le week-end, on affiche directement la semaine suivante.
    return startOfWeek(now.getDay() === 6 || now.getDay() === 0 ? addDays(now, 2) : now);
  });
  const [filter, setFilter] = useState<Filter>('tout');
  const [open, setOpen] = useState<number | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const [dir, setDir] = useState(1);
  const changeWeek = (m: Date) => {
    setDir(m.getTime() >= monday.getTime() ? 1 : -1);
    setMonday(m);
  };
  const from = ymd(monday);
  const to = ymd(addDays(monday, 6));
  const inWeek = (data ?? []).filter((h) => h.dueDate >= from && h.dueDate <= to);
  const week = inWeek.filter((h) => (filter === 'afaire' ? !h.done : filter === 'controles' ? h.isTest : true));
  const byDay = new Map<string, Homework[]>();
  for (const h of week) byDay.set(h.dueDate, [...(byDay.get(h.dueDate) ?? []), h]);
  const left = inWeek.filter((h) => !h.done).length;
  const tests = inWeek.filter((h) => h.isTest).length;

  async function toggle(h: Homework) {
    const next = !h.done;
    if (Platform.OS !== 'web') {
      if (next) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      else Haptics.selectionAsync().catch(() => {});
    }
    if (filter === 'afaire') animateLayout(300);
    setData((d) => d?.map((x) => (x.id === h.id ? { ...x, done: next } : x)) ?? d);
    try {
      setToggleError(null);
      await api.setHomeworkDone(h.id, next);
    } catch {
      setData((d) => d?.map((x) => (x.id === h.id ? { ...x, done: !next } : x)) ?? d);
      setToggleError("Impossible d'enregistrer la modification sur École Directe.");
    }
  }

  return (
    <Screen
      tab="devoirs"
      title="Devoirs"
      subtitle={data ? (left ? `${left} à faire cette semaine` : 'Tout est à jour cette semaine') : undefined}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      <WeekBar monday={monday} onWeek={changeWeek} dots={(d) => (data ?? []).filter((h) => h.dueDate === ymd(d) && !h.done).length} />
      <View style={{ marginTop: 14 }}>
        <Segmented<Filter>
          options={[
            { value: 'tout', label: 'Tout' },
            { value: 'afaire', label: 'À faire', count: left },
            { value: 'controles', label: 'Contrôles', count: tests },
          ]}
          value={filter}
          onChange={(f) => { setDir(FILTERS.indexOf(f) >= FILTERS.indexOf(filter) ? 1 : -1); setFilter(f); }}
        />
      </View>
      {toggleError ? <Txt variant="callout" color={colors.bad} style={{ marginTop: 10 }}>{toggleError}</Txt> : null}

      <SwipeArea onPrev={() => changeWeek(addDays(monday, -7))} onNext={() => changeWeek(addDays(monday, 7))}>
      <Slide id={`${from}-${filter}`} dir={dir} style={{ minHeight: 300 }}>
      {loading ? <View style={{ marginTop: 20 }}><SkeletonList count={3} height={80} /></View>
        : error ? <View style={{ marginTop: 20 }}><ErrorBox message={error} onRetry={reload} /></View>
        : byDay.size === 0 ? (
          <View style={{ marginTop: 20 }}>
            <Empty
              icon="check"
              title={filter === 'controles' ? 'Aucun contrôle' : 'Rien à faire'}
              text={filter === 'controles' ? 'Aucun contrôle prévu cette semaine.' : 'Aucun devoir prévu pour cette semaine.'}
            />
          </View>
        ) : (
          [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items], di) => (
            <FadeIn key={date} delay={di * 60}>
              <SectionTitle right={<Txt variant="caption" muted>{shortDate(parseYmd(date))}</Txt>}>
                {`Pour ${relativeDay(parseYmd(date)).toLowerCase().replace(/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche).*/, '$1')}`}
              </SectionTitle>
              <Card padded={false}>
                {items.map((h, i) => (
                  <View key={h.id}>
                    {i > 0 ? <Divider inset={54} /> : null}
                    <Pressable
                      onPress={() => { animateLayout(); setOpen(open === h.id ? null : h.id); }}
                      style={({ pressed }) => [{ flexDirection: 'row', gap: 14, padding: 16 }, pressed && { backgroundColor: colors.surface2 }]}
                    >
                      <Pressable onPress={() => toggle(h)} hitSlop={12} style={{ marginTop: 1 }}>
                        <Check checked={h.done} color={colors.good} />
                      </Pressable>
                      <Dim on={h.done} style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Txt variant="headline" style={{ flexShrink: 1, textDecorationLine: h.done ? 'line-through' : 'none' }}>{h.subject}</Txt>
                          {h.isTest ? <Badge label="Contrôle" color={colors.warn} /> : null}
                        </View>
                        <Txt variant="callout" muted numberOfLines={open === h.id ? undefined : 2} style={{ lineHeight: 20 }}>
                          {h.content || 'Aucun détail.'}
                        </Txt>
                        {open === h.id && (h.teacher || h.givenOn) ? (
                          <Txt variant="caption" color={colors.faint} style={{ marginTop: 2, fontWeight: '400' }}>
                            {[h.teacher, h.givenOn && `Donné le ${shortDate(parseYmd(h.givenOn))}`].filter(Boolean).join(' · ')}
                          </Txt>
                        ) : null}
                      </Dim>
                    </Pressable>
                  </View>
                ))}
              </Card>
            </FadeIn>
          ))
        )}
      </Slide>
      </SwipeArea>
    </Screen>
  );
}
