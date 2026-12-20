import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, Easing, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { animateLayout, FadeIn, Pop, PressScale } from '../components/motion';
import { Divider, IconButton, Txt } from '../components/ui';
import { ValueSlider } from '../components/ValueSlider';
import { useSession } from '../store/session';
import {
  endSession, formatClock, formatMinutes, getLog, getSession, pauseSession, resumeSession, startSession, stats,
  timeLeft, WorkLog, WorkSession,
} from '../store/travail';
import { alpha, colors, radius, textOn } from '../theme';
import { DAYS_SHORT, hm, ymd } from '../utils/date';

const PRESETS = [15, 25, 45, 60, 90];
const MAX = 120;

export default function Travail() {
  const insets = useSafeAreaInsets();
  const { api, student, accent } = useSession();
  const [session, setSession] = useState<WorkSession | null | undefined>(undefined);
  const [log, setLog] = useState<WorkLog[]>([]);
  const [done, setDone] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(25);
  const [task, setTask] = useState('');
  const [homework, setHomework] = useState<{ subject: string; text: string }[]>([]);
  const [clock, setClock] = useState(() => Date.now());

  const id = student?.id;

  useEffect(() => {
    if (!id) return;
    getSession(id).then(setSession);
    getLog(id).then(setLog);
  }, [id]);

  // Devoirs à venir : un appui en fait l'objectif de la session.
  useEffect(() => {
    api.homework()
      .then((h) => {
        const today = ymd(new Date());
        setHomework(h.filter((x) => !x.done && x.dueDate >= today).slice(0, 4).map((x) => ({ subject: x.subject, text: x.content })));
      })
      .catch(() => {});
  }, [api]);

  // Heure de fin affichée sous le cadran.
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const st = useMemo(() => stats(log), [log]);

  async function start() {
    if (!id) return;
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    animateLayout(280);
    setDone(null);
    setSession(await startSession(id, minutes, '', task.trim()));
  }

  const finish = useCallback(async (s: WorkSession, completed: boolean) => {
    if (!id) return;
    const worked = await endSession(id, s);
    if (completed && Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    animateLayout(280);
    setSession(null);
    setDone(worked);
    setLog(await getLog(id));
  }, [id]);

  function stop() {
    if (!session) return;
    const go = () => finish(session, false);
    if (Platform.OS === 'web') return void go();
    Alert.alert('Arrêter la session ?', 'Le temps déjà travaillé sera compté.', [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Arrêter', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Espace travail</Txt>
        <View style={{ width: 36 }} />
      </View>

      {session === undefined ? null : session ? (
        <Running session={session} accent={accent} onChange={setSession} onFinish={finish} onStop={stop} id={id!} />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: insets.bottom + 110 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            {done != null ? <DoneBanner minutes={done} today={st.todayMin} /> : null}

            {/* Cadran de durée */}
            <FadeIn>
              <View style={{ alignItems: 'center', marginTop: 4 }}>
                <Dial minutes={minutes} accent={accent} />
                <View style={s.dialCenter} pointerEvents="none">
                  <Txt num style={s.dialValue}>{minutes}</Txt>
                  <Txt variant="callout" muted weight="600" style={{ marginTop: -2 }}>minutes</Txt>
                  <View style={s.endPill}>
                    <Icon name="clock" size={12} color={colors.muted} strokeWidth={2.4} />
                    <Txt variant="caption" muted num>Fin vers {hm(new Date(clock + minutes * 60_000))}</Txt>
                  </View>
                </View>
              </View>
            </FadeIn>

            <FadeIn delay={60}>
              <View style={{ marginTop: 18 }}>
                <ValueSlider value={minutes} min={5} max={MAX} step={5} color={accent} onChange={setMinutes} />
              </View>
              <View style={s.presets}>
                {PRESETS.map((m) => {
                  const on = m === minutes;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
                        setMinutes(m);
                      }}
                      style={({ pressed }) => [s.preset, on && { backgroundColor: colors.surface3 }, pressed && { opacity: 0.6 }]}
                    >
                      <Txt variant="caption" weight="600" num color={on ? colors.text : colors.muted}>{m} min</Txt>
                    </Pressable>
                  );
                })}
              </View>
            </FadeIn>

            {/* Objectif de la session */}
            <FadeIn delay={110}>
              <Txt variant="overline" muted style={s.groupLabel}>Objectif de la session</Txt>
              <View style={s.group}>
                <View style={s.inputRow}>
                  <Icon name="edit" size={17} color={colors.muted} />
                  <Input
                    value={task}
                    onChangeText={setTask}
                    placeholder="Ce que tu veux faire (facultatif)"
                    placeholderTextColor={colors.faint}
                    style={s.input}
                    maxLength={120}
                    returnKeyType="done"
                  />
                  {task ? (
                    <Pressable onPress={() => setTask('')} hitSlop={8}>
                      <Icon name="close" size={15} color={colors.faint} />
                    </Pressable>
                  ) : null}
                </View>
                {homework.map((h, i) => {
                  const value = `${h.subject} : ${h.text}`.slice(0, 120);
                  const on = task === value;
                  return (
                    <View key={i}>
                      <Divider inset={50} />
                      <Pressable
                        onPress={() => {
                          if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
                          setTask(on ? '' : value);
                        }}
                        style={({ pressed }) => [s.hwRow, pressed && { backgroundColor: colors.surface2 }]}
                      >
                        <View style={[s.hwIcon, { backgroundColor: on ? accent : colors.surface2 }]}>
                          <Icon name={on ? 'check' : 'book'} size={13} color={on ? textOn(accent) : colors.muted} strokeWidth={2.4} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Txt variant="caption" weight="600" color={on ? accent : colors.text}>{h.subject}</Txt>
                          <Txt variant="caption" muted numberOfLines={1}>{h.text}</Txt>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              {homework.length ? (
                <Txt variant="caption" muted style={s.groupFoot}>Touche un devoir pour en faire ton objectif.</Txt>
              ) : null}
            </FadeIn>

            {/* Semaine */}
            <FadeIn delay={160}>
              <Txt variant="overline" muted style={s.groupLabel}>Cette semaine</Txt>
              <Week st={st} accent={accent} />
            </FadeIn>
          </ScrollView>

          {/* Bouton fixe en bas */}
          <LinearGradient
            colors={['rgba(0,0,0,0)', colors.bg, colors.bg]}
            locations={[0, 0.35, 1]}
            style={[s.bottom, { paddingBottom: insets.bottom + 12 }]}
            pointerEvents="box-none"
          >
            <PressScale onPress={start} style={[s.startBtn, { backgroundColor: accent }]}>
              <Icon name="play" size={17} color={textOn(accent)} />
              <Txt variant="headline" color={textOn(accent)}>Commencer</Txt>
            </PressScale>
          </LinearGradient>
        </>
      )}
      <KeyboardBar />
    </View>
  );
}

/** Graduations façon montre (60 traits). */
function Ticks({ size, frac = 0, accent }: { size: number; frac?: number; accent?: string }) {
  const cx = size / 2;
  return (
    <>
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * 2 * Math.PI - Math.PI / 2;
        const major = i % 5 === 0;
        const r1 = size / 2 - 2;
        const r2 = r1 - (major ? 8 : 4);
        const lit = accent != null && i / 60 < frac;
        return (
          <Line
            key={i}
            x1={cx + r1 * Math.cos(a)} y1={cx + r1 * Math.sin(a)}
            x2={cx + r2 * Math.cos(a)} y2={cx + r2 * Math.sin(a)}
            stroke={lit ? alpha(accent!, major ? 0.9 : 0.5) : major ? colors.surface3 : colors.surface2}
            strokeWidth={major ? 2 : 1.4}
            strokeLinecap="round"
          />
        );
      })}
    </>
  );
}

/** Cadran de réglage : arc proportionnel à la durée choisie (sur 2 h). */
function Dial({ minutes, accent }: { minutes: number; accent: string }) {
  const size = 236;
  const stroke = 10;
  const r = (size - stroke) / 2 - 16;
  const c = 2 * Math.PI * r;
  const frac = minutes / MAX;
  const cx = size / 2;
  return (
    <Svg width={size} height={size}>
      <Ticks size={size} frac={frac} accent={accent} />
      <Circle cx={cx} cy={cx} r={r} stroke={colors.surface} strokeWidth={stroke} fill="none" />
      <Circle
        cx={cx} cy={cx} r={r} stroke={accent} strokeWidth={stroke} fill="none"
        strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - frac)} strokeLinecap="round"
        rotation={-90} originX={cx} originY={cx}
      />
    </Svg>
  );
}

