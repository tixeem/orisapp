import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Alert, Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MonthGrid, TimePicker } from '../components/agenda';
import { Icon, IconName } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { animateLayout, FadeIn, PressScale, useShake } from '../components/motion';
import { Toggle } from '../components/Toggle';
import { Button, Txt } from '../components/ui';
import { AgendaEvent, ALERTS, askNotifications, blankEvent, Repeat, REPEAT_LABELS, useAccount } from '../store/account';
import { alpha, colors, textOn } from '../theme';
import { addMonths, hm, monthTitle, parse, shortDate, stamp, startOfDay } from '../utils/date';

type Open = null | 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'agenda' | 'repeat' | 'alert';

export default function Evenement() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; date?: string; hour?: string }>();
  const { events, agendas, accent, saveEvent, deleteEvent } = useAccount();
  const existing = params.id ? events.find((e) => e.id === params.id) : undefined;

  const [ev, setEv] = useState<AgendaEvent>(() => {
    if (existing) return existing;
    const day = params.date ? parse(params.date) : new Date();
    const blank = blankEvent(day, agendas.find((a) => a.visible)?.id ?? agendas[0]?.id ?? 'perso');
    if (params.hour != null) {
      const s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(params.hour), 0);
      return { ...blank, start: stamp(s), end: stamp(new Date(s.getTime() + 3600_000)) };
    }
    return blank;
  });
  const [open, setOpen] = useState<Open>(null);
  const { style: shakeStyle, shake } = useShake();

  const start = parse(ev.start);
  const end = parse(ev.end);
  const agenda = agendas.find((a) => a.id === ev.agendaId) ?? agendas[0];
  const color = agenda?.color ?? accent;
  const badRange = end < start;

  function toggle(o: Open) {
    animateLayout(260);
    setOpen((cur) => (cur === o ? null : o));
  }

  /** Change le début en gardant la même durée. */
  function setStart(d: Date) {
    const len = end.getTime() - start.getTime();
    setEv((e) => ({ ...e, start: stamp(d), end: stamp(new Date(d.getTime() + Math.max(0, len))) }));
  }
  function setEnd(d: Date) {
    setEv((e) => ({ ...e, end: stamp(d) }));
  }

  function save() {
    if (!ev.title.trim()) {
      shake();
      return;
    }
    if (badRange) {
      shake();
      return;
    }
    if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    saveEvent({ ...ev, title: ev.title.trim(), location: ev.location.trim(), notes: ev.notes.trim() });
    if (ev.alert != null) askNotifications();
    router.back();
  }

  function remove() {
    const go = () => {
      deleteEvent(ev.id);
      if (router.canDismiss()) router.dismissAll();
      else router.back();
    };
    const msg = ev.repeat !== 'none' ? 'Toutes les répétitions de cet événement seront supprimées.' : undefined;
    if (Platform.OS === 'web') {
      go();
      return;
    }
    Alert.alert('Supprimer cet événement ?', msg, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 80 }}>
          <Txt variant="body" color={accent}>Annuler</Txt>
        </Pressable>
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>{existing ? 'Modifier' : 'Nouvel événement'}</Txt>
        <View style={{ width: 80, alignItems: 'flex-end' }}>
          <PressScale onPress={save} style={[s.saveBtn, { backgroundColor: ev.title.trim() && !badRange ? accent : colors.surface2 }]}>
            <Txt variant="callout" weight="700" color={ev.title.trim() && !badRange ? textOn(accent) : colors.muted}>
              {existing ? 'OK' : 'Ajouter'}
            </Txt>
          </PressScale>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <FadeIn>
          <Animated.View style={[s.card, shakeStyle]}>
            <View style={[s.colorBar, { backgroundColor: color }]} />
            <Input
              value={ev.title}
              onChangeText={(t) => setEv((e) => ({ ...e, title: t }))}
              placeholder="Titre"
              placeholderTextColor={colors.faint}
              style={[s.input, { fontSize: 20, fontWeight: '600', height: 56 }]}
              autoFocus={!existing}
              returnKeyType="done"
            />
            <View style={s.sep} />
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16 }}>
              <Icon name="pin" size={17} color={colors.muted} />
              <Input
                value={ev.location}
                onChangeText={(t) => setEv((e) => ({ ...e, location: t }))}
                placeholder="Lieu"
                placeholderTextColor={colors.faint}
                style={[s.input, { flex: 1, paddingLeft: 10 }]}
                returnKeyType="done"
              />
            </View>
          </Animated.View>
        </FadeIn>

        <FadeIn delay={50}>
          <View style={s.card}>
            <Row icon="clock" label="Toute la journée">
              <Toggle value={ev.allDay} onChange={(v) => { animateLayout(240); setEv((e) => ({ ...e, allDay: v })); }} color={accent} />
            </Row>
            <View style={s.sep} />
            <Row label="Début" indent>
              <Pill label={shortDate(start)} active={open === 'startDate'} onPress={() => toggle('startDate')} />
              {!ev.allDay ? <Pill label={hm(start)} active={open === 'startTime'} onPress={() => toggle('startTime')} /> : null}
            </Row>
            {open === 'startDate' ? <DatePane value={start} onChange={(d) => setStart(withTime(d, start))} /> : null}
            {open === 'startTime' && !ev.allDay ? <TimePicker value={start} onChange={setStart} /> : null}
            <View style={s.sep} />
            <Row label="Fin" indent>
              <Pill label={shortDate(end)} active={open === 'endDate'} onPress={() => toggle('endDate')} bad={badRange} />
              {!ev.allDay ? <Pill label={hm(end)} active={open === 'endTime'} onPress={() => toggle('endTime')} bad={badRange} /> : null}
            </Row>
            {open === 'endDate' ? <DatePane value={end} onChange={(d) => setEnd(withTime(d, end))} /> : null}
            {open === 'endTime' && !ev.allDay ? <TimePicker value={end} onChange={setEnd} /> : null}
            {badRange ? (
              <Txt variant="caption" color={colors.bad} style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                La fin doit être après le début.
              </Txt>
            ) : null}
          </View>
        </FadeIn>

        <FadeIn delay={100}>
          <View style={s.card}>
            <Row icon="calendar" label="Agenda" onPress={() => toggle('agenda')}>
              <View style={[s.dot, { backgroundColor: color }]} />
              <Txt variant="callout" muted>{agenda?.name}</Txt>
            </Row>
            {open === 'agenda' ? (
              <Choices
                items={agendas.map((a) => ({ key: a.id, label: a.name, color: a.color }))}
                value={ev.agendaId}
                onChange={(id) => setEv((e) => ({ ...e, agendaId: id }))}
              />
            ) : null}
            <View style={s.sep} />
            <Row icon="repeat" label="Répétition" onPress={() => toggle('repeat')}>
              <Txt variant="callout" muted>{REPEAT_LABELS[ev.repeat]}</Txt>
            </Row>
            {open === 'repeat' ? (
              <Choices
                items={(Object.keys(REPEAT_LABELS) as Repeat[]).map((k) => ({ key: k, label: REPEAT_LABELS[k] }))}
                value={ev.repeat}
                onChange={(k) => setEv((e) => ({ ...e, repeat: k as Repeat }))}
              />
            ) : null}
            <View style={s.sep} />
            <Row icon="bell" label="Rappel" onPress={() => toggle('alert')}>
              <Txt variant="callout" muted>{ALERTS.find((a) => a.value === ev.alert)?.label ?? 'Aucun'}</Txt>
            </Row>
            {open === 'alert' ? (
              <Choices
                items={ALERTS.map((a) => ({ key: String(a.value), label: a.label }))}
                value={String(ev.alert)}
                onChange={(k) => setEv((e) => ({ ...e, alert: k === 'null' ? null : Number(k) }))}
              />
            ) : null}
          </View>
        </FadeIn>

        <FadeIn delay={150}>
          <View style={s.card}>
            <Input
              value={ev.notes}
              onChangeText={(t) => setEv((e) => ({ ...e, notes: t }))}
              placeholder="Notes"
              placeholderTextColor={colors.faint}
              style={[s.input, { minHeight: 100, paddingTop: 14, textAlignVertical: 'top', height: undefined }]}
              multiline
            />
          </View>
        </FadeIn>

        {existing ? (
          <FadeIn delay={200}>
            <Button label="Supprimer l'événement" variant="danger" icon="trash" onPress={remove} />
          </FadeIn>
        ) : null}
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

