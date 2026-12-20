import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ring } from '../components/charts';
import { Icon } from '../components/Icon';
import { FadeIn, PressScale } from '../components/motion';
import { Button, IconButton, Txt } from '../components/ui';
import { getDeck } from '../store/deck';
import { useSession } from '../store/session';
import { alpha, colors } from '../theme';
import type { Card } from '../utils/fiches';

export default function Revision() {
  const insets = useSafeAreaInsets();
  const { accent } = useSession();
  const [{ title, cards: initial }] = useState(getDeck);
  const [queue, setQueue] = useState<Card[]>(initial);
  const [index, setIndex] = useState(0);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState<Card[]>([]);
  const [flipped, setFlipped] = useState(false);
  const flip = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(1)).current;

  const card = queue[index];
  const done = index >= queue.length;

  useEffect(() => {
    Animated.spring(flip, { toValue: flipped ? 1 : 0, useNativeDriver: true, friction: 8, tension: 60 }).start();
  }, [flipped, flip]);

  function answer(ok: boolean) {
    if (Platform.OS === 'ios') {
      (ok ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)).catch(() => {});
    }
    if (ok) setKnown((k) => k + 1);
    else setAgain((a) => [...a, card]);
    Animated.timing(enter, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setFlipped(false);
      flip.setValue(0);
      setIndex((i) => i + 1);
      enter.setValue(0);
      Animated.spring(enter, { toValue: 1, useNativeDriver: true, friction: 7, tension: 70 }).start();
    });
  }

  function restart(cards: Card[]) {
    setQueue(cards);
    setIndex(0);
    setKnown(0);
    setAgain([]);
    setFlipped(false);
    flip.setValue(0);
  }

  const front = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const back = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const progress = queue.length ? index / queue.length : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, paddingHorizontal: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="close" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Txt variant="headline" numberOfLines={1}>{title}</Txt>
          <Txt variant="caption" muted>{done ? 'Terminé' : `Carte ${index + 1} sur ${queue.length}`}</Txt>
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent }]} />
      </View>

      {queue.length === 0 ? (
        <View style={styles.center}>
          <Icon name="cards" color={colors.muted} size={36} />
          <Txt variant="title" style={{ marginTop: 12 }}>Aucune carte</Txt>
          <Txt variant="callout" muted style={{ textAlign: 'center', marginTop: 6 }}>
            Écris des lignes « terme : définition » dans tes fiches pour créer des cartes.
          </Txt>
        </View>
      ) : done ? (
        <FadeIn style={styles.center}>
          <Ring value={known} max={queue.length} size={150} stroke={12} color={known / queue.length >= 0.6 ? colors.good : colors.warn}>
            <Txt variant="display" num style={{ fontSize: 36 }}>{Math.round((known / queue.length) * 100)}%</Txt>
            <Txt variant="caption" muted>maîtrisé</Txt>
          </Ring>
          <Txt variant="title" style={{ marginTop: 20 }}>
            {known === queue.length ? 'Parfait, tout est su !' : known / queue.length >= 0.6 ? 'Bien joué !' : 'Encore un petit effort'}
          </Txt>
          <Txt variant="callout" muted style={{ marginTop: 6 }}>{known} sues · {again.length} à revoir</Txt>
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 28 }}>
            {again.length ? <Button label={`Revoir les ${again.length} cartes`} icon="refresh" onPress={() => restart(again)} /> : null}
            <Button label="Recommencer tout" variant="secondary" onPress={() => restart([...initial].sort(() => Math.random() - 0.5))} />
            <Button label="Fermer" variant="secondary" onPress={() => router.back()} />
          </View>
        </FadeIn>
      ) : (
        <>
          <Animated.View
            style={{
              flex: 1,
              marginTop: 24,
              opacity: enter,
              transform: [
                { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
              ],
            }}
          >
            <Pressable style={{ flex: 1 }} onPress={() => setFlipped((f) => !f)}>
              <Animated.View style={[styles.card, { transform: [{ perspective: 1000 }, { rotateY: front }] }]}>
                <Txt variant="overline" color={accent}>Question</Txt>
                <Txt variant="title" style={{ textAlign: 'center', marginTop: 14, fontSize: 24, lineHeight: 31 }}>{card.q}</Txt>
                <View style={styles.hint}>
                  <Icon name="flip" color={colors.faint} size={15} />
                  <Txt variant="caption" color={colors.faint}>Touche pour voir la réponse</Txt>
                </View>
              </Animated.View>
              <Animated.View
                style={[styles.card, StyleSheet.absoluteFill, { backgroundColor: colors.surface2, borderColor: alpha(accent, 0.5), transform: [{ perspective: 1000 }, { rotateY: back }] }]}
              >
                <Txt variant="overline" color={accent}>Réponse</Txt>
                <Txt variant="body" style={{ textAlign: 'center', marginTop: 14, fontSize: 18, lineHeight: 26 }}>{card.a}</Txt>
              </Animated.View>
            </Pressable>
          </Animated.View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
            <PressScale onPress={() => answer(false)} style={[styles.answer, { backgroundColor: alpha(colors.bad, 0.14) }]}>
              <Icon name="refresh" color={colors.bad} size={18} />
              <Txt variant="headline" color={colors.bad}>À revoir</Txt>
            </PressScale>
            <PressScale onPress={() => answer(true)} style={[styles.answer, { backgroundColor: alpha(colors.good, 0.16) }]}>
              <Icon name="check" color={colors.good} size={18} />
              <Txt variant="headline" color={colors.good}>Je savais</Txt>
            </PressScale>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, marginTop: 14, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  card: {
    flex: 1, borderRadius: 26, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', padding: 24,
    backfaceVisibility: 'hidden',
  },
  hint: { position: 'absolute', bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 6 },
  answer: { flex: 1, height: 58, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
