import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Grade, GradesData } from '../api/types';
import { Ring } from '../components/charts';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { animateLayout, FadeIn, PressScale, useAnimatedNumber } from '../components/motion';
import { Button, Card, Divider, ErrorBox, IconButton, SectionTitle, SkeletonList, Txt } from '../components/ui';
import { useLoader } from '../hooks/useLoader';
import { getGrades } from '../store/cache';
import { useSession } from '../store/session';
import { alpha, colors, gradeColor, radius, textOn } from '../theme';
import { computeAverages, currentPeriod } from '../utils/averages';
import { formatAvg, parseFrNumber } from '../utils/text';

const QUICK = [8, 10, 12, 14, 16, 18, 20];

/** Note /20 qu'il faudrait dans une matière (coef donné) pour atteindre l'objectif, en tenant compte des simulations. */
function neededFor(data: GradesData, period: string, sims: Grade[], code: string, target: number, coef: number) {
  for (let n = 0; n <= 20; n += 0.5) {
    const fake: Grade = {
      id: 'need', subjectCode: code, subject: '', title: '', value: n, raw: '', outOf: 20, coef,
      date: '9999-12-31', period, classAvg: null, significant: true, simulated: true,
    };
    const g = computeAverages(data, period, [...sims, fake]).general;
    if (g != null && g >= target) return n;
  }
  return null;
}

