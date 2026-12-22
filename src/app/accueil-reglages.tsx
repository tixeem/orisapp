import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../components/Icon';
import { animateLayout, FadeIn, PressScale } from '../components/motion';
import { Txt } from '../components/ui';
import { DEFAULT_HOME, HOME_SECTIONS, HomeSection, HomeSectionId, normalizeHome } from '../store/home';
import { DEFAULT_PROFILE, useSession } from '../store/session';
import { alpha, colors, textOn } from '../theme';

type Section = HomeSection;
type SectionId = HomeSectionId;
const SECTIONS = HOME_SECTIONS;

/** Texte court (même API que dans Azur, mais avec les styles d'Oris). */
function T({ children, size = 15, weight, color, style, lines }: {
  children: React.ReactNode; size?: number; weight?: '400' | '500' | '600' | '700'; color?: string;
  style?: object; lines?: number;
}) {
  return <Txt size={size} weight={weight ?? '400'} color={color ?? colors.text} numberOfLines={lines} style={style}>{children}</Txt>;
}

const ROW = 62;

function tap(kind: 'light' | 'select' = 'select') {
  if (Platform.OS !== 'ios') return;
  if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else Haptics.selectionAsync().catch(() => {});
}

export default function AccueilReglages() {
  const insets = useSafeAreaInsets();
  const { profile, student, saveProfile, accent } = useSession();
  const layout = normalizeHome(profile?.home);
  function setLayout(next: HomeSection[]) {
    if (!student) return;
    saveProfile({ ...(profile ?? DEFAULT_PROFILE(student)), home: next });
  }
  const shown = layout.filter((s) => s.on);
  const hidden = layout.filter((s) => !s.on);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  // Bloque le défilement dès qu'un doigt se pose sur une poignée (sinon iOS fait défiler la page).
  const [lock, setLock] = useState(false);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/accueil');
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
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <View style={{ width: 60 }} />
        <T size={17} weight="600" style={{ flex: 1, textAlign: 'center' }}>Modifier l&apos;accueil</T>
        <PressScale onPress={close} style={[s.done, { backgroundColor: accent }]} hitSlop={8}>
          <T size={16} weight="700" color={textOn(accent)}>OK</T>
        </PressScale>
      </View>

      <ScrollView scrollEnabled={!drag && !lock} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30 }}>
        <FadeIn>
          <Preview shown={shown} accent={accent} name={profile?.pseudo || student?.prenom || ''} />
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
                accent={accent}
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
                      <View style={[s.roundBtn, { backgroundColor: colors.good }]}>
                        <Icon name="plus" size={13} color="#fff" />
                      </View>
                      <View style={[s.icon, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                        <Icon name={meta.icon} size={16} color="rgba(255,255,255,0.6)" />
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
            onPress={() => { tap('light'); animateLayout(260); setLayout(DEFAULT_HOME); }}
            style={s.reset}
          >
            <T size={16} weight="600" color={accent}>Rétablir l&apos;affichage par défaut</T>
          </PressScale>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

/* ---------- Ligne déplaçable ---------- */

function DragRow({ sec, index, count, drag, setDrag, setLock, onDrop, onRemove, canRemove, accent }: {
  sec: Section; index: number; count: number;
  drag: { from: number; to: number } | null;
  setDrag: (d: { from: number; to: number } | null) => void;
  setLock: (v: boolean) => void;
  onDrop: (from: number, to: number) => void;
  onRemove: () => void;
  canRemove: boolean;
  accent: string;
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
          { backgroundColor: colors.surface, borderRadius: 12 },
          dragging && { backgroundColor: colors.surface2 },
          { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowRadius: 16, shadowOpacity: dragging ? 0.5 : 0 },
        ]}
      >
        {index > 0 && !dragging ? <View style={s.rowLine} /> : null}
        <PressScale onPress={onRemove} disabled={!canRemove} haptic={false} scaleTo={0.85} hitSlop={6}>
          <View style={[s.roundBtn, { backgroundColor: canRemove ? colors.bad : colors.surface3 }]}>
            <View style={{ width: 10, height: 2.4, borderRadius: 1.2, backgroundColor: '#fff' }} />
          </View>
        </PressScale>
        <View style={[s.icon, { backgroundColor: alpha(accent, 0.18) }]}>
          <Icon name={meta.icon} size={16} color={accent} />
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
          <T size={12} color="rgba(255,255,255,0.5)" lines={1}>{meta.hint}</T>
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

const MINI_H: Record<SectionId, number> = { moyenne: 46, travail: 30, raccourcis: 30, fiches: 26, cours: 40, notes: 40 };

function Preview({ shown, accent, name }: { shown: Section[]; accent: string; name: string }) {
  return (
    <View style={s.preview}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <View style={{ flex: 1 }}>
          <T size={7} color={colors.muted}>Aujourd&apos;hui</T>
          <T size={12} weight="700" lines={1}>Bonjour{name ? `, ${name}` : ''}</T>
        </View>
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: accent }} />
      </View>
      <View style={{ gap: 5 }}>
        {shown.map((sec) => {
          const meta = SECTIONS[sec.id];
          return (
            <View key={sec.id} style={[s.mini, { height: MINI_H[sec.id] }]}>
              <Icon name={meta.icon} size={9} color={accent} />
              <T size={8} weight="600" lines={1} style={{ flexShrink: 1 }}>{meta.label}</T>
            </View>
          );
        })}
      </View>
      <LinearGradient colors={[alpha(colors.bg, 0), colors.bg]} style={s.previewFade} pointerEvents="none" />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  done: { width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  preview: {
    alignSelf: 'center', width: 190, height: 250, borderRadius: 26, overflow: 'hidden', padding: 12, paddingTop: 16,
    borderWidth: 3, borderColor: colors.surface2, backgroundColor: colors.bg,
  },
  previewFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 },
  mini: {
    borderRadius: 7, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'flex-start', gap: 4,
    paddingHorizontal: 6, paddingTop: 6,
  },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginBottom: 8, marginHorizontal: 6 },
  card: { backgroundColor: colors.surface, borderRadius: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: ROW },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  rowLine: { position: 'absolute', top: 0, left: 98, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.12)' },
  roundBtn: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 64, height: ROW, alignItems: 'center', justifyContent: 'center', marginRight: -14 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginHorizontal: 8 },
  reset: { marginTop: 28, height: 50, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
