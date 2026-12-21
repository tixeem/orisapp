import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { T } from '../components/CityView';
import { animateLayout, FadeIn, PressScale } from '../components/motion';
import { UiIcon } from '../components/WeatherIcon';
import { DEFAULT_LAYOUT, Section, SectionId, SECTIONS } from '../store/layout';
import { usePlaces } from '../store/places';

const ROW = 62;
const BLUE = '#4A9BF5';

function tap(kind: 'light' | 'select' = 'select') {
  if (Platform.OS !== 'ios') return;
  if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else Haptics.selectionAsync().catch(() => {});
}

export default function Reglages() {
  const insets = useSafeAreaInsets();
  const { layout, setLayout } = usePlaces();
  const shown = layout.filter((s) => s.on);
  const hidden = layout.filter((s) => !s.on);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  // Bloque le défilement dès qu'un doigt se pose sur une poignée (sinon iOS fait défiler la page).
  const [lock, setLock] = useState(false);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function hide(id: SectionId) {
    if (shown.length <= 1) return;
    tap('light');
    animateLayout(260);
    setLayout([...shown.filter((s) => s.id !== id), { id, on: false }, ...hidden]);
  }

  function show(id: SectionId) {
    tap('light');
    animateLayout(260);
    setLayout([...shown, { id, on: true }, ...hidden.filter((s) => s.id !== id)]);
  }

  function reorder(from: number, to: number) {
    if (from === to) return;
    const next = [...shown];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    setLayout([...next, ...hidden]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <View style={{ width: 60 }} />
        <T size={17} weight="600" style={{ flex: 1, textAlign: 'center' }}>Modifier l&apos;accueil</T>
        <PressScale onPress={close} style={s.done} hitSlop={8}>
          <T size={16} weight="700" color="#000" style={{ textShadowRadius: 0 }}>OK</T>
        </PressScale>
      </View>

      <ScrollView scrollEnabled={!drag && !lock} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }}>
        <FadeIn>
          <Preview shown={shown} />
        </FadeIn>

        <FadeIn delay={60}>
          <View style={s.groupHead}>
            <T size={13} weight="600" color="rgba(255,255,255,0.55)">AFFICHÉS</T>
            <T size={13} color="rgba(255,255,255,0.4)">{shown.length}</T>
          </View>
          <View style={[s.card, { height: shown.length * ROW }]}>
            {shown.map((sec, i) => (
              <DragRow
                key={sec.id}
                sec={sec}
                index={i}
                count={shown.length}
                drag={drag}
                setDrag={setDrag}
                setLock={setLock}
                onDrop={reorder}
                onRemove={() => hide(sec.id)}
                canRemove={shown.length > 1}
              />
            ))}
          </View>
          <View style={s.tipRow}>
            <Handle size={14} color="rgba(255,255,255,0.45)" />
            <T size={13} color="rgba(255,255,255,0.5)" style={{ flex: 1 }}>
              Fais glisser la poignée (ou reste appuyé sur un bloc) pour changer l&apos;ordre.
            </T>
          </View>
        </FadeIn>

        {hidden.length ? (
          <FadeIn delay={100}>
            <View style={s.groupHead}>
              <T size={13} weight="600" color="rgba(255,255,255,0.55)">MASQUÉS</T>
              <T size={13} color="rgba(255,255,255,0.4)">{hidden.length}</T>
            </View>
            <View style={s.card}>
              {hidden.map((sec, i) => {
                const meta = SECTIONS[sec.id];
                return (
                  <PressScale key={sec.id} onPress={() => show(sec.id)} haptic={false} scaleTo={0.98}>
                    <View style={[s.row, i > 0 && s.rowBorder]}>
                      <View style={[s.roundBtn, { backgroundColor: '#30D158' }]}>
                        <UiIcon name="plus" size={14} />
                      </View>
                      <View style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                        <UiIcon name={meta.icon} size={17} color="rgba(255,255,255,0.6)" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={16} weight="500" color="rgba(255,255,255,0.75)" lines={1}>{meta.label}</T>
                        <T size={12} color="rgba(255,255,255,0.4)" lines={1}>Touche pour l&apos;afficher</T>
                      </View>
                    </View>
                  </PressScale>
                );
              })}
            </View>
          </FadeIn>
        ) : null}

        <FadeIn delay={140}>
          <PressScale
            onPress={() => { tap('light'); animateLayout(260); setLayout(DEFAULT_LAYOUT); }}
            style={s.reset}
          >
            <T size={16} weight="600" color={BLUE}>Rétablir l&apos;affichage par défaut</T>
          </PressScale>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

/* ---------- Ligne déplaçable ---------- */

function DragRow({ sec, index, count, drag, setDrag, setLock, onDrop, onRemove, canRemove }: {
  sec: Section; index: number; count: number;
  drag: { from: number; to: number } | null;
  setDrag: (d: { from: number; to: number } | null) => void;
  setLock: (v: boolean) => void;
  onDrop: (from: number, to: number) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const meta = SECTIONS[sec.id];
  const [dy] = useState(() => new Animated.Value(0));
  const [shiftV] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  // Valeurs à jour pour le geste (créé une seule fois).
  const latest = useRef({ index, count, to: index, onDrop, setDrag, setLock, armed: false, active: false });
  useEffect(() => {
    latest.current.index = index;
    latest.current.count = count;
    latest.current.onDrop = onDrop;
    latest.current.setDrag = setDrag;
    latest.current.setLock = setLock;
  }, [index, count, onDrop, setDrag, setLock]);

  const dragging = drag?.from === index;

  // Les autres lignes s'écartent pour laisser la place.
  let shift = 0;
  if (drag && !dragging) {
    if (drag.from < drag.to && index > drag.from && index <= drag.to) shift = -ROW;
    if (drag.from > drag.to && index >= drag.to && index < drag.from) shift = ROW;
  }
  useEffect(() => {
    if (drag) Animated.spring(shiftV, { toValue: shift, useNativeDriver: true, speed: 24, bounciness: 4 }).start();
    else shiftV.setValue(0);
  }, [shift, drag, shiftV]);

  // Même geste pour la poignée (immédiat) et pour un appui long sur la ligne.
  const handlers = {
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => {
      const { index: i } = latest.current;
      latest.current.to = i;
      latest.current.active = true;
      latest.current.setLock(true);
      latest.current.setDrag({ from: i, to: i });
      tap('light');
      Animated.spring(lift, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
    },
    onPanResponderMove: (_: unknown, g: { dy: number }) => {
      const { index: i, count: n } = latest.current;
      const min = -i * ROW;
      const max = (n - 1 - i) * ROW;
      dy.setValue(Math.max(min - 10, Math.min(max + 10, g.dy)));
      const to = Math.max(0, Math.min(n - 1, i + Math.round(g.dy / ROW)));
      if (to !== latest.current.to) {
        latest.current.to = to;
        latest.current.setDrag({ from: i, to });
        tap();
      }
    },
    onPanResponderRelease: () => finish(),
    onPanResponderTerminate: () => finish(),
  };
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponder: () => true,
    ...handlers,
  }));
  // Appui long sur la ligne : la ligne « s'arme », puis le moindre mouvement la déplace.
  const [rowPan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponderCapture: () => latest.current.armed,
    onMoveShouldSetPanResponder: () => latest.current.armed,
    ...handlers,
  }));

  function finish() {
    const { index: i, to, onDrop: drop, setDrag: set, setLock: unlock } = latest.current;
    latest.current.armed = false;
    latest.current.active = false;
    Animated.parallel([
      Animated.spring(dy, { toValue: (to - i) * ROW, useNativeDriver: true, speed: 30, bounciness: 2 }),
      Animated.timing(lift, { toValue: 0, duration: 160, useNativeDriver: true }),
    ]).start(() => {
      dy.setValue(0);
      set(null);
      unlock(false);
      drop(i, to);
    });
  }

  return (
    <Animated.View
      style={{
        position: 'absolute', left: 0, right: 0, top: index * ROW, height: ROW,
        zIndex: dragging ? 10 : 1,
        transform: [
          { translateY: Animated.add(dy, shiftV) },
          { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
        ],
      }}
    >
      <Animated.View
        {...rowPan.panHandlers}
        style={[
          s.row,
          { backgroundColor: '#1C1C1E', borderRadius: 12 },
          dragging && { backgroundColor: '#2C2C2E' },
          { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowRadius: 16, shadowOpacity: dragging ? 0.5 : 0 },
        ]}
      >
        {index > 0 && !dragging ? <View style={s.rowLine} /> : null}
        <PressScale onPress={onRemove} disabled={!canRemove} haptic={false} scaleTo={0.85} hitSlop={6}>
          <View style={[s.roundBtn, { backgroundColor: canRemove ? '#FF453A' : '#48484A' }]}>
            <View style={{ width: 10, height: 2.4, borderRadius: 1.2, backgroundColor: '#fff' }} />
          </View>
        </PressScale>
        <View style={[s.icon, { backgroundColor: 'rgba(74,155,245,0.18)' }]}>
          <UiIcon name={meta.icon} size={17} color={BLUE} />
        </View>
        <Pressable
          style={{ flex: 1, alignSelf: 'stretch', justifyContent: 'center' }}
          delayLongPress={260}
          onLongPress={() => {
            latest.current.armed = true;
            latest.current.setLock(true);
            tap('light');
            Animated.spring(lift, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
          }}
          onPressOut={() => {
            // Relâché sans bouger : on désarme.
            setTimeout(() => {
              if (latest.current.active) return;
              latest.current.armed = false;
              latest.current.setLock(false);
              Animated.timing(lift, { toValue: 0, duration: 160, useNativeDriver: true }).start();
            }, 0);
          }}
        >
          <T size={16} weight="500" lines={1}>{meta.label}</T>
          <T size={12} color="rgba(255,255,255,0.5)" lines={1}>{meta.tile ? 'Petite tuile' : 'Grand bloc'}</T>
        </Pressable>
        <View
          {...pan.panHandlers}
          onTouchStart={() => latest.current.setLock(true)}
          onTouchEnd={() => { if (!latest.current.active) latest.current.setLock(false); }}
          style={s.handle}
          accessibilityLabel="Déplacer"
        >
          <Handle size={20} color={dragging ? '#FFFFFF' : 'rgba(255,255,255,0.45)'} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function Handle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 8h16M4 12h16M4 16h16" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

/* ---------- Aperçu en miniature ---------- */

function Preview({ shown }: { shown: Section[] }) {
  // Les tuiles qui se suivent forment une grille de 2 colonnes, comme sur l'écran météo.
  const rows: { key: string; ids: SectionId[]; tile: boolean }[] = [];
  for (const sec of shown) {
    const tile = !!SECTIONS[sec.id].tile;
    const last = rows[rows.length - 1];
    if (tile && last?.tile && last.ids.length < 2) last.ids.push(sec.id);
    else rows.push({ key: sec.id, ids: [sec.id], tile });
  }
  return (
    <View style={s.preview}>
      <LinearGradient colors={['#1E6FD0', '#4F9BE3', '#86C3F0']} style={StyleSheet.absoluteFill} />
      <View style={{ alignItems: 'center', marginBottom: 10 }}>
        <T size={11} weight="600">Ma ville</T>
        <T size={30} weight="200" style={{ lineHeight: 34 }}>18°</T>
        <T size={10} color="rgba(255,255,255,0.85)">Ensoleillé</T>
      </View>
      <View style={{ gap: 5 }}>
        {rows.map((r) => (
          <View key={r.key} style={{ flexDirection: 'row', gap: 5 }}>
            {r.ids.map((id) => {
              const meta = SECTIONS[id];
              return (
                <View key={id} style={[s.mini, { height: meta.tile ? 34 : id === 'jours' ? 46 : 30 }]}>
                  <UiIcon name={meta.icon} size={10} color="rgba(255,255,255,0.85)" />
                  <T size={9} weight="600" lines={1} style={{ flexShrink: 1 }}>{meta.label}</T>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <LinearGradient colors={['rgba(134,195,240,0)', '#86C3F0']} style={s.previewFade} pointerEvents="none" />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  done: { width: 60, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  preview: {
    alignSelf: 'center', width: 190, height: 250, borderRadius: 26, overflow: 'hidden', padding: 12, paddingTop: 16,
    borderWidth: 3, borderColor: '#2C2C2E',
  },
  previewFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 },
  mini: {
    flex: 1, borderRadius: 7, backgroundColor: 'rgba(10,30,60,0.22)', borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6,
  },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginBottom: 8, marginHorizontal: 6 },
  card: { backgroundColor: '#1C1C1E', borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: ROW },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  rowLine: { position: 'absolute', top: 0, left: 98, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.12)' },
  roundBtn: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 64, height: ROW, alignItems: 'center', justifyContent: 'center', marginRight: -14 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginHorizontal: 8 },
  reset: { marginTop: 28, height: 50, borderRadius: 14, backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' },
});
