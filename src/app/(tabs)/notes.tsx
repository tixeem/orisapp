import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { LineChart } from '../../components/charts';
import { GradeMask } from '../../components/GradeMask';
import { Icon } from '../../components/Icon';
import { FadeIn, PressScale, Slide } from '../../components/motion';
import { Card, Chips, CountUp, Divider, Empty, ErrorBox, Skeleton, SkeletonList, Screen, SectionTitle, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getGrades } from '../../store/cache';
import { useSession } from '../../store/session';
import { alpha, colors, gradeColor } from '../../theme';
import { averageHistory, computeAverages, currentPeriod } from '../../utils/averages';
import { parseYmd, shortDate } from '../../utils/date';
import { formatAvg } from '../../utils/text';

export default function Notes() {
  const { api, accent, profile } = useSession();
  const { data, error, loading, refreshing, refresh, reload } = useLoader(() => getGrades(api), [api]);
  const [period, setPeriod] = useState<string | undefined>();
  const [chartWidth, setChartWidth] = useState(0);
  const [dir, setDir] = useState(1);

  useEffect(() => {
    if (data && !period) setPeriod(currentPeriod(data));
  }, [data, period]);

  const res = useMemo(() => (data && period ? computeAverages(data, period) : null), [data, period]);
  const history = useMemo(() => (data && period ? averageHistory(data, period) : []), [data, period]);
  const objectif = profile?.objectif ?? 14;
  const trend = history.length >= 2 ? history[history.length - 1].value - history[Math.max(0, history.length - 4)].value : null;
  const diff = res?.general != null && res.classGeneral != null ? res.general - res.classGeneral : null;

  return (
    <Screen tab="notes" title="Notes" refreshing={refreshing} onRefresh={() => { getGrades(api, true).then(() => refresh()); }}>
      {loading ? (
        <View style={{ gap: 12 }}>
          <Card style={{ gap: 12 }}><Skeleton width={140} height={12} /><Skeleton width={150} height={44} /><Skeleton height={140} /></Card>
          <SkeletonList count={4} />
        </View>
      ) : error ? <ErrorBox message={error} onRetry={reload} /> : data ? (
        <>
          <Chips options={data.periods.map((p) => ({ value: p.code, label: p.name }))} value={period ?? ''} onChange={(p) => {
            const order = data.periods.map((x) => x.code);
            setDir(order.indexOf(p) >= order.indexOf(period ?? '') ? 1 : -1);
            setPeriod(p);
          }} />

          <FadeIn delay={40} style={{ marginTop: 16 }}>
          <GradeMask>
          <Card style={{ padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt variant="overline" muted>Moyenne de la période</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 }}>
                  <CountUp variant="display" value={res?.general ?? null} format={formatAvg} />
                  <Txt variant="headline" muted>/20</Txt>
                </View>
              </View>
              {diff != null ? (
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <View style={{ backgroundColor: alpha(diff >= 0 ? colors.good : colors.bad, 0.14), paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                    <Txt variant="callout" weight="600" num color={diff >= 0 ? colors.good : colors.bad}>
                      {diff >= 0 ? '+' : '−'}{formatAvg(Math.abs(diff))} vs classe
                    </Txt>
                  </View>
                  <Txt variant="caption" muted num>Classe {formatAvg(res!.classGeneral)}</Txt>
                </View>
              ) : null}
            </View>
            {trend != null && Math.abs(trend) >= 0.05 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <View style={trend < 0 ? { transform: [{ scaleY: -1 }] } : undefined}>
                  <Icon name="trend" size={15} color={trend >= 0 ? colors.good : colors.bad} />
                </View>
                <Txt variant="callout" muted>
                  {trend >= 0 ? 'En hausse' : 'En baisse'} de {formatAvg(Math.abs(trend), 1)} pt sur les dernières notes
                </Txt>
              </View>
            ) : null}
            <View onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)} style={{ marginTop: 18 }}>
              {history.length >= 2 ? (
                <>
                  <LineChart points={history.map((h) => h.value)} target={objectif} color={accent} width={chartWidth} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 26, marginTop: 4 }}>
                    <Txt variant="caption" muted>{shortDate(parseYmd(history[0].date))}</Txt>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 12, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.good }} />
                      <Txt variant="caption" muted>Objectif {formatAvg(objectif, 1)}</Txt>
                    </View>
                    <Txt variant="caption" muted>{shortDate(parseYmd(history[history.length - 1].date))}</Txt>
                  </View>
                </>
              ) : (
                <Txt variant="callout" muted>L'évolution s'affichera après quelques notes.</Txt>
              )}
            </View>
          </Card>
          </GradeMask>
          </FadeIn>

          <FadeIn delay={100}>
          <PressScale onPress={() => router.push({ pathname: '/simulateur', params: { period: period ?? '' } })} style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: 14, padding: 16 }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: alpha(accent, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="target" size={18} color={accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="headline">Simuler ma moyenne</Txt>
                <Txt variant="caption" muted style={{ fontWeight: '400' }}>Et si j'avais telle note dans telle matière ?</Txt>
              </View>
              <Icon name="chevronRight" size={16} color={colors.faint} />
            </View>
          </PressScale>
          </FadeIn>

          <FadeIn delay={160}>
          <SectionTitle right={res?.subjects.length ? <Txt variant="caption" muted>{res.subjects.length} matières</Txt> : undefined}>
            Matières
          </SectionTitle>
          {res && res.subjects.length ? (
            <Slide id={period ?? ''} dir={dir}>
            <GradeMask top>
            <Card padded={false}>
              {res.subjects.map((s, i) => (
                <View key={s.code}>
                  {i > 0 ? <Divider inset={16} /> : null}
                  <Card
                    padded={false}
                    style={{ borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent' }}
                    onPress={() => router.push({ pathname: '/matiere/[code]', params: { code: s.code, period: period! } })}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 }}>
                      <View style={{ flex: 1, gap: 8 }}>
                        <View>
                          <Txt variant="headline" numberOfLines={1}>{s.name}</Txt>
                          <Txt variant="caption" muted numberOfLines={1} style={{ fontWeight: '400' }}>
                            {s.coef ? `Coef. ${formatAvg(s.coef, s.coef % 1 ? 1 : 0)}` : ''}
                            {s.classAverage != null ? ` · Classe ${formatAvg(s.classAverage)}` : ''}
                          </Txt>
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                          {s.grades.slice(0, 7).map((g) => {
                            const c = g.value != null ? gradeColor((g.value / g.outOf) * 20) : colors.muted;
                            return (
                              <View key={g.id} style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: alpha(c, 0.12) }}>
                                <Txt variant="caption" num color={c} weight="600">
                                  {g.raw}{g.outOf !== 20 && g.value != null ? `/${g.outOf}` : ''}
                                </Txt>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                      <AnimatedAvg value={s.average} />
                      <Icon name="chevronRight" color={colors.faint} size={16} />
                    </View>
                  </Card>
                </View>
              ))}
            </Card>
            </GradeMask>
            </Slide>
          ) : <Empty icon="chart" title="Aucune note" text="Pas encore de note sur cette période." />}
          </FadeIn>
          <Txt variant="caption" muted style={{ marginTop: 14, textAlign: 'center', fontWeight: '400' }}>
            Moyennes calculées à partir de tes notes, elles peuvent légèrement différer du bulletin.
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

/** Moyenne d'une matière qui défile jusqu'à sa valeur. */
function AnimatedAvg({ value }: { value: number | null }) {
  return <CountUp variant="title" value={value} format={formatAvg} duration={700} color={gradeColor(value)} />;
}
