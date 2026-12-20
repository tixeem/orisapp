import React from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '../store/session';
import { alpha, colors } from '../theme';
import { addDays, DAYS_SHORT, sameDay, shortDate } from '../utils/date';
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
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevronLeft" onPress={() => onWeek(addDays(monday, -7))} />
        <Txt weight="700" size={17} style={{ flex: 1, textAlign: 'center' }}>
          {shortDate(monday)} – {shortDate(addDays(monday, 4))}
        </Txt>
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
              style={{
                flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, gap: 2,
                backgroundColor: active ? accent : colors.surface,
                borderWidth: 1, borderColor: active ? accent : isToday ? alpha(accent, 0.6) : colors.border,
              }}
            >
              <Txt size={12} style={{ color: active ? '#fff' : colors.muted }}>{DAYS_SHORT[d.getDay()]}</Txt>
              <Txt size={19} weight="800" style={{ color: active ? '#fff' : colors.text }}>{d.getDate()}</Txt>
              <View style={{ height: 6, flexDirection: 'row', gap: 3 }}>
                {Array.from({ length: Math.min(n, 3) }).map((_, i) => (
                  <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: active ? '#fff' : accent }} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

