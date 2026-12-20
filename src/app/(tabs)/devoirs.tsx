import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import type { Homework } from '../../api/types';
import { Icon } from '../../components/Icon';
import { Card, Empty, ErrorBox, Loading, Screen, Segmented, SectionTitle, Txt } from '../../components/ui';
import { WeekBar } from '../../components/WeekBar';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { alpha, colors } from '../../theme';
import { addDays, parseYmd, relativeDay, startOfWeek, ymd } from '../../utils/date';

type Filter = 'tout' | 'afaire' | 'controles';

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

  const from = ymd(monday);
  const to = ymd(addDays(monday, 6));
  const week = (data ?? [])
    .filter((h) => h.dueDate >= from && h.dueDate <= to)
    .filter((h) => (filter === 'afaire' ? !h.done : filter === 'controles' ? h.isTest : true));
  const byDay = new Map<string, Homework[]>();
  for (const h of week) byDay.set(h.dueDate, [...(byDay.get(h.dueDate) ?? []), h]);
  const left = week.filter((h) => !h.done).length;

  async function toggle(h: Homework) {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = !h.done;
    setData((d) => d?.map((x) => (x.id === h.id ? { ...x, done: next } : x)) ?? d);
    try {
      setToggleError(null);
      await api.setHomeworkDone(h.id, next);
    } catch {
      setData((d) => d?.map((x) => (x.id === h.id ? { ...x, done: !next } : x)) ?? d);
      setToggleError("Impossible d'enregistrer sur École Directe.");
    }
  }

  return (
    <Screen title="Devoirs" subtitle={data ? `${left} à faire cette semaine` : undefined} refreshing={refreshing} onRefresh={refresh}>
      <WeekBar
        monday={monday}
        onWeek={setMonday}
        dots={(d) => (data ?? []).filter((h) => h.dueDate === ymd(d) && !h.done).length}
      />
      <View style={{ marginTop: 12 }}>
        <Segmented<Filter>
          options={[{ value: 'tout', label: 'Tout' }, { value: 'afaire', label: 'À faire' }, { value: 'controles', label: 'Contrôles' }]}
          value={filter}
          onChange={setFilter}
        />
      </View>
      {toggleError ? <Txt style={{ color: colors.bad, marginTop: 8 }}>{toggleError}</Txt> : null}

      {loading ? <Loading /> : error ? <View style={{ marginTop: 16 }}><ErrorBox message={error} onRetry={reload} /></View> : (
        byDay.size === 0 ? (
          <View style={{ marginTop: 16 }}>
            <Empty icon="check" title="Semaine libre" text="Aucun devoir pour cette sélection." />
          </View>
        ) : (
          [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => (
            <View key={date}>
              <SectionTitle>{relativeDay(parseYmd(date))}</SectionTitle>
              <View style={{ gap: 8 }}>
                {items.map((h) => (
                  <Card key={h.id} onPress={() => setOpen(open === h.id ? null : h.id)} style={h.done ? { opacity: 0.55 } : undefined}>
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                      <Pressable
                        onPress={() => toggle(h)}
                        hitSlop={12}
                        style={{
                          width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                          borderColor: h.done ? colors.good : colors.faint, backgroundColor: h.done ? colors.good : 'transparent',
                        }}
                      >
                        {h.done ? <Icon name="check" size={15} color="#fff" strokeWidth={3} /> : null}
                      </Pressable>
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Txt weight="700" style={{ flexShrink: 1, textDecorationLine: h.done ? 'line-through' : 'none' }}>{h.subject}</Txt>
                          {h.isTest ? (
                            <View style={{ backgroundColor: alpha(colors.warn, 0.2), borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
                              <Txt size={11} weight="700" style={{ color: colors.warn }}>CONTRÔLE</Txt>
                            </View>
                          ) : null}
                        </View>
                        <Txt muted size={14} numberOfLines={open === h.id ? undefined : 2}>{h.content || 'Pas de détail.'}</Txt>
                        {open === h.id ? (
                          <Txt muted size={12} style={{ marginTop: 4 }}>
                            {[h.teacher, h.givenOn && `donné le ${parseYmd(h.givenOn).toLocaleDateString('fr-FR')}`].filter(Boolean).join(' · ')}
                          </Txt>
                        ) : null}
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            </View>
          ))
        )
      )}
      <Txt muted size={12} style={{ marginTop: 16, textAlign: 'center' }}>
        Coche un devoir pour le marquer comme fait (synchronisé avec École Directe).
      </Txt>
    </Screen>
  );
}
