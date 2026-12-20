import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, Share, View } from 'react-native';
import type { GeneratedFiche } from '../../api/types';
import { Icon, IconName } from '../../components/Icon';
import { FadeIn } from '../../components/motion';
import { Badge, Button, Card, Divider, Empty, Screen, SkeletonList, Txt } from '../../components/ui';
import { deleteFiche, ficheToText, getFiche } from '../../store/cours';
import { setDeck } from '../../store/deck';
import { useSession } from '../../store/session';
import { alpha, colors, hashColor } from '../../theme';
import { longDate } from '../../utils/date';

export default function FicheScreen() {
  const { id, nouvelle } = useLocalSearchParams<{ id: string; nouvelle?: string }>();
  const { student } = useSession();
  const [f, setF] = useState<GeneratedFiche | null | undefined>(undefined);

  useEffect(() => {
    if (student) getFiche(student.id, id).then(setF).catch(() => setF(null));
  }, [student, id]);

  const color = hashColor(f?.subject || 'Perso');

  function remove() {
    const go = async () => {
      if (student && f) await deleteFiche(student.id, f.id);
      router.back();
    };
    if (Platform.OS === 'web') return void go();
    Alert.alert('Supprimer la fiche ?', 'Elle sera retirée de « Mes fiches ».', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: go },
    ]);
  }

  const step = { n: 0 };
  const d = () => (step.n += 60);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => f ? (
            <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: 4 }}>
              <Pressable hitSlop={8} onPress={() => Share.share({ message: ficheToText(f) })}>
                <Icon name="share" size={20} color={colors.text} />
              </Pressable>
              <Pressable hitSlop={8} onPress={remove}>
                <Icon name="trash" size={20} color={colors.bad} />
              </Pressable>
            </View>
          ) : null,
        }}
      />
      <Screen header={false}>
        {f === undefined ? <SkeletonList count={4} height={110} />
          : f === null ? <Empty icon="book" title="Fiche introuvable" text="Elle a peut-être été supprimée." />
          : (
            <>
              <FadeIn>
                {nouvelle ? (
                  <View style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
                    <Badge label="✓ FICHE CRÉÉE ET RANGÉE DANS MES FICHES" color={colors.good} />
                  </View>
                ) : null}
                <Txt variant="caption" weight="700" color={color}>{(f.subject || 'Perso').toUpperCase()}</Txt>
                <Txt variant="largeTitle" style={{ marginTop: 4 }}>{f.title}</Txt>
                <Txt variant="callout" muted style={{ marginTop: 4 }}>{longDate(new Date(f.createdAt))}</Txt>
              </FadeIn>

              {f.cards.length ? (
                <FadeIn delay={d()}>
                  <Button
                    label={`Réviser · ${f.cards.length} cartes`}
                    icon="cards"
                    onPress={() => {
                      setDeck(f.title, [...f.cards].sort(() => Math.random() - 0.5));
                      router.push('/revision');
                    }}
                    style={{ marginTop: 18 }}
                  />
                </FadeIn>
              ) : null}

              {f.summary ? (
                <FadeIn delay={d()}>
                  <Card style={{ marginTop: 16, backgroundColor: alpha(color, 0.1), borderColor: alpha(color, 0.3) }}>
                    <Txt variant="overline" color={color}>En bref</Txt>
                    <Txt variant="body" style={{ marginTop: 6, lineHeight: 22 }}>{f.summary}</Txt>
                  </Card>
                </FadeIn>
              ) : null}

              {f.sections.map((s, si) => (
                <Section key={`${s.title}${si}`} title={s.title || `Partie ${si + 1}`} icon="list" delay={d()} number={si + 1} color={color}>
                  {s.points.map((p, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 5 }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: 8 }} />
                      <Txt variant="body" style={{ flex: 1, lineHeight: 22 }}>{p}</Txt>
                    </View>
                  ))}
                </Section>
              ))}

              {f.definitions.length ? (
                <Section title="Définitions" icon="book" delay={d()}>
                  {f.definitions.map((v, i) => (
                    <View key={`${v.term}${i}`}>
                      {i ? <Divider /> : null}
                      <View style={{ paddingVertical: 10 }}>
                        <Txt variant="headline" color={color}>{v.term}</Txt>
                        <Txt variant="body" style={{ marginTop: 3, lineHeight: 21 }}>{v.def}</Txt>
                      </View>
                    </View>
                  ))}
                </Section>
              ) : null}

              {f.formulas.length ? (
                <Section title="Formules et règles" icon="target" delay={d()}>
                  {f.formulas.map((x, i) => (
                    <View key={i} style={{ backgroundColor: colors.surface2, borderRadius: 10, padding: 12, marginVertical: 4 }}>
                      <Txt variant="body" weight="600" style={{ lineHeight: 21 }}>{x}</Txt>
                    </View>
                  ))}
                </Section>
              ) : null}

              {f.dates.length ? (
                <Section title="Dates clés" icon="calendar" delay={d()}>
                  {f.dates.map((x, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ alignItems: 'center' }}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginTop: 6 }} />
                        {i < f.dates.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: colors.surface3, marginVertical: 2 }} /> : null}
                      </View>
                      <View style={{ flex: 1, paddingBottom: 12 }}>
                        <Txt variant="headline">{x.date}</Txt>
                        <Txt variant="callout" muted style={{ marginTop: 2 }}>{x.event}</Txt>
                      </View>
                    </View>
                  ))}
                </Section>
              ) : null}

              {f.keyPoints.length ? (
                <Section title="À retenir absolument" icon="bulb" delay={d()} color={colors.warn}>
                  {f.keyPoints.map((p, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 5 }}>
                      <Txt variant="body" color={colors.warn}>★</Txt>
                      <Txt variant="body" style={{ flex: 1, lineHeight: 22 }}>{p}</Txt>
                    </View>
                  ))}
                </Section>
              ) : null}

              <View style={{ marginTop: 20, alignItems: 'center' }}>
                <Txt variant="caption" color={colors.faint} style={{ fontWeight: '400', textAlign: 'center' }}>
                  Rédigée par Gemini à partir de ton cours. Vérifie-la avec ton cours.
                </Txt>
              </View>
            </>
          )}
      </Screen>
    </>
  );
}

function Section({ title, icon, delay, number, color, children }: {
  title: string; icon: IconName; delay: number; number?: number; color?: string; children: React.ReactNode;
}) {
  return (
    <FadeIn delay={delay}>
      <Card style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          {number ? (
            <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: alpha(color ?? colors.muted, 0.18), alignItems: 'center', justifyContent: 'center' }}>
              <Txt variant="caption" weight="800" color={color}>{number}</Txt>
            </View>
          ) : (
            <Icon name={icon} color={color ?? colors.muted} size={16} />
          )}
          <Txt variant={number ? 'headline' : 'overline'} color={number ? undefined : color ?? colors.muted} style={{ flex: 1 }}>{title}</Txt>
        </View>
        {children}
      </Card>
    </FadeIn>
  );
}
