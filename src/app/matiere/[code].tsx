import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Grade } from '../../api/types';
import { Icon } from '../../components/Icon';
import { Badge, Button, Card, Divider, ErrorBox, Screen, SectionTitle, SkeletonList, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getGrades } from '../../store/cache';
import { useSession } from '../../store/session';
import { alpha, colors, gradeColor, radius } from '../../theme';
import { computeAverages, noteNeeded } from '../../utils/averages';
import { parseYmd, shortDate } from '../../utils/date';
import { formatAvg, parseFrNumber } from '../../utils/text';
import { Input } from '../../components/KeyboardDone';
import { animateLayout, FadeIn } from '../../components/motion';

export default function Matiere() {
  const { code, period } = useLocalSearchParams<{ code: string; period: string }>();
  const { api, accent, profile } = useSession();
  const { data, error, loading, reload } = useLoader(() => getGrades(api), [api]);
  const [sims, setSims] = useState<Grade[]>([]);
  const [val, setVal] = useState('');
  const [outOf, setOutOf] = useState('20');
  const [coef, setCoef] = useState('1');

  const base = useMemo(() => (data ? computeAverages(data, period) : null), [data, period]);
  const withSims = useMemo(() => (data ? computeAverages(data, period, sims) : null), [data, period, sims]);
  const subject = withSims?.subjects.find((s) => s.code === code);
  const before = base?.subjects.find((s) => s.code === code);
  const objectif = profile?.objectif ?? 14;
  const needed = useMemo(() => (data ? noteNeeded(data, period, code, objectif) : null), [data, period, code, objectif]);

  const v = parseFrNumber(val);
  const o = parseFrNumber(outOf) ?? 20;
  const valid = v != null && v >= 0 && v <= o && o > 0;

  function addSim() {
    if (!valid) return;
    animateLayout();
    setSims([
      ...sims,
      {
        id: `sim-${Date.now()}`, subjectCode: code, subject: subject?.name ?? '', title: 'Note simulée', value: v!,
        raw: String(v).replace('.', ','), outOf: o, coef: parseFrNumber(coef) ?? 1, date: '9999-12-31', period,
        classAvg: null, significant: true, simulated: true,
      },
    ]);
    setVal('');
  }

  return (
    <Screen header={false}>
      <Stack.Screen options={{ title: subject?.name ?? '' }} />
      {loading ? <SkeletonList count={5} /> : error ? <ErrorBox message={error} onRetry={reload} /> : subject ? (
        <>
          <FadeIn>
          <Card style={{ padding: 20 }}>
            <Txt variant="title">{subject.name}</Txt>
            {subject.teacher ? <Txt variant="callout" muted>{subject.teacher}</Txt> : null}
            <View style={{ flexDirection: 'row', marginTop: 18 }}>
              <Stat label="Ma moyenne" value={formatAvg(subject.average)} color={gradeColor(subject.average)} />
              <View style={s.vsep} />
              <Stat label="Classe" value={formatAvg(subject.classAverage)} />
              <View style={s.vsep} />
              <Stat label="Coefficient" value={formatAvg(subject.coef, subject.coef % 1 ? 1 : 0)} />
            </View>
          </Card>
          </FadeIn>

          <FadeIn delay={70}>
          <SectionTitle>Simulateur</SectionTitle>
          <Card style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Icon name="target" size={18} color={accent} />
              <Txt variant="callout" style={{ flex: 1, lineHeight: 20 }}>
                {needed == null
                  ? `Une seule note dans cette matière ne suffira pas pour atteindre ${formatAvg(objectif, 1)} de moyenne générale.`
                  : needed === 0
                    ? `Ton objectif de ${formatAvg(objectif, 1)} de moyenne générale est atteint.`
                    : `Pour atteindre ${formatAvg(objectif, 1)} de moyenne générale, vise au moins ${formatAvg(needed, 1)}/20 au prochain devoir (coef. 1).`}
              </Txt>
            </View>
            <Divider />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="Note" value={val} onChange={setVal} flex={2} />
              <Field label="Sur" value={outOf} onChange={setOutOf} />
              <Field label="Coef." value={coef} onChange={setCoef} />
            </View>
            <Button label="Ajouter la note" icon="plus" onPress={addSim} variant="secondary" disabled={!valid} />
            {sims.length ? (
              <View style={{ gap: 8, backgroundColor: alpha(accent, 0.08), borderRadius: radius.md, padding: 14 }}>
                <Compare label={subject.name} from={before?.average} to={subject.average} />
                <Compare label="Moyenne générale" from={base?.general} to={withSims?.general} />
                <Pressable onPress={() => { animateLayout(); setSims([]); }} hitSlop={8}>
                  <Txt variant="callout" color={accent} weight="600" style={{ marginTop: 4 }}>Effacer les simulations</Txt>
                </Pressable>
                <Pressable onPress={() => router.push({ pathname: '/simulateur', params: { period, code } })} hitSlop={8}>
                  <Txt variant="callout" color={accent} weight="600">Simuler plusieurs matières</Txt>
                </Pressable>
              </View>
            ) : null}
          </Card>
          </FadeIn>

          <FadeIn delay={140}>
          <SectionTitle right={<Txt variant="caption" muted>{subject.grades.length} note{subject.grades.length > 1 ? 's' : ''}</Txt>}>
            Notes
          </SectionTitle>
          <Card padded={false}>
            {subject.grades.map((g, i) => {
              const v20 = g.value != null ? (g.value / g.outOf) * 20 : null;
              return (
                <View key={g.id}>
                  {i > 0 ? <Divider inset={16} /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Txt variant="headline" numberOfLines={1} style={{ flexShrink: 1 }}>{g.title}</Txt>
                        {g.simulated ? <Badge label="Simulée" color={accent} /> : null}
                        {!g.significant ? <Badge label="Non comptée" color={colors.muted} /> : null}
                      </View>
                      <Txt variant="caption" muted num style={{ fontWeight: '400' }}>
                        {g.simulated ? 'Simulation' : shortDate(parseYmd(g.date))} · Coef. {formatAvg(g.coef, g.coef % 1 ? 1 : 0)}
                        {g.classAvg != null ? ` · Classe ${formatAvg(g.classAvg, 1)}` : ''}
                      </Txt>
                    </View>
                    <Txt variant="title" num color={gradeColor(v20)}>
                      {g.raw}<Txt variant="caption" muted>/{g.outOf}</Txt>
                    </Txt>
                    {g.simulated ? (
                      <Pressable onPress={() => { animateLayout(); setSims(sims.filter((x) => x.id !== g.id)); }} hitSlop={10}>
                        <Icon name="close" size={16} color={colors.muted} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </Card>
          </FadeIn>
        </>
      ) : <ErrorBox message="Matière introuvable." />}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt variant="title" num color={color}>{value}</Txt>
      <Txt variant="caption" muted>{label}</Txt>
    </View>
  );
}

function Compare({ label, from, to }: { label: string; from?: number | null; to?: number | null }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Txt variant="callout" muted style={{ flex: 1 }} numberOfLines={1}>{label}</Txt>
      <Txt variant="callout" muted num>{formatAvg(from)}</Txt>
      <Icon name="chevronRight" size={14} color={colors.faint} />
      <Txt variant="headline" num color={gradeColor(to)}>{formatAvg(to)}</Txt>
    </View>
  );
}

function Field({ label, value, onChange, flex = 1 }: { label: string; value: string; onChange: (v: string) => void; flex?: number }) {
  return (
    <View style={{ flex, gap: 6 }}>
      <Txt variant="caption" muted>{label}</Txt>
      <Input
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder="—"
        placeholderTextColor={colors.faint}
        style={s.input}
      />
    </View>
  );
}

const s = StyleSheet.create({
  input: {
    height: 46, borderRadius: radius.sm, backgroundColor: colors.surface2, color: colors.text, fontSize: 17,
    paddingHorizontal: 12, fontWeight: '600', fontVariant: ['tabular-nums'],
  },
  vsep: { width: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
});
