import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { animateLayout, FadeIn, Pop, PressScale } from '../components/motion';
import { Button, Card, IconButton, SectionTitle, Txt } from '../components/ui';
import { ValueSlider } from '../components/ValueSlider';
import { getGrades } from '../store/cache';
import { useSession } from '../store/session';
import {
  endSession, formatClock, formatMinutes, getLog, getSession, pauseSession, resumeSession, startSession, stats,
  timeLeft, WorkLog, WorkSession,
} from '../store/travail';
import { alpha, colors, radius, textOn } from '../theme';
import { currentPeriod } from '../utils/averages';
import { ymd } from '../utils/date';

const PRESETS = [15, 25, 45, 60];

export default function Travail() {
  const insets = useSafeAreaInsets();
  const { api, student, accent } = useSession();
  const [session, setSession] = useState<WorkSession | null | undefined>(undefined);
  const [log, setLog] = useState<WorkLog[]>([]);
  const [done, setDone] = useState<number | null>(null);

  // Réglages
  const [minutes, setMinutes] = useState(25);
  const [subject, setSubject] = useState('');
  const [task, setTask] = useState('');
  const [subjects, setSubjects] = useState<string[]>([]);
  const [homework, setHomework] = useState<{ subject: string; text: string }[]>([]);

  const id = student?.id;

  useEffect(() => {
    if (!id) return;
    getSession(id).then(setSession);
    getLog(id).then(setLog);
  }, [id]);

  // Matières (notes) et devoirs à venir, pour remplir vite la session.
  useEffect(() => {
    getGrades(api)
      .then((g) => {
        const p = currentPeriod(g);
        setSubjects((g.subjects[p ?? ''] ?? []).map((s) => s.name).filter(Boolean));
      })
      .catch(() => {});
    api.homework()
      .then((h) => {
        const today = ymd(new Date());
        setHomework(h.filter((x) => !x.done && x.dueDate >= today).slice(0, 6).map((x) => ({ subject: x.subject, text: x.content })));
      })
      .catch(() => {});
  }, [api]);

  const st = useMemo(() => stats(log), [log]);

  async function start() {
    if (!id) return;
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    animateLayout(260);
    setDone(null);
    setSession(await startSession(id, minutes, subject, task.trim()));
  }

  const finish = useCallback(async (s: WorkSession, completed: boolean) => {
    if (!id) return;
    const worked = await endSession(id, s);
    if (completed && Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    animateLayout(260);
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
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
        >
          {done != null ? (
            <Pop>
              <Card style={[s.done, { backgroundColor: alpha(colors.good, 0.12) }]}>
                <Icon name="check" size={22} color={colors.good} strokeWidth={2.6} />
                <View style={{ flex: 1 }}>
                  <Txt variant="headline">Bravo, session terminée</Txt>
                  <Txt variant="callout" muted>
                    {done >= 1 ? `${formatMinutes(done)} de travail. Fais une petite pause.` : 'Session trop courte pour être comptée.'}
                  </Txt>
                </View>
              </Card>
            </Pop>
          ) : null}

          {/* Statistiques */}
          <FadeIn>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat label="Aujourd'hui" value={formatMinutes(st.todayMin)} hint={`${st.sessions} session${st.sessions > 1 ? 's' : ''}`} />
              <Stat label="7 derniers jours" value={formatMinutes(st.weekMin)} hint="de travail" />
            </View>
          </FadeIn>

          {/* Durée */}
          <SectionTitle>Durée</SectionTitle>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, marginBottom: 2 }}>
              <Txt variant="display" num>{minutes}</Txt>
              <Txt variant="headline" muted>min</Txt>
            </View>
            <ValueSlider value={minutes} min={5} max={120} step={5} color={accent} onChange={setMinutes} ticks={[30, 60, 90]} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {PRESETS.map((m) => {
                const on = m === minutes;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMinutes(m)}
                    style={({ pressed }) => [s.preset, on && { backgroundColor: accent }, pressed && { opacity: 0.6 }]}
                  >
                    <Txt variant="callout" weight="600" num color={on ? textOn(accent) : colors.text}>{m} min</Txt>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Matière */}
          {subjects.length ? (
            <>
              <SectionTitle>Matière</SectionTitle>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                {['', ...subjects].map((sub) => {
                  const on = sub === subject;
                  return (
                    <PressScale key={sub || 'aucune'} onPress={() => setSubject(sub)} style={[s.chip, on && { backgroundColor: accent, borderColor: accent }]}>
                      <Txt variant="callout" weight="600" color={on ? textOn(accent) : colors.muted}>{sub || 'Libre'}</Txt>
                    </PressScale>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {/* Tâche */}
          <SectionTitle>Sur quoi tu travailles ?</SectionTitle>
          <Input
            value={task}
            onChangeText={setTask}
            placeholder="Ex. : exercices de maths p. 54"
            placeholderTextColor={colors.faint}
            style={s.input}
            maxLength={120}
            returnKeyType="done"
          />
          {homework.length ? (
            <View style={{ gap: 8, marginTop: 10 }}>
              <Txt variant="caption" muted>Tes devoirs à faire</Txt>
              {homework.map((h, i) => (
                <Pressable
                  key={i}
                  onPress={() => { setSubject(subjects.includes(h.subject) ? h.subject : subject); setTask(`${h.subject} : ${h.text}`.slice(0, 120)); }}
                  style={({ pressed }) => [s.hw, pressed && { backgroundColor: colors.surface2 }]}
                >
                  <Icon name="book" size={15} color={colors.muted} />
                  <Txt variant="callout" numberOfLines={1} style={{ flex: 1 }}>
                    <Txt variant="callout" weight="600">{h.subject}</Txt> · {h.text}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}

          <Button label={`Commencer · ${minutes} min`} icon="clock" onPress={start} style={{ marginTop: 24 }} />
          <Txt variant="caption" muted style={{ textAlign: 'center', marginTop: 10, fontWeight: '400' }}>
            Le minuteur continue même si tu quittes l&apos;app. Oris te prévient à la fin.
          </Txt>
        </ScrollView>
      )}
      <KeyboardBar />
    </View>
  );
}

/** Session en cours : grand compte à rebours, pause et arrêt. */
function Running({ session, accent, onChange, onFinish, onStop, id }: {
  session: WorkSession; accent: string; id: number;
  onChange: (s: WorkSession) => void;
  onFinish: (s: WorkSession, completed: boolean) => void;
  onStop: () => void;
}) {
  // L'écran reste allumé pendant la session.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    activateKeepAwakeAsync('oris-travail').catch(() => {});
    return () => { try { deactivateKeepAwake('oris-travail'); } catch {} };
  }, []);
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);
  const paused = session.pausedLeft != null;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setNow(Date.now()); });
    return () => { clearInterval(t); sub.remove(); };
  }, []);

  const left = timeLeft(session, now);
  useEffect(() => {
    if (left <= 0 && !paused && !ended.current) {
      ended.current = true;
      onFinish(session, true);
    }
  }, [left, paused, session, onFinish]);

  const progress = 1 - left / session.durationMs;
  const size = 260;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingBottom: insets.bottom + 24 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Txt variant="callout" weight="600" color={accent}>{session.subject || 'Session libre'}</Txt>
          {session.task ? <Txt variant="callout" muted numberOfLines={2} style={{ textAlign: 'center', maxWidth: 300 }}>{session.task}</Txt> : null}
        </View>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} style={{ position: 'absolute' }}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(accent, 0.16)} strokeWidth={stroke} fill="none" />
            <Circle
              cx={size / 2} cy={size / 2} r={r} stroke={paused ? colors.muted : accent} strokeWidth={stroke} fill="none"
              strokeDasharray={`${c} ${c}`} strokeDashoffset={c * progress} strokeLinecap="round"
              rotation={-90} originX={size / 2} originY={size / 2}
            />
          </Svg>
          <Txt variant="display" num style={{ fontSize: 58, letterSpacing: -1 }}>{formatClock(left)}</Txt>
          <Txt variant="callout" muted>{paused ? 'En pause' : `sur ${formatMinutes(Math.round(session.durationMs / 60_000))}`}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch' }}>
        <Button label="Arrêter" variant="secondary" onPress={onStop} style={{ flex: 1 }} />
        <Button
          label={paused ? 'Reprendre' : 'Pause'}
          onPress={async () => {
            if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
            onChange(paused ? await resumeSession(id, session) : await pauseSession(id, session));
          }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card style={{ flex: 1 }}>
      <Txt variant="caption" muted>{label}</Txt>
      <Txt variant="title" num style={{ marginTop: 6 }}>{value}</Txt>
      <Txt variant="caption" muted style={{ fontWeight: '400' }}>{hint}</Txt>
    </Card>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  preset: { flex: 1, height: 38, borderRadius: radius.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.surface },
  input: { height: 50, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.text, fontSize: 17, paddingHorizontal: 14 },
  hw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  done: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
});
