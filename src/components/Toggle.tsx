import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable } from 'react-native';
import { colors } from '../theme';

/**
 * Interrupteur dessiné en JS : même rendu partout, sans les soucis de
 * placement de l'interrupteur natif dans une ligne.
 */
export function Toggle({ value, onChange, color, disabled }: {
  value: boolean;
  onChange: (v: boolean) => void;
  color: string;
  disabled?: boolean;
}) {
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: value ? 1 : 0, stiffness: 420, damping: 36, mass: 0.9, useNativeDriver: false }).start();
  }, [value, v]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
        onChange(!value);
      }}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <Animated.View
        style={{
          width: 51,
          height: 31,
          borderRadius: 16,
          padding: 2,
          backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [colors.surface3, color] }),
        }}
      >
        <Animated.View
          style={{
            width: 27,
            height: 27,
            borderRadius: 14,
            backgroundColor: '#fff',
            transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 2 },
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
