import React from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../store/session';
import { alpha, colors } from '../theme';
import { addDays, DAYS_SHORT, MONTHS, sameDay, startOfWeek } from '../utils/date';
import { IconButton, Txt } from './ui';

/** Navigation semaine + sélection d'un jour (lundi → vendredi). */
export function WeekBar({ monday, onWeek, selected, onSelect, dots }: {
  monday: Date;
  onWeek: (d: Date) => void;
  selected?: Date | null;
  onSelect?: (d: Date) => void;
  dots?: (d: Date) => number;
}) {
  const { accent } = useSession();
  const days = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
  const today = new Date();
  const isThisWeek = sameDay(startOfWeek(today), monday);
  const friday = days[4];
  const label = monday.getMonth() === friday.getMonth()
    ? `${monday.getDate()} – ${friday.getDate()} ${MONTHS[friday.getMonth()]}`
    : `${monday.getDate()} ${MONTHS[monday.getMonth()].slice(0, 4)}. – ${friday.getDate()} ${MONTHS[friday.getMonth()].slice(0, 4)}.`;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="headline">{label}</Txt>
          {!isThisWeek ? (
            <Pressable onPress={() => onWeek(startOfWeek(today))} hitSlop={6}>
              <Txt variant="caption" color={accent}>Revenir à cette semaine</Txt>
            </Pressable>
          ) : <Txt variant="caption" muted>Cette semaine</Txt>}
        </View>
        <IconButton icon="chevronLeft" onPress={() => onWeek(addDays(monday, -7))} />
        <IconButton icon="chevronRight" onPress={() => onWeek(addDays(monday, 7))} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {days.map((d) => {
          const active = selected ? sameDay(d, selected) : false;
          const isToday = sameDay(d, today);
          const n = dots?.(d) ?? 0;
          return (
            <Pressable
              key={d.toISOString()}
              onPress={() => onSelect?.(d)}
              disabled={!onSelect}
              style={{
                flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 14, gap: 3,
                backgroundColor: active ? accent : colors.surface,
                borderWidth: 1, borderColor: active ? accent : isToday ? alpha(accent, 0.5) : colors.border,
              }}
            >
              <Txt variant="caption" color={active ? alpha('#FFFFFF', 0.8) : colors.muted}>{DAYS_SHORT[d.getDay()]}</Txt>
              <Txt variant="title" num color={active ? '#fff' : isToday ? accent : colors.text}>{d.getDate()}</Txt>
              <View style={{ height: 4, flexDirection: 'row', gap: 3 }}>
                {Array.from({ length: Math.min(n, 3) }).map((_, i) => (
                  <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: active ? '#fff' : accent }} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
