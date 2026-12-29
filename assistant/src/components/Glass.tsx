import React from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import { alpha, colors } from '../theme';
import { PressScale } from './motion';

/* Liquid Glass d'iOS 26 quand il est disponible, sinon un fond plein classique. */
type GlassModule = typeof import('expo-glass-effect');
let mod: GlassModule | null = null;
let available = false;
if (Platform.OS === 'ios') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-glass-effect') as GlassModule;
    available = mod.isLiquidGlassAvailable();
  } catch {
    available = false;
  }
}
export const HAS_GLASS = available;

export function Glass({ style, tint, children, interactive }: {
  style?: StyleProp<ViewStyle>; tint?: string; children?: React.ReactNode; interactive?: boolean;
}) {
  if (available && mod) {
    const GlassView = mod.GlassView;
    return (
      <GlassView style={style} glassEffectStyle="regular" colorScheme="dark" tintColor={tint} isInteractive={interactive}>
        {children}
      </GlassView>
    );
  }
  return <View style={[style, { backgroundColor: tint ?? colors.surface2 }]}>{children}</View>;
}

/** Bouton rond en verre (icône au centre). `tint` = couleur d'accent pour un bouton principal. */
export function GlassButton({ size = 40, tint, onPress, children, label, style }: {
  size?: number; tint?: string; onPress: () => void; children: React.ReactNode; label?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressScale onPress={onPress} scaleTo={0.9} accessibilityLabel={label} style={style}>
      <Glass
        tint={tint ? (available ? alpha(tint, 0.85) : tint) : undefined}
        interactive
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
      >
        {children}
      </Glass>
    </PressScale>
  );
}
