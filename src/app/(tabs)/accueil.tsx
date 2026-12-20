import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ring } from '../../components/charts';
import { GradeMask } from '../../components/GradeMask';
import { Icon, IconName } from '../../components/Icon';
import { FadeIn, goToTab, useAnimatedNumber } from '../../components/motion';
import { Avatar, Card, Divider, Empty, Skeleton, Screen, SectionTitle, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getGrades } from '../../store/cache';
import { normalizeHome } from '../../store/home';
import { formatClock, formatMinutes, getLog, getSession, stats, timeLeft, WorkSession } from '../../store/travail';
import { useSession } from '../../store/session';
import { alpha, colors, gradeColor, textOn } from '../../theme';
import { computeAverages, currentPeriod } from '../../utils/averages';
import { addDays, hm, longDate, parseYmd, relativeDay, shortDate, ymd } from '../../utils/date';
import { formatAvg } from '../../utils/text';

function greeting() {
  const h = new Date().getHours();
  return h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour';
}

export default function Accueil() {
  const { api, profile, accent, student } = useSession();
  const today = new Date();
  const { data, loading, refreshing, refresh } = useLoader(async () => {
    const [grades, homework, lessons, messages] = await Promise.allSettled([
      getGrades(api),
      api.homework(),
      api.timetable(ymd(today), ymd(addDays(today, 6))),
      api.messages(),
    ]);
    const val = <T,>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : null);
    return { grades: val(grades), homework: val(homework), lessons: val(lessons), messages: val(messages) };
  }, [api]);

  const period = data?.grades ? currentPeriod(data.grades) : undefined;
  const avg = data?.grades && period ? computeAverages(data.grades, period) : null;
  const periodName = data?.grades?.periods.find((p) => p.code === period)?.name;
  const objectif = profile?.objectif ?? 14;
  const gap = avg?.general != null ? objectif - avg.general : null;
  const diffClass = avg?.general != null && avg.classGeneral != null ? avg.general - avg.classGeneral : null;

  const now = new Date();
  const upcoming = (data?.lessons ?? [])
    .filter((l) => !l.cancelled && l.subject && parseYmd(l.end) > now)
    .sort((a, b) => a.start.localeCompare(b.start));
  const nextDay = upcoming[0]?.start.slice(0, 10);
  const dayLessons = upcoming.filter((l) => l.start.startsWith(nextDay ?? '-')).slice(0, 4);
  const pending = (data?.homework ?? []).filter((h) => !h.done && h.dueDate >= ymd(today));
  const tests = pending.filter((h) => h.isTest);
  const unread = (data?.messages ?? []).filter((m) => !m.read).length;
  const animatedAvg = useAnimatedNumber(loading ? null : avg?.general ?? null);
  const sections = normalizeHome(profile?.home).filter((x) => x.on);
  const lastGrades = [...(data?.grades?.grades ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 22 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="callout" muted>{longDate(today)}</Txt>
          <Txt variant="largeTitle" size={28} numberOfLines={1}>{greeting()}, {profile?.pseudo || student?.prenom}</Txt>
        </View>
        <Pressable onPress={() => router.push('/messages')} hitSlop={6} style={{ marginRight: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="mail" size={18} color={colors.text} />
          </View>
          {unread ? (
            <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.bad, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg }}>
              <Txt variant="caption" color="#fff" style={{ fontSize: 10, fontWeight: '800' }}>{unread > 9 ? '9+' : unread}</Txt>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={() => router.push('/profil')} hitSlop={6}>
          <Avatar size={44} />
        </Pressable>
      </View>

      {sections.map((sec, idx) => {
        const gapTop = idx === 0 ? 0 : 10;
        switch (sec.id) {
          case 'moyenne':
            return (
              <View key="moyenne" style={{ marginTop: gapTop }}>
      <FadeIn delay={40}>
      <GradeMask>
      <Card onPress={() => goToTab('notes')} style={{ padding: 20 }}>
        {loading ? (
          <View style={{ gap: 12 }}>
            <Skeleton width={120} height={12} />
            <Skeleton width={160} height={44} />
            <Skeleton width="70%" height={12} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ flex: 1 }}>
              <Txt variant="overline" muted numberOfLines={1}>Moyenne générale</Txt>
              {periodName ? <Txt variant="caption" muted style={{ fontWeight: '400' }}>{periodName}</Txt> : null}
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 6 }}>
                <Txt variant="display" num>{formatAvg(animatedAvg ?? avg?.general)}</Txt>
                <Txt variant="headline" muted>/20</Txt>
              </View>
              {diffClass != null ? (
                <Txt variant="callout" muted style={{ marginTop: 2 }}>
                  Classe {formatAvg(avg!.classGeneral)} ·{' '}
                  <Txt variant="callout" weight="600" color={diffClass >= 0 ? colors.good : colors.bad}>
                    {diffClass >= 0 ? '+' : '−'}{formatAvg(Math.abs(diffClass), 2)}
                  </Txt>
                </Txt>
              ) : null}
            </View>
            <Ring value={avg?.general ?? 0} max={objectif} size={96} stroke={8} color={gap != null && gap <= 0 ? colors.good : accent}>
              <Txt variant="headline" num>{formatAvg(objectif, 1)}</Txt>
              <Txt variant="caption" muted style={{ fontSize: 10 }}>objectif</Txt>
            </Ring>
          </View>
        )}
        {!loading && gap != null ? (
          <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="target" size={16} color={gap <= 0 ? colors.good : accent} />
            <Txt variant="callout" style={{ flex: 1 }}>
              {gap <= 0 ? 'Objectif atteint, continue comme ça.' : `Encore ${formatAvg(gap)} point${gap >= 2 ? 's' : ''} pour atteindre ton objectif.`}
            </Txt>
          </View>
        ) : null}
      </Card>
      </GradeMask>
      </FadeIn>
              </View>
            );
          case 'raccourcis':
            return (
              <View key="raccourcis" style={{ marginTop: gapTop }}>
      <FadeIn delay={110}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat icon="book" label="Devoirs" value={loading ? null : pending.length} hint={tests.length ? `${tests.length} contrôle${tests.length > 1 ? 's' : ''}` : 'à rendre'} onPress={() => goToTab('devoirs')} />
        <Stat icon="mail" label="Messages" value={loading ? null : unread} hint={unread > 1 ? 'non lus' : 'non lu'} onPress={() => router.push('/messages')} />
      </View>
      </FadeIn>
              </View>
            );
          case 'travail':
            return (
              <View key="travail" style={{ marginTop: gapTop }}>
                <FadeIn delay={140}>
                  <WorkCard studentId={student?.id} accent={accent} />
                </FadeIn>
              </View>
            );
          case 'fiches':
            return (
              <View key="fiches" style={{ marginTop: gapTop }}>
      <FadeIn delay={170}>
        <Card onPress={() => goToTab('cours')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Icon name="cards" size={22} color={accent} />
          <View style={{ flex: 1 }}>
            <Txt variant="headline">Fiches de révision</Txt>
            <Txt variant="callout" muted numberOfLines={1}>
              {tests.length ? `Contrôle de ${tests[0].subject} à préparer` : 'Photo, PDF ou texte de ton cours'}
            </Txt>
          </View>
          <Icon name="chevronRight" size={16} color={colors.faint} />
        </Card>
      </FadeIn>
              </View>
            );
          case 'cours':
            return (
              <React.Fragment key="cours">
      <SectionTitle>{nextDay ? `Prochains cours · ${relativeDay(parseYmd(nextDay))}` : 'Prochains cours'}</SectionTitle>
      {loading ? <Card><Skeleton height={80} /></Card> : dayLessons.length ? (
        <FadeIn delay={230}>
        <Card padded={false} onPress={() => goToTab('planning')}>
          {dayLessons.map((l, i) => (
            <View key={l.id}>
              {i > 0 ? <Divider inset={76} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ width: 48 }}>
                  <Txt variant="headline" num>{hm(parseYmd(l.start))}</Txt>
                  <Txt variant="caption" muted num>{hm(parseYmd(l.end))}</Txt>
                </View>
                <View style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: l.color }} />
                <View style={{ flex: 1 }}>
                  <Txt variant="headline" numberOfLines={1}>{l.subject}</Txt>
                  <Txt variant="caption" muted numberOfLines={1}>{[l.room && `Salle ${l.room}`, l.teacher].filter(Boolean).join(' · ')}</Txt>
                </View>
              </View>
            </View>
          ))}
        </Card>
        </FadeIn>
      ) : (
        <Empty icon="calendar" title="Aucun cours à venir" text="Rien de prévu dans les 7 prochains jours." />
      )}
              </React.Fragment>
            );
          case 'notes':
            return (
              <React.Fragment key="notes">
      {!loading && lastGrades.length ? (
        <>
          <SectionTitle>Dernières notes</SectionTitle>
          <FadeIn delay={290}>
          <GradeMask>
          <Card padded={false} onPress={() => goToTab('notes')}>
            {lastGrades.map((g, i) => {
              const v = g.value != null ? (g.value / g.outOf) * 20 : null;
              return (
                <View key={g.id}>
                  {i > 0 ? <Divider inset={16} /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="headline" numberOfLines={1}>{g.subject}</Txt>
                      <Txt variant="caption" muted numberOfLines={1}>{g.title} · {shortDate(parseYmd(g.date))}</Txt>
                    </View>
                    <View style={{ backgroundColor: alpha(gradeColor(v), 0.14), borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Txt variant="headline" num color={gradeColor(v)}>
                        {g.raw}<Txt variant="caption" color={alpha(gradeColor(v), 0.7)}>/{g.outOf}</Txt>
                      </Txt>
                    </View>
                  </View>
                </View>
              );
            })}
          </Card>
          </GradeMask>
          </FadeIn>
        </>
      ) : null}
              </React.Fragment>
            );
          default:
            return null;
        }
      })}
      <Pressable onPress={() => router.push('/accueil-reglages')} hitSlop={8} style={({ pressed }) => ({ alignSelf: 'center', marginTop: 24, opacity: pressed ? 0.5 : 1 })}>
        <Txt variant="callout" color={accent}>Modifier l&apos;accueil</Txt>
      </Pressable>
    </Screen>
  );
}

