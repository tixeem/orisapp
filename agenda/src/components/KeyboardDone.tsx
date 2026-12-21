import React, { forwardRef, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Keyboard, KeyboardEvent, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, useWindowDimensions,
} from 'react-native';
import { colors } from '../theme';

/**
 * Champ de texte de l'app (thème sombre du clavier sur iPhone).
 * Le bouton « OK » pour fermer le clavier est affiché par <KeyboardBar />.
 */
export const Input = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps>(function Input(props, ref) {
  return <TextInput ref={ref} keyboardAppearance="dark" {...props} />;
});

/**
 * Barre « OK » collée au-dessus du clavier iPhone, dessinée en JS.
 * (L'ancienne barre native se dessinait par-dessus les champs sur iOS récent.)
 * À placer en dernier enfant d'un écran qui va jusqu'en bas de l'écran.
 */
export function KeyboardBar() {
  const { height: winH } = useWindowDimensions();
  const [kb, setKb] = useState(0);
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = (e: KeyboardEvent) => {
      const h = Math.max(0, winH - e.endCoordinates.screenY);
      setKb(h);
      y.setValue(0);
      Animated.timing(y, {
        toValue: 1,
        duration: e.duration || 250,
        easing: Easing.bezier(0.17, 0.59, 0.4, 0.77),
        useNativeDriver: true,
      }).start();
    };
    const hide = (e: KeyboardEvent) => {
      Animated.timing(y, { toValue: 0, duration: e?.duration || 200, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setKb(0);
      });
    };
    const a = Keyboard.addListener('keyboardWillShow', show);
    const b = Keyboard.addListener('keyboardWillHide', hide);
    return () => {
      a.remove();
      b.remove();
    };
  }, [winH, y]);

  if (Platform.OS !== 'ios' || !kb) return null;
  return (
    <Animated.View
      style={[
        s.bar,
        { bottom: kb, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [kb, 0] }) }] },
      ]}
    >
      <Pressable onPress={() => Keyboard.dismiss()} hitSlop={10} style={({ pressed }) => [s.btn, pressed && { opacity: 0.5 }]}>
        <Text style={s.label}>OK</Text>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, height: 44, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center',
    paddingHorizontal: 16, backgroundColor: colors.surface2,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong,
  },
  btn: { paddingHorizontal: 6, paddingVertical: 6 },
  label: { color: '#8A96FF', fontSize: 17, fontWeight: '600' },
});
