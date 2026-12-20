import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

/**
 * Slider de valeur (note, coefficient…) : on touche ou on fait glisser,
 * la valeur suit le doigt par pas réguliers avec un petit retour haptique.
 */
export function ValueSlider({ value, min, max, step, color, onChange, ticks }: {
  value: number;
  min: number;
  max: number;
  step: number;
  color: string;
  onChange: (v: number) => void;
  /** Graduations à afficher sous la barre (valeurs). */
  ticks?: number[];
}) {
  const width = useRef(1);
  const startX = useRef(0);
  const last = useRef(value);
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
    last.current = value;
  });

  const toValue = (x: number) => {
    const t = Math.max(0, Math.min(1, x / width.current));
    const raw = min + t * (max - min);
    const v = Math.round(raw / step) * step;
    return Math.max(min, Math.min(max, Number(v.toFixed(2))));
  };
  const emit = (v: number) => {
    if (v === last.current) return;
    last.current = v;
    if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
    cb.current(v);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        emit(toValue(startX.current));
      },
      onPanResponderMove: (_, g) => emit(toValue(startX.current + g.dx)),
    }),
  ).current;

  const t = (value - min) / (max - min);
  return (
    <View>
      <View
        style={s.track}
        onLayout={(e) => { width.current = Math.max(1, e.nativeEvent.layout.width); }}
        {...pan.panHandlers}
      >
        <View pointerEvents="none" style={s.bar}>
          <View style={[s.fill, { width: `${t * 100}%`, backgroundColor: color }]} />
        </View>
        <View pointerEvents="none" style={[s.knob, { left: `${t * 100}%` }]} />
      </View>
      {ticks ? (
        <View pointerEvents="none" style={s.ticks}>
          {ticks.map((v) => (
            <View key={v} style={[s.tick, { left: `${((v - min) / (max - min)) * 100}%` }]}>
              <View style={s.tickMark} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  track: { height: 36, justifyContent: 'center' },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.surface3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  knob: {
    position: 'absolute', width: 28, height: 28, marginLeft: -14, borderRadius: 14, backgroundColor: '#fff',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  ticks: { height: 6, marginTop: -4 },
  tick: { position: 'absolute', width: 2, marginLeft: -1, alignItems: 'center' },
  tickMark: { width: 2, height: 5, borderRadius: 1, backgroundColor: colors.surface3 },
});
