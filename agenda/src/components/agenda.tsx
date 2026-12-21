import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AgendaEvent, Occurrence, occurrences, useAccount, useColorOf } from '../store/account';
import { alpha, colors, textOn } from '../theme';
import { addDays, hm, JOURS_COURTS, monthGrid, sameDay, startOfDay, stamp } from '../utils/date';
import { Icon } from './Icon';
import { PressScale, Pulse } from './motion';
import { Txt } from './ui';

/* ---------- Ouvrir un événement ---------- */

export function openOccurrence(o: Occurrence) {
  router.push({ pathname: '/details', params: { id: o.ev.id, at: String(o.start.getTime()) } });
}

export function newEvent(day?: Date, hour?: number) {
  const params: Record<string, string> = {};
  if (day) params.date = stamp(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour ?? 0, 0));
  if (hour != null) params.hour = String(hour);
  router.push({ pathname: '/evenement', params });
}

/* ---------- Ligne d'événement (listes) ---------- */

export function EventRow({ o, showDay }: { o: Occurrence; showDay?: boolean }) {
  const colorOf = useColorOf();
  const c = colorOf(o.ev);
  const now = Date.now();
  const live = !o.ev.allDay && o.start.getTime() <= now && o.end.getTime() > now;
  return (
    <PressScale onPress={() => openOccurrence(o)} style={s.row} scaleTo={0.98}>
      <View style={[s.bar, { backgroundColor: c }]} />
      <View style={{ width: 54 }}>
        {o.ev.allDay ? (
          <Txt variant="caption" weight="600" muted>Journée</Txt>
        ) : (
          <>
            <Txt variant="callout" weight="600" num>{hm(o.start)}</Txt>
            <Txt variant="caption" muted num>{hm(o.end)}</Txt>
          </>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          {live ? <Pulse color={c} size={7} /> : null}
          <Txt variant="headline" weight="600" numberOfLines={1} style={{ flex: 1 }}>{o.ev.title || 'Sans titre'}</Txt>
        </View>
        {o.ev.location || showDay ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {o.ev.location ? <Icon name="pin" size={12} color={colors.muted} /> : null}
            <Txt variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>
              {o.ev.location}
            </Txt>
          </View>
        ) : null}
      </View>
      {o.ev.repeat !== 'none' ? <Icon name="repeat" size={14} color={colors.faint} /> : null}
      {o.ev.alert != null ? <Icon name="bell" size={14} color={colors.faint} /> : null}
    </PressScale>
  );
}

/* ---------- Grille d'un mois ---------- */

export function MonthGrid({ month, selected, onSelect, events, compact }: {
  month: Date; selected: Date; onSelect: (d: Date) => void; events?: AgendaEvent[]; compact?: boolean;
}) {
  const { accent } = useAccount();
  const colorOf = useColorOf();
  const days = useMemo(() => monthGrid(month), [month]);
  const today = new Date();
  // Couleurs des événements de chaque jour (3 pastilles max).
  const dots = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!events) return map;
    for (const o of occurrences(events, days[0], addDays(days[41], 1))) {
      let d = startOfDay(o.start);
      const last = o.ev.allDay ? startOfDay(o.end) : startOfDay(new Date(o.end.getTime() - 1));
      for (let i = 0; i < 40 && d <= last; i++, d = addDays(d, 1)) {
        const k = d.toDateString();
        const list = map.get(k) ?? [];
        const c = colorOf(o.ev);
        if (list.length < 3 && !list.includes(c)) list.push(c);
        map.set(k, list);
      }
    }
    return map;
  }, [events, days, colorOf]);
  // On n'affiche que les semaines utiles (5 ou 6).
  const weeks = days[35].getMonth() === month.getMonth() ? 6 : 5;
  const cell = compact ? 38 : 48;

  return (
    <View>
      <View style={s.weekHead}>
        {JOURS_COURTS.map((j, i) => (
          <Txt key={i} variant="caption" weight="600" color={i >= 5 ? colors.faint : colors.muted} style={s.weekDay}>{j}</Txt>
        ))}
      </View>
      {Array.from({ length: weeks }).map((_, w) => (
        <View key={w} style={[{ flexDirection: 'row' }, !compact && s.weekRow]}>
          {days.slice(w * 7, w * 7 + 7).map((d) => {
            const inMonth = d.getMonth() === month.getMonth();
            const isToday = sameDay(d, today);
            const isSel = sameDay(d, selected);
            const list = dots.get(d.toDateString()) ?? [];
            const bg = isSel ? (isToday ? accent : colors.text) : 'transparent';
            const fg = isSel ? textOn(isToday ? accent : '#FFFFFF') : isToday ? accent : inMonth ? colors.text : colors.faint;
            return (
              <Pressable
                key={d.toDateString()}
                onPress={() => {
                  if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
                  onSelect(d);
                }}
                style={[s.cell, { height: cell }]}
                accessibilityLabel={d.toDateString()}
              >
                <View style={[s.dayCircle, { backgroundColor: bg }]}>
                  <Txt variant="callout" weight={isToday || isSel ? '700' : '500'} color={fg} num>{d.getDate()}</Txt>
                </View>
                {!compact ? (
                  <View style={s.dots}>
                    {list.map((c) => <View key={c} style={[s.dot, { backgroundColor: inMonth ? c : alpha(c, 0.4) }]} />)}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/* ---------- Roue (heures / minutes) ---------- */

const ITEM = 38;

function Wheel({ values, value, onChange, format }: {
  values: number[]; value: number; onChange: (v: number) => void; format: (v: number) => string;
}) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const index = Math.max(0, values.indexOf(value));
  const current = useRef(index);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shown, setShown] = useState(index);

  useEffect(() => {
    if (index !== current.current) {
      current.current = index;
      setShown(index);
      ref.current?.scrollTo({ y: index * ITEM, animated: true });
    }
  }, [index]);

  return (
    <View style={{ height: ITEM * 5, width: 72 }}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: index * ITEM }}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
        scrollEventThrottle={16}
        nestedScrollEnabled
        onLayout={() => ref.current?.scrollTo({ y: current.current * ITEM, animated: false })}
        onScroll={(e) => {
          const i = Math.max(0, Math.min(values.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM)));
          if (i !== shown) {
            setShown(i);
            if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
          }
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            if (i !== current.current) {
              current.current = i;
              onChange(values[i]);
            }
          }, 140);
        }}
      >
        {values.map((v, i) => (
          <Pressable key={v} onPress={() => ref.current?.scrollTo({ y: i * ITEM, animated: true })} style={s.wheelItem}>
            <Txt
              size={i === shown ? 23 : 19}
              weight={i === shown ? '600' : '400'}
              color={i === shown ? colors.text : Math.abs(i - shown) === 1 ? colors.muted : colors.faint}
              num
            >
              {format(v)}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const two = (n: number) => String(n).padStart(2, '0');

/** Choix d'une heure avec deux roues, comme le réveil de l'iPhone. */
export function TimePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const h = value.getHours();
  const m = Math.round(value.getMinutes() / 5) * 5 % 60;
  const set = (hh: number, mm: number) => {
    const d = new Date(value);
    d.setHours(hh, mm, 0, 0);
    onChange(d);
  };
  return (
    <View style={s.picker}>
      <View style={s.band} pointerEvents="none" />
      <Wheel values={HOURS} value={h} onChange={(v) => set(v, m)} format={two} />
      <Txt size={23} weight="600">:</Txt>
      <Wheel values={MINUTES} value={m} onChange={(v) => set(h, v)} format={two} />
    </View>
  );
}

/* ---------- Grille horaire (semaine / jour) ---------- */

export const HOUR = 52;

type Placed = { o: Occurrence; top: number; height: number; col: number; cols: number };

/** Place les événements d'un jour en colonnes quand ils se chevauchent. */
function layoutDay(list: Occurrence[], day: Date): Placed[] {
  const d0 = startOfDay(day).getTime();
  const items = list
    .filter((o) => !o.ev.allDay)
    .map((o) => {
      const a = Math.max(0, (o.start.getTime() - d0) / 60_000);
      const b = Math.min(24 * 60, (o.end.getTime() - d0) / 60_000);
      return { o, a, b: Math.max(b, a + 20) };
    })
    .sort((x, y) => x.a - y.a || y.b - x.b);
  const out: Placed[] = [];
  let group: { it: (typeof items)[number]; col: number }[] = [];
  let groupEnd = -1;
  const flush = () => {
    const cols = Math.max(1, ...group.map((g) => g.col + 1));
    for (const g of group) {
      out.push({ o: g.it.o, top: (g.it.a / 60) * HOUR, height: Math.max(22, ((g.it.b - g.it.a) / 60) * HOUR - 2), col: g.col, cols });
    }
    group = [];
  };
  for (const it of items) {
    if (it.a >= groupEnd && group.length) flush();
    const used = new Set(group.filter((g) => g.it.b > it.a).map((g) => g.col));
    let col = 0;
    while (used.has(col)) col++;
    group.push({ it, col });
    groupEnd = Math.max(groupEnd, it.b);
  }
  if (group.length) flush();
  return out;
}

export function Timeline({ days, events, onPressDay }: {
  days: Date[]; events: AgendaEvent[]; onPressDay?: (d: Date) => void;
}) {
  const colorOf = useColorOf();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  const fromMs = startOfDay(days[0]).getTime();
  const toMs = addDays(startOfDay(days[days.length - 1]), 1).getTime();
  const all = useMemo(() => occurrences(events, new Date(fromMs), new Date(toMs)), [events, fromMs, toMs]);
  const perDay = days.map((d) => {
    const d0 = startOfDay(d);
    const d1 = addDays(d0, 1);
    const list = all.filter((o) => o.start < d1 && (o.ev.allDay ? addDays(startOfDay(o.end), 1) : o.end) > d0);
    return { d, allDay: list.filter((o) => o.ev.allDay), placed: layoutDay(list, d) };
  });
  const hasAllDay = perDay.some((p) => p.allDay.length);
  const wide = days.length === 1;
  const todayIdx = days.findIndex((d) => sameDay(d, now));
  const nowTop = ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR;

  // Au premier affichage : on descend vers l'heure actuelle (ou 7 h).
  useEffect(() => {
    const target = todayIdx >= 0 ? Math.max(0, nowTop - HOUR * 2) : HOUR * 7;
    const t = setTimeout(() => ref.current?.scrollTo({ y: target, animated: false }), 30);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.toDateString(), days.length]);

  return (
    <View style={{ flex: 1 }}>
      {hasAllDay ? (
        <View style={[s.allDayRow]}>
          <Txt variant="caption" muted style={{ width: 44, textAlign: 'right', paddingRight: 6, fontSize: 10 }}>journée</Txt>
          {perDay.map((p) => (
            <View key={p.d.toDateString()} style={{ flex: 1, gap: 2, paddingHorizontal: 1 }}>
              {p.allDay.slice(0, wide ? 4 : 2).map((o) => {
                const c = colorOf(o.ev);
                return (
                  <Pressable key={o.key} onPress={() => openOccurrence(o)} style={[s.allDayChip, { backgroundColor: alpha(c, 0.3) }]}>
                    <Txt size={11} weight="600" color={colors.text} numberOfLines={1}>{o.ev.title || 'Sans titre'}</Txt>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
      <ScrollView ref={ref} contentContainerStyle={{ paddingBottom: 120 }} contentInsetAdjustmentBehavior="automatic">
        <View style={{ flexDirection: 'row', height: HOUR * 24 + 20, paddingTop: 12 }}>
          <View style={{ width: 44 }}>
            {HOURS.map((h) => (
              <Txt key={h} variant="caption" muted num style={[s.hourLabel, { top: h * HOUR - 7 }]}>
                {h === 0 ? '' : `${two(h)}:00`}
              </Txt>
            ))}
          </View>
          {perDay.map((p, di) => (
            <Pressable
              key={p.d.toDateString()}
              style={[s.dayCol, di > 0 && s.dayColBorder]}
              onPress={(e) => {
                const hour = Math.max(0, Math.min(23, Math.floor(e.nativeEvent.locationY / HOUR)));
                if (onPressDay && !wide) onPressDay(p.d);
                else newEvent(p.d, hour);
              }}
            >
              {HOURS.map((h) => <View key={h} style={[s.hourLine, { top: h * HOUR }]} />)}
              {p.placed.map(({ o, top, height, col, cols }) => {
                const c = colorOf(o.ev);
                const w = 100 / cols;
                return (
                  <Pressable
                    key={o.key}
                    onPress={() => openOccurrence(o)}
                    style={({ pressed }) => [
                      s.block,
                      !wide && s.blockNarrow,
                      { top, height, left: `${col * w}%`, width: `${w}%`, backgroundColor: alpha(c, pressed ? 0.42 : 0.26), borderLeftColor: c },
                    ]}
                  >
                    <Txt size={wide ? 13 : 10} weight="700" color={colors.text} numberOfLines={wide ? (height > 40 ? 2 : 1) : Math.max(1, Math.floor(height / 13))} style={!wide ? { lineHeight: 12 } : undefined}>{o.ev.title || 'Sans titre'}</Txt>
                    {wide && height > 34 ? (
                      <Txt size={wide ? 12 : 10} color={alpha('#FFFFFF', 0.75)} numberOfLines={1}>
                        {hm(o.start)}{wide && o.ev.location ? ` · ${o.ev.location}` : ''}
                      </Txt>
                    ) : null}
                  </Pressable>
                );
              })}
              {di === todayIdx ? (
                <View style={[s.nowLine, { top: nowTop }]} pointerEvents="none">
                  <View style={[s.nowDot, { backgroundColor: colors.bad }]} />
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
        {todayIdx >= 0 ? (
          <View style={[s.nowLabel, { top: nowTop + 12 - 9, backgroundColor: colors.bad }]} pointerEvents="none">
            <Txt size={10} weight="700" color="#fff" num>{hm(now)}</Txt>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 14,
    paddingVertical: 12, paddingRight: 14, paddingLeft: 0, overflow: 'hidden', minHeight: 62,
  },
  bar: { width: 4, alignSelf: 'stretch', borderTopRightRadius: 3, borderBottomRightRadius: 3, marginRight: 2 },
  weekHead: { flexDirection: 'row', marginBottom: 4 },
  weekRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 2 },
  weekDay: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 3 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 4 },
  band: { position: 'absolute', left: 20, right: 20, top: ITEM * 2 + 4, height: ITEM, borderRadius: 10, backgroundColor: colors.surface2 },
  wheelItem: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  allDayRow: {
    flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6, paddingRight: 4,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong,
  },
  allDayChip: { borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  hourLabel: { position: 'absolute', right: 6, fontSize: 10 },
  dayCol: { flex: 1, position: 'relative' },
  dayColBorder: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  hourLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  block: { position: 'absolute', borderRadius: 6, borderLeftWidth: 3, paddingHorizontal: 6, paddingVertical: 4, overflow: 'hidden', marginRight: 1 },
  blockNarrow: { borderRadius: 4, borderLeftWidth: 2, paddingHorizontal: 2, paddingVertical: 2 },
  nowLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: '#FF453A', zIndex: 5 },
  nowDot: { position: 'absolute', left: -4, top: -3, width: 8, height: 8, borderRadius: 4 },
  nowLabel: { position: 'absolute', left: 2, borderRadius: 5, paddingHorizontal: 4, paddingVertical: 1, zIndex: 6 },
});
