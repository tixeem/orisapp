import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSession } from '../store/session';
import { alpha, colors, radius } from '../theme';
import { Icon } from './Icon';
import { Txt } from './ui';

/**
 * Floute les notes quand l'option « Cacher les notes » est active.
 * Un appui les affiche toutes jusqu'à ce qu'on quitte l'app.
 */
export function GradeMask({ children, style, top }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Place le libellé en haut (pour les longues listes). */
  top?: boolean;
}) {
  const { gradesHidden, revealGrades } = useSession();
  const fade = useRef(new Animated.Value(gradesHidden ? 1 : 0)).current;
  const [mounted, setMounted] = React.useState(gradesHidden);

  useEffect(() => {
    if (gradesHidden) {
      setMounted(true);
      fade.setValue(1);
    } else {
      Animated.timing(fade, { toValue: 0, duration: 260, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [gradesHidden, fade]);

  return (
    <View style={style}>
      {children}
      {mounted ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents={gradesHidden ? 'auto' : 'none'}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Afficher les notes"
            onPress={() => {
              if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              revealGrades();
            }}
            style={[StyleSheet.absoluteFill, styles.wrap]}
          >
            <BlurView intensity={Platform.OS === 'ios' ? 28 : 60} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, styles.veil]} />
            <View style={[styles.label, top && { justifyContent: 'flex-start', paddingTop: 36 }]}>
              <View style={styles.pill}>
                <Icon name="eye" size={16} color={colors.text} />
                <Txt variant="callout" weight="600">Appuie pour afficher</Txt>
              </View>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  veil: { backgroundColor: alpha(colors.surface, 0.55) },
  label: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 999, backgroundColor: colors.surface3,
  },
});
