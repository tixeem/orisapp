import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '../theme';
import { hexToHsl, hslToHex, Hsl, isHex, normHex } from '../utils/color';
import { Input } from './KeyboardDone';
import { Txt } from './ui';

const PRESETS = [
  '#FF6B6B', '#FF8E3C', '#F7B731', '#A3CB38', '#20BF6B', '#0FB9B1',
  '#2D98DA', '#4B7BEC', '#8854D0', '#C56CF0', '#F368E0', '#EB3B5A',
];

const HUES = ['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'];

/** Sélecteur de couleur : teinte, intensité, luminosité, couleurs rapides et code hex. */
export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [hsl, setHsl] = useState<Hsl>(() => hexToHsl(value));
  const [hex, setHex] = useState(value);

  // Suit les changements venant de l'extérieur (couleur rapide, hex).
  useEffect(() => {
    if (value.toUpperCase() !== hslToHex(hsl)) setHsl(hexToHsl(value));
    setHex(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function update(next: Hsl) {
    setHsl(next);
    const h = hslToHex(next);
    setHex(h);
    onChange(h);
  }

  return (
    <View style={{ gap: 16 }}>
      <Slider
        label="Teinte"
        value={hsl.h / 360}
        colors={HUES}
        onChange={(t) => update({ ...hsl, h: Math.round(t * 360) % 360 })}
      />
      <Slider
        label="Intensité"
        value={(hsl.s - 30) / 70}
        colors={[hslToHex({ ...hsl, s: 30 }), hslToHex({ ...hsl, s: 100 })]}
        onChange={(t) => update({ ...hsl, s: Math.round(30 + t * 70) })}
      />
      <Slider
        label="Luminosité"
        value={(hsl.l - 35) / 40}
        colors={[hslToHex({ ...hsl, l: 35 }), hslToHex({ ...hsl, l: 75 })]}
        onChange={(t) => update({ ...hsl, l: Math.round(35 + t * 40) })}
      />

      {[PRESETS.slice(0, 6), PRESETS.slice(6)].map((row, r) => (
      <View key={r} style={styles.presets}>
        {row.map((c) => (
          <Pressable
            key={c}
            accessibilityLabel={`Couleur ${c}`}
            onPress={() => onChange(c)}
            style={[styles.preset, { backgroundColor: c }, value.toUpperCase() === c && styles.presetOn]}
          />
        ))}
      </View>
      ))}

      <View style={styles.hexRow}>
        <Txt variant="callout" muted numberOfLines={1} style={{ flexShrink: 0 }}>Code</Txt>
        <Input
          value={hex}
          onChangeText={(t) => {
            setHex(t);
            if (isHex(t)) onChange(normHex(t));
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          placeholder="#3D7BFA"
          placeholderTextColor={colors.faint}
          style={styles.hexInput}
        />
      </View>
    </View>
  );
}

function Slider({ label, value, colors: stops, onChange }: {
  label: string; value: number; colors: string[]; onChange: (t: number) => void;
}) {
  const width = useRef(1);
  const cb = useRef(onChange);
  cb.current = onChange;
  const clamp = (x: number) => Math.max(0, Math.min(1, x));

  const startX = useRef(0);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        cb.current(clamp(startX.current / width.current));
      },
      onPanResponderMove: (e, g) => cb.current(clamp((g.moveX - g.x0 + startX.current) / width.current)),
    }),
  ).current;

  const t = clamp(value);
  return (
    <View style={{ gap: 8 }}>
      <Txt variant="caption" muted style={{ fontWeight: '600' }}>{label}</Txt>
      <View
        onLayout={(e) => { width.current = Math.max(1, e.nativeEvent.layout.width); }}
        style={styles.track}
        {...pan.panHandlers}
      >
        <LinearGradient colors={stops as [string, string, ...string[]]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.bar} pointerEvents="none" />
        <View pointerEvents="none" style={[styles.knob, { left: `${t * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 30, justifyContent: 'center' },
  bar: { height: 14, borderRadius: 7 },
  knob: {
    position: 'absolute', width: 26, height: 26, marginLeft: -13, borderRadius: 13, backgroundColor: '#fff',
    borderWidth: 3, borderColor: 'rgba(0,0,0,0.15)',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
  },
  presets: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  preset: { width: 36, height: 36, borderRadius: 18 },
  presetOn: { borderWidth: 3, borderColor: '#fff' },
  hexRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface2,
    borderRadius: radius.md, paddingHorizontal: 14, height: 46,
  },
  hexInput: { color: colors.text, fontSize: 17, fontWeight: '600', flex: 1, textAlign: 'right', paddingHorizontal: 0, marginLeft: 12, height: '100%' },
});