function withTime(day: Date, time: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes());
}

function Row({ icon, label, children, onPress, indent }: {
  icon?: IconName; label: string; children?: React.ReactNode; onPress?: () => void; indent?: boolean;
}) {
  const content = (
    <View style={s.row}>
      {icon ? <Icon name={icon} size={17} color={colors.muted} /> : indent ? <View style={{ width: 17 }} /> : null}
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{children}</View>
      {onPress ? <Icon name="chevronRight" size={14} color={colors.faint} /> : null}
    </View>
  );
  if (!onPress) return content;
  return <Pressable onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: colors.surface2 }}>{content}</Pressable>;
}

function Pill({ label, active, onPress, bad }: { label: string; active: boolean; onPress: () => void; bad?: boolean }) {
  const { accent } = useAccount();
  return (
    <PressScale onPress={onPress} style={[s.pill, active && { backgroundColor: alpha(accent, 0.2) }]} scaleTo={0.94}>
      <Txt
        variant="callout"
        weight="600"
        num
        color={bad ? colors.bad : active ? accent : colors.text}
        style={bad ? { textDecorationLine: 'line-through' } : undefined}
      >
        {label}
      </Txt>
    </PressScale>
  );
}

function DatePane({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const [month, setMonth] = useState(() => startOfDay(value));
  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
      <View style={s.paneHead}>
        <Txt variant="headline" style={{ flex: 1, paddingLeft: 6 }}>{monthTitle(month)}</Txt>
        <Pressable onPress={() => setMonth((m) => addMonths(m, -1))} hitSlop={8} style={s.paneArrow}>
          <Icon name="chevronLeft" size={16} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setMonth((m) => addMonths(m, 1))} hitSlop={8} style={s.paneArrow}>
          <Icon name="chevronRight" size={16} color={colors.text} />
        </Pressable>
      </View>
      <MonthGrid month={month} selected={value} onSelect={onChange} compact />
    </View>
  );
}

function Choices({ items, value, onChange }: {
  items: { key: string; label: string; color?: string }[]; value: string; onChange: (k: string) => void;
}) {
  const { accent } = useAccount();
  return (
    <View style={s.choices}>
      {items.map((it) => {
        const active = it.key === value;
        const c = it.color ?? accent;
        return (
          <PressScale
            key={it.key}
            onPress={() => { animateLayout(200); onChange(it.key); }}
            style={[s.choice, active && { backgroundColor: alpha(c, 0.22), borderColor: c }]}
            scaleTo={0.94}
          >
            {it.color ? <View style={[s.dot, { backgroundColor: it.color }]} /> : null}
            <Txt variant="callout" weight={active ? '600' : '400'} color={active ? colors.text : colors.muted}>{it.label}</Txt>
          </PressScale>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10 },
  saveBtn: { height: 32, paddingHorizontal: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden' },
  colorBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  input: { color: colors.text, fontSize: 17, paddingHorizontal: 16, height: 50 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 50, paddingVertical: 6 },
  pill: { backgroundColor: colors.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  paneHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  paneArrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: 'transparent',
  },
});
