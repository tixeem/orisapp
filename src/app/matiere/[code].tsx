import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { Grade } from '../../api/types';
import { Icon } from '../../components/Icon';
import { Button, Card, ErrorBox, Loading, Screen, SectionTitle, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getGrades } from '../../store/cache';
import { useSession } from '../../store/session';
import { alpha, colors, gradeColor, radius } from '../../theme';
import { computeAverages, noteNeeded } from '../../utils/averages';
import { longDate, parseYmd } from '../../utils/date';
import { formatAvg, parseFrNumber } from '../../utils/text';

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

  function addSim() {
    const v = parseFrNumber(val);
    const o = parseFrNumber(outOf) ?? 20;
    const c = parseFrNumber(coef) ?? 1;
    if (v == null || v < 0 || v > o) return;
    setSims([
      ...sims,
      {
        id: `sim-${Date.now()}`, subjectCode: code, subject: subject?.name ?? '', title: 'Note simulée', value: v,
        raw: String(v).replace('.', ','), outOf: o, coef: c, date: '9999-12-31', period, classAvg: null,
        significant: true, simulated: true,
      },
    ]);
    setVal('');
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: subject?.name ?? '' }} />
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : subject ? (
        <>
          <Card style={{ backgroundColor: alpha(accent, 0.14), borderColor: alpha(accent, 0.35) }}>
            <Txt size={24} weight="800">{subject.name}</Txt>
            {subject.teacher ? <Txt muted>{subject.teacher}</Txt> : null}
            <View style={{ flexDirection: 'row', marginTop: 14 }}>
              <Stat label="Ma moyenne" value={formatAvg(subject.average)} color={gradeColor(subject.average)} />
              <Stat label="Classe" value={formatAvg(subject.classAverage)} />
              <Stat label="Coef" value={formatAvg(subject.coef, 0)} />
            </View>
          </Card>

          <SectionTitle>Simulateur</SectionTitle>
          <Card style={{ gap: 12 }}>
            <Txt muted size={14}>
              {needed == null
                ? `Même un 20 ici ne suffirait pas pour atteindre ${formatAvg(objectif, 1)} de moyenne générale.`
                : needed === 0
                  ? `Ton objectif de ${formatAvg(objectif, 1)} est déjà atteint.`
                  : `Pour atteindre ${formatAvg(objectif, 1)} de moyenne générale, il te faut au moins ${formatAvg(needed, 1)}/20 (coef 1) au prochain devoir.`}
            </Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="Note" value={val} onChange={setVal} flex={2} />
              <Field label="Sur" value={outOf} onChange={setOutOf} />
              <Field label="Coef" value={coef} onChange={setCoef} />
            </View>
            <Button label="Ajouter une note simulée" icon="plus" onPress={addSim} variant="ghost" />
            {sims.length ? (
              <View style={{ gap: 6 }}>
                <Txt>
                  Moyenne en {subject.name} : {formatAvg(before?.average)} → <Txt weight="800" style={{ color: gradeColor(subject.average) }}>{formatAvg(subject.average)}</Txt>
                </Txt>
                <Txt>
                  Moyenne générale : {formatAvg(base?.general)} → <Txt weight="800" style={{ color: gradeColor(withSims?.general) }}>{formatAvg(withSims?.general)}</Txt>
                </Txt>
                <Pressable onPress={() => setSims([])}>
                  <Txt style={{ color: accent }} weight="600">Effacer les simulations</Txt>
                </Pressable>
              </View>
            ) : null}
          </Card>

          <SectionTitle>Notes</SectionTitle>
          <View style={{ gap: 8 }}>
            {subject.grades.map((g) => {
              const v = g.value != null ? (g.value / g.outOf) * 20 : null;
              return (
                <Card key={g.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, g.simulated && { borderStyle: 'dashed', borderColor: accent }]}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="600">{g.title}</Txt>
                    <Txt muted size={12}>
                      {g.simulated ? 'Simulation' : longDate(parseYmd(g.date))} · coef {formatAvg(g.coef, g.coef % 1 ? 1 : 0)}
                      {g.classAvg != null ? ` · classe ${formatAvg(g.classAvg, 1)}` : ''}
                      {!g.significant ? ' · ne compte pas' : ''}
                    </Txt>
                  </View>
                  <Txt size={20} weight="800" style={{ color: gradeColor(v) }}>
                    {g.raw}<Txt muted size={13}>/{g.outOf}</Txt>
                  </Txt>
                  {g.simulated ? (
                    <Pressable onPress={() => setSims(sims.filter((x) => x.id !== g.id))} hitSlop={10}>
                      <Icon name="close" size={16} color={colors.muted} />
                    </Pressable>
                  ) : null}
                </Card>
              );
            })}
          </View>
        </>
      ) : <ErrorBox message="Matière introuvable." />}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt muted size={12}>{label}</Txt>
      <Txt size={22} weight="800" style={color ? { color } : undefined}>{value}</Txt>
    </View>
  );
}

function Field({ label, value, onChange, flex = 1 }: { label: string; value: string; onChange: (v: string) => void; flex?: number }) {
  return (
    <View style={{ flex, gap: 4 }}>
      <Txt muted size={12}>{label}</Txt>
      <TextInput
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
    paddingHorizontal: 12, fontWeight: '700',
  },
});