function Stat({ icon, label, value, hint, onPress }: {
  icon: IconName; label: string; value: number | null; hint: string; onPress: () => void;
}) {
  const { accent } = useSession();
  const shown = useAnimatedNumber(value, 700);
  return (
    <Card onPress={onPress} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Icon name={icon} size={17} color={accent} />
        <Txt variant="callout" weight="600">{label}</Txt>
      </View>
      {value == null ? <Skeleton width={40} height={28} style={{ marginTop: 12 }} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 10 }}>
          <Txt variant="largeTitle" num>{Math.round(shown ?? value)}</Txt>
          <Txt variant="callout" muted>{hint}</Txt>
        </View>
      )}
    </Card>
  );
}

/** Carte « Espace travail » : temps restant si une session tourne, sinon le total du jour. */
function WorkCard({ studentId, accent }: { studentId?: number; accent: string }) {
  const [session, setSession] = useState<WorkSession | null>(null);
  const [today, setToday] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      if (!studentId) return;
      getSession(studentId).then(setSession);
      getLog(studentId).then((l) => setToday(stats(l).todayMin));
    }, [studentId]),
  );

  const running = session != null && session.pausedLeft == null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const left = session ? timeLeft(session, now) : 0;
  const active = session != null && (left > 0 || session.pausedLeft != null);

  return (
    <Card onPress={() => router.push('/travail')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: alpha(accent, 0.16), alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="clock" size={20} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="headline">Espace travail</Txt>
        <Txt variant="callout" muted numberOfLines={1}>
          {active
            ? `${session!.pausedLeft != null ? 'En pause' : 'En cours'} · ${session!.subject || 'Session libre'}`
            : today > 0 ? `${formatMinutes(today)} aujourd'hui` : 'Choisis un temps et concentre-toi'}
        </Txt>
      </View>
      {active ? (
        <Txt variant="headline" num color={accent}>{formatClock(left)}</Txt>
      ) : (
        <View style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: accent }}>
          <Txt variant="callout" weight="600" color={textOn(accent)}>Commencer</Txt>
        </View>
      )}
    </Card>
  );
}
