import React, { forwardRef, useId } from 'react';
import {
  InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, TextInputProps, View,
} from 'react-native';
import { colors } from '../theme';

/**
 * Champ de texte avec une barre « OK » au-dessus du clavier iPhone :
 * le clavier numérique et les zones sur plusieurs lignes n'ont pas de touche pour fermer le clavier.
 * Chaque champ a sa propre barre (sur iOS, une barre ne se rattache qu'à un seul champ).
 */
export const Input = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps>(function Input(props, ref) {
  const id = `oris-kb-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (Platform.OS !== 'ios') return <TextInput ref={ref} {...props} />;
  return (
    <>
      <TextInput ref={ref} inputAccessoryViewID={id} keyboardAppearance="dark" {...props} />
      <InputAccessoryView nativeID={id} backgroundColor={colors.surface2}>
        <View style={s.bar}>
          <Pressable onPress={() => Keyboard.dismiss()} hitSlop={10} style={({ pressed }) => [s.btn, pressed && { opacity: 0.5 }]}>
            <Text style={s.label}>OK</Text>
          </Pressable>
        </View>
      </InputAccessoryView>
    </>
  );
});

const s = StyleSheet.create({
  bar: {
    height: 44, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong,
  },
  btn: { paddingHorizontal: 6, paddingVertical: 6 },
  label: { color: '#8A96FF', fontSize: 17, fontWeight: '600' },
});
