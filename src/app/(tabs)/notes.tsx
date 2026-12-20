import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { LineChart } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Card, Empty, ErrorBox, Loading, Screen, Segmented, Txt } from '../../components/ui';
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

  useEffect(() => {
    if (data && !period) setPeriod(currentPeriod(data));
  }, [data, period]);

  const res = useMemo(() => (data && period ? computeAverages(data, period) : null), [data, period]);
  const history = useMemo(() => (data && period ? averageHistory(data, period) : []), [data, period]);
  const objectif = profile?.objectif ?? 14;
  const trend = history.length >= 2 ? history[history.length - 1].value - history[Math.max(0, history.length - 4)].value : null;

  return (
    <Screen title="Notes" refreshing={refreshing} onRefresh={() => { getGrades(api, true).then(() => refresh()); }}>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : data ? (
        <>
          <Segmented
            options={data.periods.map((p) => ({ value: p.code, label: p.name }))}
            value={period ?? ''}
            onChange={setPeriod}
          />

          <Card style={{ marginTop: 12, backgroundColor: alpha(accent, 0.14), borderColor: alpha(accent, 0.35) }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt muted size={12} weight="700" style={{ letterSpacing: 1.2 }}>MOYENNE DE LA PÉRIODE</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
                  <Txt size={42} weight="800" style={{ letterSpacing: -1 }}>{formatAvg(res?.general)}</Txt>
                  <Txt muted style={{ marginBottom: 8 }}>/20</Txt>
                </View>
              </View>
              {res?.classGeneral != null && res.general != null ? (
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={{ backgroundColor: alpha(res.general >= res.classGeneral ? colors.good : colors.bad, 0.2), paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 }}>
                    <Txt size={13} weight="700" style={{ color: res.general >= res.classGeneral ? colors.good : colors.bad }}>
                      {res.general - res.classGeneral >= 0 ? '+' : ''}{formatAvg(res.general - res.classGeneral, 1)} vs classe
                    </Txt>
                  </View>
                  <Txt muted size={13}>Classe {formatAvg(res.classGeneral)}</Txt>
                </View>
              ) : null}
            </View>
            {trend != null ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Icon name="trend" size={16} color={trend >= 0 ? colors.good : colors.bad} />
                <Txt size={14}>{trend >= 0 ? 'En hausse' : 'En baisse'} de {formatAvg(Math.abs(trend), 1)} pt récemment</Txt>
              </View>
            ) : null}
            <View onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)} style={{ marginTop: 14 }}>
              <LineChart points={history.map((h) => h.value)} target={objectif} color={accent} width={chartWidth} />
              {history.length >= 2 ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 26 }}>
                  <Txt muted size={11}>{shortDate(parseYmd(history[0].date))}</Txt>
                  <Txt size={11} style={{ color: colors.good }}>Objectif {formatAvg(objectif, 1)}</Txt>
                  <Txt muted size={11}>{shortDate(parseYmd(history[history.length - 1].date))}</Txt>
                </View>
              ) : (
                <Txt muted size={13}>La courbe apparaîtra après quelques notes.</Txt>
              )}
            </View>
          </Card>

          <View style={{ gap: 10, marginTop: 16 }}>
            {res && res.subjects.length ? res.subjects.map((s) => (
              <Card key={s.code} onPress={() => router.push({ pathname: '/matiere/[code]', params: { code: s.code, period: period! } })}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="700" numberOfLines={1}>{s.name}</Txt>
                    <Txt muted size={12} numberOfLines={1}>
                      {s.grades.length} note{s.grades.length > 1 ? 's' : ''}{s.coef ? ` · coef ${formatAvg(s.coef, 0)}` : ''}
                      {s.classAverage != null ? ` · classe ${formatAvg(s.classAverage)}` : ''}
                    </Txt>
                  </View>
                  <Txt size={20} weight="800" style={{ color: gradeColor(s.average) }}>{formatAvg(s.average)}</Txt>
                  <Icon name="chevronRight" color={colors.faint} size={18} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {s.grades.slice(0, 8).map((g) => (
                    <View key={g.id} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: colors.surface2 }}>
                      <Txt size={13} weight="600" style={{ color: g.value != null ? gradeColor((g.value / g.outOf) * 20) : colors.muted }}>
                        {g.raw}{g.outOf !== 20 && g.value != null ? `/${g.outOf}` : ''}
                      </Txt>
                    </View>
                  ))}
                </View>
              </Card>
            )) : <Empty icon="chart" title="Aucune note" text="Pas encore de note sur cette période." />}
          </View>
          <Txt muted size={12} style={{ marginTop: 14, textAlign: 'center' }}>
            Moyennes calculées par Oris à partir de tes notes : elles peuvent différer légèrement du bulletin.
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}
