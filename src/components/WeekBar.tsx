import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSession } from '../store/session';
import { alpha, colors, textOn } from '../theme';
import { addDays, DAYS_SHORT, MONTHS, sameDay, startOfWeek } from '../utils/date';
import { spring } from './motion';
import { IconButton, Txt } from './ui';

const GAP = 6;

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
  const selIndex = selected ? days.findIndex((d) => sameDay(d, selected)) : -1;
  const [w, setW] = useState(0);
  const cellW = (w - GAP * 4) / 5;
  const x = useRef(new Animated.Value(Math.max(0, selIndex))).current;
  useEffect(() => {
    if (selIndex >= 0) Animated.spring(x, { toValue: selIndex, ...spring.snappy }).start();
  }, [selIndex, x]);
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
      <View style={{ flexDirection: 'row', gap: GAP }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {cellW > 0 && selIndex >= 0 ? (
          <Animated.View
            style={{
              position: 'absolute', top: 0, bottom: 0, left: 0, width: cellW, borderRadius: 12, backgroundColor: accent,
              transform: [{ translateX: Animated.multiply(x, cellW + GAP) }],
            }}
          />
        ) : null}
        {days.map((d, i) => {
          const active = i === selIndex;
          const isToday = sameDay(d, today);
          const n = dots?.(d) ?? 0;
          return (
            <Pressable
              key={d.toISOString()}
              onPress={() => onSelect?.(d)}
              disabled={!onSelect}
              style={({ pressed }) => ({
                flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12, gap: 3,
                backgroundColor: active ? 'transparent' : pressed ? colors.surface2 : colors.surface,
              })}
            >
              <Txt variant="caption" color={active ? alpha(textOn(accent), 0.85) : colors.muted}>{DAYS_SHORT[d.getDay()]}</Txt>
              <Txt variant="title" num color={active ? textOn(accent) : isToday ? accent : colors.text}>{d.getDate()}</Txt>
              <View style={{ height: 4, flexDirection: 'row', gap: 3 }}>
                {Array.from({ length: Math.min(n, 3) }).map((_, k) => (
                  <View key={k} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: active ? textOn(accent) : accent }} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
