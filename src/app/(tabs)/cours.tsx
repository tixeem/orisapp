import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import type { MyFiche } from '../../api/types';
import { Icon } from '../../components/Icon';
import { FadeIn, PressScale } from '../../components/motion';
import { Badge, Button, Card, Empty, ErrorBox, Screen, Segmented, SectionTitle, SkeletonList, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getCours, loadMyFiches } from '../../store/cours';
import { setDeck } from '../../store/deck';
import { useSession } from '../../store/session';
import { alpha, colors, hashColor } from '../../theme';
import { parseYmd, relativeDay, ymd } from '../../utils/date';
import { buildFiche, cardsFromText } from '../../utils/fiches';

type Tab = 'auto' | 'mine';

export default function Cours() {
  const { api, student, accent } = useSession();
  const [tab, setTab] = useState<Tab>('auto');
  const [force, setForce] = useState(0);
  const { data, error, loading, refreshing, refresh, reload } = useLoader(
    () => getCours(api, force > 0),
    [api, force],
  );
  const [mine, setMine] = useState<MyFiche[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (student) loadMyFiches(student.id).then(setMine).catch(() => {});
    }, [student]),
  );

  const today = ymd(new Date());
  const fiches = useMemo(() => {
    if (!data) return [];
    const subjects = [...new Set(data.seances.map((s) => s.subject))];
    return subjects
      .map((s) => buildFiche(s, data.seances, data.homework, today))
      .sort((a, b) => {
        // Matières avec un contrôle proche en premier, puis les plus récentes.
        if (a.nextTest && b.nextTest) return a.nextTest.dueDate.localeCompare(b.nextTest.dueDate);
        if (a.nextTest) return -1;
        if (b.nextTest) return 1;
        return b.to.localeCompare(a.to);
      });
  }, [data, today]);

  const next = fiches.find((f) => f.nextTest);
  const totalCards = fiches.reduce((n, f) => n + f.cards.length, 0);

  function reviseAll() {
    const cards = [...fiches.flatMap((f) => f.cards), ...mine.flatMap((m) => cardsFromText(m.body))];
    setDeck('Toutes les matières', cards.sort(() => Math.random() - 0.5).slice(0, 30));
    router.push('/revision');
  }

  return (
    <Screen
      title="Oris cours"
      subtitle="Tes fiches de révision, écrites pour toi"
      refreshing={refreshing}
      onRefresh={() => (force ? refresh() : setForce(1))}
    >
      <FadeIn delay={60}>
        <PressScale
          onPress={() => (next ? router.push({ pathname: '/fiche/[subject]', params: { subject: next.subject } }) : reviseAll())}
          scaleTo={0.98}
        >
          <LinearGradient
            colors={[accent, alpha(accent, 0.55), '#1B1F3D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18, minHeight: 132 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="sparkles" color="#fff" size={18} />
              <Txt variant="overline" color="#ffffffcc">{next ? 'Prochain contrôle' : 'Révision express'}</Txt>
            </View>
            {loading ? (
              <Txt variant="title" color="#fff" style={{ marginTop: 12 }}>Rédaction de tes fiches…</Txt>
            ) : next?.nextTest ? (
              <>
                <Txt variant="title" color="#fff" style={{ marginTop: 10 }}>{next.subject}</Txt>
                <Txt variant="callout" color="#ffffffd9" style={{ marginTop: 2 }}>
                  {cap(relativeDay(parseYmd(next.nextTest.dueDate)))} · {next.cards.length} cartes prêtes
                </Txt>
              </>
            ) : (
              <>
                <Txt variant="title" color="#fff" style={{ marginTop: 10 }}>{totalCards} cartes à réviser</Txt>
                <Txt variant="callout" color="#ffffffd9" style={{ marginTop: 2 }}>Un mélange de toutes tes matières</Txt>
              </>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
              <Txt variant="headline" color="#fff">{next ? 'Ouvrir la fiche' : 'Commencer'}</Txt>
              <Icon name="chevronRight" color="#fff" size={16} />
            </View>
          </LinearGradient>
        </PressScale>
      </FadeIn>

      <View style={{ marginTop: 18 }}>
        <Segmented<Tab>
          options={[
            { value: 'auto', label: 'Fiches auto', count: fiches.length },
            { value: 'mine', label: 'Mes fiches', count: mine.length },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'auto' ? (
        loading ? <View style={{ marginTop: 18 }}><SkeletonList count={4} height={86} /></View>
        : error ? <View style={{ marginTop: 18 }}><ErrorBox message={error} onRetry={reload} /></View>
        : fiches.length === 0 ? (
          <View style={{ marginTop: 18 }}>
            <Empty
              icon="book"
              title="Pas encore de contenu"
              text="Oris rédige tes fiches à partir du contenu des séances que tes profs remplissent sur École Directe. Écris ta propre fiche dans « Mes fiches » en attendant."
            />
          </View>
        ) : (
          <>
            <SectionTitle right={totalCards ? <Button label="Tout réviser" variant="secondary" icon="cards" onPress={reviseAll} style={{ height: 32, paddingHorizontal: 12 }} /> : undefined}>
              Par matière
            </SectionTitle>
            <View style={{ gap: 10 }}>
              {fiches.map((f, i) => {
                const c = hashColor(f.subject);
                return (
                  <FadeIn key={f.subject} delay={80 + i * 45}>
                    <Card onPress={() => router.push({ pathname: '/fiche/[subject]', params: { subject: f.subject } })}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: alpha(c, 0.18), alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name="book" color={c} size={20} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Txt variant="headline" numberOfLines={1} style={{ flexShrink: 1 }}>{f.subject}</Txt>
                            {f.nextTest ? <Badge label="CONTRÔLE" color={colors.warn} /> : null}
                          </View>
                          <Txt variant="callout" muted numberOfLines={1} style={{ marginTop: 2 }}>
                            {f.chapters[f.chapters.length - 1] ?? f.timeline[0]?.text ?? `${f.count} séances`}
                          </Txt>
                          <Txt variant="caption" color={colors.faint} style={{ marginTop: 4 }}>
                            {f.count} séance{f.count > 1 ? 's' : ''} · {f.cards.length} carte{f.cards.length > 1 ? 's' : ''}
                          </Txt>
                        </View>
                        <Icon name="chevronRight" color={colors.faint} size={16} />
                      </View>
                    </Card>
                  </FadeIn>
                );
              })}
            </View>
          </>
        )
      ) : (
        <>
          <View style={{ marginTop: 18 }}>
            <Button label="Nouvelle fiche" icon="plus" onPress={() => router.push('/ma-fiche')} />
          </View>
          {mine.length === 0 ? (
            <View style={{ marginTop: 14 }}>
              <Empty
                icon="edit"
                title="Aucune fiche perso"
                text="Écris tes fiches ici. Astuce : une ligne « mot : définition » devient une carte de révision."
              />
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 14 }}>
              {mine.map((m, i) => (
                <FadeIn key={m.id} delay={60 + i * 40}>
                  <Card onPress={() => router.push({ pathname: '/ma-fiche', params: { id: m.id } })}>
                    <Txt variant="caption" color={hashColor(m.subject || 'Perso')} weight="700">{(m.subject || 'Perso').toUpperCase()}</Txt>
                    <Txt variant="headline" style={{ marginTop: 4 }} numberOfLines={1}>{m.title || 'Sans titre'}</Txt>
                    <Txt variant="callout" muted numberOfLines={2} style={{ marginTop: 4 }}>{m.body || 'Fiche vide'}</Txt>
                    <Txt variant="caption" color={colors.faint} style={{ marginTop: 8 }}>
                      {cardsFromText(m.body).length} cartes · modifiée {relativeDay(new Date(m.updatedAt)).toLowerCase()}
                    </Txt>
                  </Card>
                </FadeIn>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
