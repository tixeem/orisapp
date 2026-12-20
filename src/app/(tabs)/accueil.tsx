import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Ring } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { Avatar, Card, Empty, Loading, Screen, SectionTitle, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getGrades } from '../../store/cache';
import { useSession } from '../../store/session';
import { alpha, colors, gradeColor } from '../../theme';
import { computeAverages, currentPeriod } from '../../utils/averages';
import { addDays, hm, parseYmd, relativeDay, shortDate, ymd } from '../../utils/date';
import { formatAvg } from '../../utils/text';

function greeting() {
  const h = new Date().getHours();
  if (h < 5 || h >= 18) return 'Bonsoir';
  return 'Bonjour';
}

export default function Accueil() {
  const { api, profile, accent, student, mode } = useSession();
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
  const objectif = profile?.objectif ?? 14;
  const gap = avg?.general != null ? objectif - avg.general : null;

  const now = new Date();
  const nextLessons = (data?.lessons ?? [])
    .filter((l) => !l.cancelled && parseYmd(l.end) > now && l.subject)
    .sort((a, b) => a.start.localeCompare(b.start));
  const nextDay = nextLessons[0] ? nextLessons[0].start.slice(0, 10) : null;
  const dayLessons = nextLessons.filter((l) => l.start.startsWith(nextDay ?? '-')).slice(0, 4);
  const todo = (data?.homework ?? []).filter((h) => !h.done && h.dueDate >= ymd(today)).slice(0, 3);
  const unread = (data?.messages ?? []).filter((m) => !m.read).length;
  const lastGrades = [...(data?.grades?.grades ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <Txt muted>{greeting()},</Txt>
          <Txt size={28} weight="800">{profile?.pseudo ?? student?.prenom} 👋</Txt>
        </View>
        <Pressable onPress={() => router.push('/profil')}>
          <Avatar size={50} />
        </Pressable>
      </View>

      {mode === 'demo' ? (
        <Card style={{ marginBottom: 12, paddingVertical: 10, backgroundColor: alpha(accent, 0.12), borderColor: alpha(accent, 0.4) }}>
          <Txt size={13}>Mode démo : données fictives. Déconnecte-toi depuis ton profil pour utiliser ton compte.</Txt>
        </Card>
      ) : null}

      {loading ? <Loading /> : (
        <>
          <Card
            onPress={() => router.push('/notes')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: alpha(accent, 0.14), borderColor: alpha(accent, 0.35) }}
          >
            <View style={{ flex: 1 }}>
              <Txt muted size={12} weight="700" style={{ letterSpacing: 1.2 }}>MOYENNE GÉNÉRALE</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 4 }}>
                <Txt size={46} weight="800" style={{ letterSpacing: -1.5 }}>{formatAvg(avg?.general)}</Txt>
                <Txt muted size={16} style={{ marginBottom: 9 }}>/20</Txt>
              </View>
              <Txt size={14} style={{ color: gap != null && gap <= 0 ? colors.good : colors.text }}>
                {gap == null ? 'Pas encore de notes' : gap <= 0 ? 'Objectif atteint 🎉' : `Encore ${formatAvg(gap)} pt pour ton objectif`}
              </Txt>
              {avg?.classGeneral != null && avg.general != null ? (
                <Txt muted size={13} style={{ marginTop: 4 }}>
                  Classe : {formatAvg(avg.classGeneral)} ({avg.general - avg.classGeneral >= 0 ? '+' : ''}{formatAvg(avg.general - avg.classGeneral, 1)})
                </Txt>
              ) : null}
            </View>
            <Ring value={avg?.general ?? 0} max={objectif} size={104} color={colors.good}>
              <Txt size={22} weight="800">{formatAvg(objectif, 1)}</Txt>
              <Txt muted size={10} weight="700">OBJECTIF</Txt>
            </Ring>
          </Card>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Card onPress={() => router.push('/devoirs')} style={{ flex: 1, gap: 6 }}>
              <Icon name="book" color={accent} />
              <Txt size={24} weight="800">{(data?.homework ?? []).filter((h) => !h.done && h.dueDate >= ymd(today)).length}</Txt>
              <Txt muted size={13}>devoirs à faire</Txt>
            </Card>
            <Card onPress={() => router.push('/messages')} style={{ flex: 1, gap: 6 }}>
              <Icon name="mail" color={accent} />
              <Txt size={24} weight="800">{unread}</Txt>
              <Txt muted size={13}>message{unread > 1 ? 's' : ''} non lu{unread > 1 ? 's' : ''}</Txt>
            </Card>
          </View>

          <SectionTitle>{nextDay ? `Cours · ${relativeDay(parseYmd(nextDay))}` : 'Cours'}</SectionTitle>
          {dayLessons.length ? (
            <Card style={{ gap: 12 }} onPress={() => router.push('/planning')}>
              {dayLessons.map((l) => (
                <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: l.color }} />
                  <Txt muted size={13} style={{ width: 44 }}>{hm(parseYmd(l.start))}</Txt>
                  <View style={{ flex: 1 }}>
                    <Txt weight="600" numberOfLines={1}>{l.subject}</Txt>
                    <Txt muted size={12} numberOfLines={1}>{[l.room && `Salle ${l.room}`, l.teacher].filter(Boolean).join(' · ')}</Txt>
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <Empty icon="calendar" title="Pas de cours prévu" text="Rien dans les 7 prochains jours." />
          )}

          <SectionTitle>À faire bientôt</SectionTitle>
          {todo.length ? (
            <Card style={{ gap: 12 }} onPress={() => router.push('/devoirs')}>
              {todo.map((h) => (
                <View key={h.id} style={{ flexDirection: 'row', gap: 10 }}>
                  <Icon name={h.isTest ? 'alert' : 'book'} color={h.isTest ? colors.warn : colors.muted} size={18} />
                  <View style={{ flex: 1 }}>
                    <Txt weight="600">{h.subject}</Txt>
                    <Txt muted size={13} numberOfLines={1}>{relativeDay(parseYmd(h.dueDate))} · {h.content || 'Voir le détail'}</Txt>
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <Empty icon="check" title="Tout est fait" text="Aucun devoir en attente." />
          )}

          {lastGrades.length ? (
            <>
              <SectionTitle>Dernières notes</SectionTitle>
              <Card style={{ gap: 12 }} onPress={() => router.push('/notes')}>
                {lastGrades.map((g) => {
                  const v = g.value != null ? (g.value / g.outOf) * 20 : null;
                  return (
                    <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Txt weight="600" numberOfLines={1}>{g.subject}</Txt>
                        <Txt muted size={12} numberOfLines={1}>{g.title} · {shortDate(parseYmd(g.date))}</Txt>
                      </View>
                      <Txt weight="800" size={17} style={{ color: gradeColor(v) }}>
                        {g.raw}<Txt muted size={12}>/{g.outOf}</Txt>
                      </Txt>
                    </View>
                  );
                })}
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