export default function Simulateur() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ period?: string; code?: string }>();
  const { api, accent, profile } = useSession();
  const { data, error, loading, reload } = useLoader(() => getGrades(api), [api]);
  const period = params.period || (data ? currentPeriod(data) : undefined);
  const objectif = profile?.objectif ?? 14;

  const [sims, setSims] = useState<Grade[]>([]);
  const [code, setCode] = useState<string | undefined>(params.code);
  const [val, setVal] = useState('');
  const [outOf, setOutOf] = useState('20');
  const [coef, setCoef] = useState('1');

  const base = useMemo(() => (data && period ? computeAverages(data, period) : null), [data, period]);
  const sim = useMemo(() => (data && period ? computeAverages(data, period, sims) : null), [data, period, sims]);

  // Matière choisie par défaut : la première de la liste.
  useEffect(() => {
    if (!code && base?.subjects.length) setCode(base.subjects[0].code);
  }, [base, code]);

  const subjects = base?.subjects ?? [];
  const chosen = subjects.find((s) => s.code === code);
  const v = parseFrNumber(val);
  const o = parseFrNumber(outOf) ?? 20;
  const c = parseFrNumber(coef) ?? 1;
  const valid = !!chosen && v != null && v >= 0 && o > 0 && v <= o && c > 0;

  const shown = useAnimatedNumber(sim?.general ?? null, 600);
  const delta = sim?.general != null && base?.general != null ? sim.general - base.general : 0;
  const needed = useMemo(
    () => (data && period && chosen ? neededFor(data, period, sims, chosen.code, objectif, c) : null),
    [data, period, sims, chosen, objectif, c],
  );
  const reached = sim?.general != null && sim.general >= objectif;

  function add() {
    if (!valid || !chosen) return;
    animateLayout(240);
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSims([
      ...sims,
      {
        id: `sim-${Date.now()}`, subjectCode: chosen.code, subject: chosen.name, title: 'Note simulée',
        value: v!, raw: String(v).replace('.', ','), outOf: o, coef: c, date: '9999-12-31', period: period!,
        classAvg: null, significant: true, simulated: true,
      },
    ]);
    setVal('');
  }

  function remove(id: string) {
    animateLayout(220);
    setSims(sims.filter((x) => x.id !== id));
  }

  // Matières touchées par les simulations : avant → après.
  const touched = [...new Set(sims.map((x) => x.subjectCode))].map((k) => ({
    code: k,
    name: subjects.find((s) => s.code === k)?.name ?? '',
    from: base?.subjects.find((s) => s.code === k)?.average ?? null,
    to: sim?.subjects.find((s) => s.code === k)?.average ?? null,
  }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <IconButton icon="close" onPress={() => router.back()} />
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>Simuler ma moyenne</Txt>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        {loading ? <SkeletonList count={3} height={120} /> : error ? <ErrorBox message={error} onRetry={reload} /> : !base?.subjects.length ? (
          <Txt variant="callout" muted>Pas encore de notes sur cette période.</Txt>
        ) : (
          <>
            {/* Résultat */}
            <FadeIn>
              <Card style={{ padding: 20 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="overline" muted>{sims.length ? 'Moyenne simulée' : 'Moyenne actuelle'}</Txt>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 }}>
                      <Txt variant="display" num>{formatAvg(shown ?? sim?.general)}</Txt>
                      <Txt variant="headline" muted>/20</Txt>
                    </View>
                    {sims.length ? (
                      <Txt variant="callout" muted style={{ marginTop: 2 }}>
                        Avant {formatAvg(base.general)} ·{' '}
                        <Txt variant="callout" weight="600" color={delta >= 0 ? colors.good : colors.bad}>
                          {delta >= 0 ? '+' : '−'}{formatAvg(Math.abs(delta), 2)}
                        </Txt>
                      </Txt>
                    ) : (
                      <Txt variant="callout" muted style={{ marginTop: 2 }}>Ajoute une note pour voir l'effet</Txt>
                    )}
                  </View>
                  <Ring value={sim?.general ?? 0} max={objectif} size={88} stroke={8} color={reached ? colors.good : accent}>
                    <Txt variant="headline" num>{formatAvg(objectif, 1)}</Txt>
                    <Txt variant="caption" muted style={{ fontSize: 10 }}>objectif</Txt>
                  </Ring>
                </View>
                {touched.length ? (
                  <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong, gap: 8 }}>
                    {touched.map((t) => (
                      <View key={t.code} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Txt variant="callout" muted style={{ flex: 1 }} numberOfLines={1}>{t.name}</Txt>
                        <Txt variant="callout" muted num>{formatAvg(t.from)}</Txt>
                        <Icon name="chevronRight" size={13} color={colors.faint} />
                        <Txt variant="headline" num color={gradeColor(t.to)}>{formatAvg(t.to)}</Txt>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            </FadeIn>

            {/* Matière */}
            <SectionTitle>Matière</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {subjects.map((sub) => {
                const on = sub.code === code;
                return (
                  <PressScale
                    key={sub.code}
                    onPress={() => { animateLayout(180); setCode(sub.code); }}
                    style={[s.subject, on && { backgroundColor: accent, borderColor: accent }]}
                  >
                    <Txt variant="callout" weight="600" color={on ? textOn(accent) : colors.text} numberOfLines={1}>{sub.name}</Txt>
                    <Txt variant="caption" num color={on ? alpha(textOn(accent), 0.75) : gradeColor(sub.average)}>
                      {formatAvg(sub.average)}
                    </Txt>
                  </PressScale>
                );
              })}
            </ScrollView>

            {/* Note */}
            <SectionTitle>Note</SectionTitle>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="Note" value={val} onChange={setVal} flex={1.4} big />
                <Field label="Sur" value={outOf} onChange={setOutOf} />
                <Field label="Coef." value={coef} onChange={setCoef} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {QUICK.map((n) => {
                  const on = v === n && o === 20;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => { setVal(String(n)); setOutOf('20'); }}
                      style={({ pressed }) => [s.quick, on && { backgroundColor: alpha(accent, 0.2), borderColor: accent }, pressed && { opacity: 0.6 }]}
                    >
                      <Txt variant="callout" weight="600" num color={on ? accent : gradeColor(n)}>{n}</Txt>
                    </Pressable>
                  );
                })}
              </View>
              <Button label={chosen ? `Ajouter en ${chosen.name}` : 'Ajouter'} icon="plus" onPress={add} disabled={!valid} />
              {chosen ? (
                <View style={[s.hint, { backgroundColor: alpha(reached ? colors.good : accent, 0.1) }]}>
                  <Icon name="target" size={15} color={reached ? colors.good : accent} />
                  <Txt variant="callout" style={{ flex: 1, lineHeight: 20 }}>
                    {reached
                      ? `Ton objectif de ${formatAvg(objectif, 1)} est atteint.`
                      : needed == null
                        ? `Une seule note en ${chosen.name} (coef. ${formatAvg(c, c % 1 ? 1 : 0)}) ne suffira pas pour atteindre ${formatAvg(objectif, 1)}.`
                        : `Pour atteindre ${formatAvg(objectif, 1)}, il te faut au moins ${formatAvg(needed, 1)}/20 en ${chosen.name} (coef. ${formatAvg(c, c % 1 ? 1 : 0)}).`}
                  </Txt>
                </View>
              ) : null}
            </Card>

            {/* Notes simulées */}
            {sims.length ? (
              <>
                <SectionTitle right={
                  <Pressable onPress={() => { animateLayout(220); setSims([]); }} hitSlop={8}>
                    <Txt variant="callout" weight="600" color={accent}>Tout effacer</Txt>
                  </Pressable>
                }>
                  Notes simulées
                </SectionTitle>
                <Card padded={false}>
                  {sims.map((g, i) => (
                    <View key={g.id}>
                      {i > 0 ? <Divider inset={16} /> : null}
                      <View style={s.row}>
                        <View style={{ flex: 1 }}>
                          <Txt variant="headline" numberOfLines={1}>{g.subject}</Txt>
                          <Txt variant="caption" muted style={{ fontWeight: '400' }}>Coef. {formatAvg(g.coef, g.coef % 1 ? 1 : 0)}</Txt>
                        </View>
                        <View style={[s.badge, { backgroundColor: alpha(gradeColor((g.value! / g.outOf) * 20), 0.14) }]}>
                          <Txt variant="headline" num color={gradeColor((g.value! / g.outOf) * 20)}>
                            {g.raw}<Txt variant="caption" color={colors.muted}>/{formatAvg(g.outOf, 0)}</Txt>
                          </Txt>
                        </View>
                        <Pressable onPress={() => remove(g.id)} hitSlop={10} accessibilityLabel="Retirer" style={{ padding: 4 }}>
                          <Icon name="close" size={16} color={colors.muted} />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}

            <Txt variant="caption" muted style={{ marginTop: 18, textAlign: 'center', fontWeight: '400' }}>
              Simulation sur ton téléphone uniquement : rien n'est envoyé à École Directe.
            </Txt>
          </>
        )}
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

function Field({ label, value, onChange, flex = 1, big }: {
  label: string; value: string; onChange: (v: string) => void; flex?: number; big?: boolean;
}) {
  return (
    <View style={{ flex, gap: 6 }}>
      <Txt variant="caption" muted>{label}</Txt>
      <Input
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder="—"
        placeholderTextColor={colors.faint}
        style={[s.input, big && { fontSize: 22 }]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  subject: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.surface, maxWidth: 200,
  },
  input: {
    height: 50, borderRadius: radius.sm, backgroundColor: colors.surface2, color: colors.text, fontSize: 17,
    paddingHorizontal: 12, fontWeight: '600', fontVariant: ['tabular-nums'],
  },
  quick: {
    width: 40, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: 'transparent',
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
});