/** Histogramme des 7 derniers jours + totaux. */
function Week({ st, accent }: { st: ReturnType<typeof stats>; accent: string }) {
  const max = Math.max(30, ...st.days.map((d) => d.minutes));
  return (
    <View style={[s.group, { padding: 16 }]}>
      <View style={{ flexDirection: 'row' }}>
        <Metric label="Aujourd'hui" value={formatMinutes(st.todayMin)} />
        <Metric label="7 jours" value={formatMinutes(st.weekMin)} />
        <Metric
          label="Série"
          value={`${st.streak} j`}
          icon={st.streak > 0 ? <Icon name="flame" size={15} color={colors.warn} strokeWidth={2.2} /> : null}
        />
      </View>
      <View style={s.bars}>
        {st.days.map((d, i) => {
          const today = i === st.days.length - 1;
          const h = d.minutes ? Math.max(6, (d.minutes / max) * 64) : 4;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <View style={{ height: 64, justifyContent: 'flex-end' }}>
                <View style={{
                  width: 18, height: h, borderRadius: 5,
                  backgroundColor: d.minutes ? (today ? accent : alpha(accent, 0.45)) : colors.surface2,
                }} />
              </View>
              <Txt variant="caption" color={today ? colors.text : colors.faint} weight={today ? '700' : '500'}>
                {DAYS_SHORT[d.date.getDay()].slice(0, 1)}
              </Txt>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt variant="caption" muted>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
        {icon}
        <Txt variant="headline" num>{value}</Txt>
      </View>
    </View>
  );
}

function DoneBanner({ minutes, today }: { minutes: number; today: number }) {
  const counted = minutes >= 1;
  return (
    <Pop>
      <View style={[s.done, { backgroundColor: counted ? alpha(colors.good, 0.12) : colors.surface }]}>
        <View style={[s.doneIcon, { backgroundColor: counted ? colors.good : colors.surface3 }]}>
          <Icon name="check" size={18} color={counted ? '#000' : colors.text} strokeWidth={3} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="headline">{counted ? `+${formatMinutes(minutes)} de travail` : 'Session arrêtée'}</Txt>
          <Txt variant="caption" muted>
            {counted ? `${formatMinutes(today)} aujourd'hui. Prends 5 minutes de pause.` : 'Moins d\u2019une minute : elle n\u2019est pas comptée.'}
          </Txt>
        </View>
      </View>
    </Pop>
  );
}

/** Session en cours : cadran qui se vide, boutons ronds façon minuteur iOS. */
function Running({ session, accent, onChange, onFinish, onStop, id }: {
  session: WorkSession; accent: string; id: number;
  onChange: (s: WorkSession) => void;
  onFinish: (s: WorkSession, completed: boolean) => void;
  onStop: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);
  const paused = session.pausedLeft != null;
  const [breathe] = useState(() => new Animated.Value(0));

  // L'écran reste allumé pendant la session.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    activateKeepAwakeAsync('oris-travail').catch(() => {});
    return () => { try { deactivateKeepAwake('oris-travail'); } catch {} };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setNow(Date.now()); });
    return () => { clearInterval(t); sub.remove(); };
  }, []);

  // Halo qui « respire » doucement tant que la session tourne.
  useEffect(() => {
    if (paused) {
      breathe.stopAnimation();
      breathe.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [paused, breathe]);

  const left = timeLeft(session, now);
  useEffect(() => {
    if (left <= 0 && !paused && !ended.current) {
      ended.current = true;
      onFinish(session, true);
    }
  }, [left, paused, session, onFinish]);

  const size = 290;
  const stroke = 8;
  const r = (size - stroke) / 2 - 18;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, left / session.durationMs));
  const cx = size / 2;
  const endAt = paused ? null : new Date(now + left);
  const color = paused ? colors.muted : accent;

  async function toggle() {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onChange(paused ? await resumeSession(id, session) : await pauseSession(id, session));
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: insets.bottom + 28 }}>
      <View style={{ alignItems: 'center', marginTop: 6 }}>
        <View style={[s.status, { backgroundColor: alpha(color, 0.14) }]}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
          <Txt variant="caption" weight="600" color={color}>{paused ? 'En pause' : 'Concentration'}</Txt>
        </View>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute', width: size - 44, height: size - 44, borderRadius: size,
              backgroundColor: alpha(accent, 0.1),
              opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
              transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.02] }) }],
            }}
          />
          <Svg width={size} height={size} style={{ position: 'absolute' }}>
            <Ticks size={size} />
            <Circle cx={cx} cy={cx} r={r} stroke={colors.surface} strokeWidth={stroke} fill="none" />
            <Circle
              cx={cx} cy={cx} r={r} stroke={color} strokeWidth={stroke} fill="none"
              strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - frac)} strokeLinecap="round"
              rotation={-90} originX={cx} originY={cx}
            />
          </Svg>
          <Txt num style={s.timer}>{formatClock(left)}</Txt>
          <View style={[s.endPill, { marginTop: 8 }]}>
            <Icon name="clock" size={12} color={colors.muted} strokeWidth={2.4} />
            <Txt variant="caption" muted num>
              {endAt ? `Fin à ${hm(endAt)}` : `Sur ${formatMinutes(Math.round(session.durationMs / 60_000))}`}
            </Txt>
          </View>
        </View>

        {session.task ? (
          <View style={s.taskCard}>
            <Txt variant="caption" muted weight="600">Objectif</Txt>
            <Txt variant="callout" numberOfLines={2} style={{ marginTop: 2 }}>{session.task}</Txt>
          </View>
        ) : null}
      </View>

      <View style={s.controls}>
        <RoundButton label="Arrêter" onPress={onStop} bg={colors.surface2} fg={colors.text}>
          <Icon name="stop" size={20} color={colors.text} />
        </RoundButton>
        <RoundButton label={paused ? 'Reprendre' : 'Pause'} onPress={toggle} bg={alpha(accent, 0.2)} fg={accent}>
          <Icon name={paused ? 'play' : 'pause'} size={22} color={accent} />
        </RoundButton>
      </View>
    </View>
  );
}

