import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ring } from '../components/charts';
import { Icon } from '../components/Icon';
import { FadeIn, PressScale, useAnimatedNumber } from '../components/motion';
import { Button, IconButton, Txt } from '../components/ui';
import { getDeck, type Card } from '../store/deck';
import { useSession } from '../store/session';
import { alpha, colors } from '../theme';

/** Distance de glissement à partir de laquelle la carte part. */
const THRESHOLD = 110;

export default function Revision() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { accent } = useSession();
  const [{ title, cards: initial }] = useState(getDeck);
  const [queue, setQueue] = useState<Card[]>(initial);
  const [index, setIndex] = useState(0);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState<Card[]>([]);
  const [flipped, setFlipped] = useState(false);

  const flip = useRef(new Animated.Value(0)).current;
  const pan = useRef(new Animated.ValueXY()).current;
  const progress = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);

  const card = queue[index];
  const next = queue[index + 1];
  const done = index >= queue.length;

  useEffect(() => {
    Animated.spring(flip, { toValue: flipped ? 1 : 0, useNativeDriver: true, friction: 8, tension: 60 }).start();
  }, [flipped, flip]);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: queue.length ? index / queue.length : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [index, queue.length, progress]);

  // Les gestes lisent toujours l'état le plus récent.
  const latest = useRef({ answer: (_ok: boolean) => {}, toggle: () => {} });

  function answer(ok: boolean) {
    if (busy.current || !card) return;
    busy.current = true;
    if (Platform.OS === 'ios') {
      (ok ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)).catch(() => {});
    }
    Animated.timing(pan, {
      toValue: { x: (ok ? 1 : -1) * width * 1.3, y: 40 },
      duration: 240,
      easing: Easing.in(Easing.quad),
      useNativeDriver: false,
    }).start(() => {
      if (ok) setKnown((k) => k + 1);
      else setAgain((a) => [...a, card]);
      setFlipped(false);
      flip.setValue(0);
      pan.setValue({ x: 0, y: 0 });
      setIndex((i) => i + 1);
      busy.current = false;
    });
  }

  useEffect(() => {
    latest.current = { answer, toggle: () => setFlipped((f) => !f) };
  });

  const responder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
          pan.setValue({ x: 0, y: 0 });
          latest.current.toggle();
        } else if (g.dx > THRESHOLD || g.vx > 0.8) {
          latest.current.answer(true);
        } else if (g.dx < -THRESHOLD || g.vx < -0.8) {
          latest.current.answer(false);
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 6, tension: 80 }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
    }),
    [pan],
  );

  function restart(cards: Card[]) {
    setQueue(cards);
    setIndex(0);
    setKnown(0);
    setAgain([]);
    setFlipped(false);
    flip.setValue(0);
    pan.setValue({ x: 0, y: 0 });
  }

  const front = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const back = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const rotate = pan.x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-12deg', '0deg', '12deg'] });
  const yes = pan.x.interpolate({ inputRange: [0, THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pan.x.interpolate({ inputRange: [-THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const behind = pan.x.interpolate({ inputRange: [-THRESHOLD, 0, THRESHOLD], outputRange: [1, 0.94, 1], extrapolate: 'clamp' });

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
        <Animated.View
          style={[styles.fill, { backgroundColor: accent, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
        />
      </View>

      {queue.length === 0 ? (
        <View style={styles.center}>
          <Icon name="cards" color={colors.muted} size={36} />
          <Txt variant="title" style={{ marginTop: 12 }}>Aucune carte</Txt>
          <Txt variant="callout" muted style={{ textAlign: 'center', marginTop: 6 }}>Cette fiche ne contient pas de carte de révision.</Txt>
        </View>
      ) : done ? (
        <Score known={known} total={queue.length} again={again} onAgain={() => restart(again)} onRestart={() => restart([...initial].sort(() => Math.random() - 0.5))} />
      ) : (
        <>
          <View style={{ flex: 1, marginTop: 24 }}>
            {next ? (
              <Animated.View style={[styles.card, StyleSheet.absoluteFill, { opacity: behind.interpolate({ inputRange: [0.94, 1], outputRange: [0.4, 1] }), transform: [{ scale: behind }] }]}>
                <Txt variant="caption" muted>Question</Txt>
                <Txt variant="title" style={styles.question}>{next.q}</Txt>
              </Animated.View>
            ) : null}

            <Animated.View
              {...responder.panHandlers}
              style={{ flex: 1, transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }] }}
            >
              <Animated.View style={[styles.card, { transform: [{ perspective: 1000 }, { rotateY: front }] }]}>
                <Txt variant="caption" muted>Question</Txt>
                <Txt variant="title" style={styles.question}>{card.q}</Txt>
                <View style={styles.hint}>
                  <Icon name="flip" color={colors.faint} size={15} />
                  <Txt variant="caption" color={colors.faint}>Touche pour retourner, glisse pour répondre</Txt>
                </View>
              </Animated.View>
              <Animated.View
                style={[styles.card, StyleSheet.absoluteFill, { backgroundColor: colors.surface2, transform: [{ perspective: 1000 }, { rotateY: back }] }]}
              >
                <Txt variant="caption" muted>Réponse</Txt>
                <Txt variant="body" style={{ textAlign: 'center', marginTop: 14, fontSize: 19, lineHeight: 27 }}>{card.a}</Txt>
              </Animated.View>

              <Animated.View pointerEvents="none" style={[styles.stamp, { left: 18, borderColor: colors.good, opacity: yes }]}>
                <Txt variant="headline" color={colors.good}>Je savais</Txt>
              </Animated.View>
              <Animated.View pointerEvents="none" style={[styles.stamp, { right: 18, borderColor: colors.bad, opacity: no }]}>
                <Txt variant="headline" color={colors.bad}>À revoir</Txt>
              </Animated.View>
            </Animated.View>
          </View>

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

function Score({ known, total, again, onAgain, onRestart }: {
  known: number; total: number; again: Card[]; onAgain: () => void; onRestart: () => void;
}) {
  const pct = Math.round((known / total) * 100);
  const shown = useAnimatedNumber(pct, 1100);
  useEffect(() => {
    if (Platform.OS === 'ios' && pct >= 60) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [pct]);
  return (
    <FadeIn style={styles.center}>
      <Ring value={known} max={total} size={150} stroke={12} color={pct >= 60 ? colors.good : colors.warn}>
        <Txt variant="display" num style={{ fontSize: 36 }}>{Math.round(shown ?? pct)}%</Txt>
        <Txt variant="caption" muted>maîtrisé</Txt>
      </Ring>
      <Txt variant="title" style={{ marginTop: 20 }}>
        {known === total ? 'Tout est su' : pct >= 60 ? 'Bien joué' : 'Encore un effort'}
      </Txt>
      <Txt variant="callout" muted style={{ marginTop: 6 }}>{known} sue{known > 1 ? 's' : ''}, {again.length} à revoir</Txt>
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 28 }}>
        {again.length ? <Button label={`Revoir les ${again.length} carte${again.length > 1 ? 's' : ''}`} icon="refresh" onPress={onAgain} /> : null}
        <Button label="Tout recommencer" variant="secondary" onPress={onRestart} />
        <Button label="Fermer" variant="secondary" onPress={() => router.back()} />
      </View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, borderRadius: 2, backgroundColor: colors.surface2, marginTop: 14, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  card: {
    flex: 1, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: 24,
    backfaceVisibility: 'hidden',
  },
  question: { textAlign: 'center', marginTop: 14, fontSize: 25, lineHeight: 32 },
  hint: { position: 'absolute', bottom: 20, flexDirection: 'row', alignItems: 'center', gap: 6 },
  stamp: { position: 'absolute', top: 18, borderWidth: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  answer: { flex: 1, height: 56, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