function RoundButton({ label, onPress, bg, fg, children }: {
  label: string; onPress: () => void; bg: string; fg: string; children: React.ReactNode;
}) {
  return (
    <PressScale onPress={onPress} scaleTo={0.94} style={{ alignItems: 'center', gap: 8 }}>
      <View style={[s.round, { borderColor: bg }]}>
        <View style={[s.roundInner, { backgroundColor: bg }]}>{children}</View>
      </View>
      <Txt variant="caption" weight="600" color={fg}>{label}</Txt>
    </PressScale>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  dialCenter: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  dialValue: { fontSize: 64, lineHeight: 70, fontWeight: '300', letterSpacing: -2, color: colors.text },
  endPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.surface,
  },
  presets: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 3, marginTop: 16 },
  preset: { flex: 1, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  groupLabel: { marginTop: 28, marginBottom: 8, marginLeft: 4 },
  groupFoot: { marginTop: 8, marginLeft: 4 },
  group: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  input: { flex: 1, height: 50, color: colors.text, fontSize: 16 },
  hwRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  hwIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', marginTop: 18 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 28 },
  startBtn: { height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.lg, marginBottom: 8 },
  doneIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  timer: { fontSize: 68, lineHeight: 76, fontWeight: '200', letterSpacing: -1, color: colors.text },
  taskCard: { marginTop: 28, alignSelf: 'stretch', backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12 },
  controls: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  round: { width: 82, height: 82, borderRadius: 41, borderWidth: 2, padding: 3 },
  roundInner: { flex: 1, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
});
