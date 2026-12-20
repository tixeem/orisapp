import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, IconName } from '../../components/Icon';
import { FadeIn } from '../../components/motion';
import { Badge, Button, Card, Divider, Empty, ErrorBox, Screen, SkeletonList, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { getCours, saveMyFiche } from '../../store/cours';
import { setDeck } from '../../store/deck';
import { useSession } from '../../store/session';
import { alpha, colors, hashColor } from '../../theme';
import { parseYmd, relativeDay, shortDate, ymd } from '../../utils/date';
import { buildFiche, ficheToText } from '../../utils/fiches';

export default function FicheScreen() {
  const { subject } = useLocalSearchParams<{ subject: string }>();
  const { api, student } = useSession();
  const { data, error, loading, reload } = useLoader(() => getCours(api), [api]);
  const [copied, setCopied] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const f = useMemo(() => (data ? buildFiche(subject, data.seances, data.homework, ymd(new Date())) : null), [data, subject]);
  const color = hashColor(subject ?? '');

  async function copy() {
    if (!f || !student) return;
    await saveMyFiche(student.id, {
      id: `${Date.now()}`,
      subject: f.subject,
      title: f.chapters[f.chapters.length - 1] ?? `Fiche ${f.subject}`,
      body: ficheToText(f),
      updatedAt: Date.now(),
    });
    setCopied(true);
  }

  const step = { n: 0 };
  const d = () => (step.n += 70);

  return (
    <>
      <Stack.Screen options={{ title: subject }} />
      <Screen header={false}>
        {loading ? <SkeletonList count={4} height={110} />
          : error ? <ErrorBox message={error} onRetry={reload} />
          : !f || f.count === 0 ? <Empty icon="book" title="Aucun contenu" text="Pas de contenu de séance récent pour cette matière." />
          : (
            <>
              <FadeIn>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: alpha(color, 0.18), alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="book" color={color} size={24} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt variant="title">{f.subject}</Txt>
                    <Txt variant="callout" muted>
                      {f.teacher ? `${f.teacher} · ` : ''}{f.count} séance{f.count > 1 ? 's' : ''} depuis le {shortDate(parseYmd(f.from))}
                    </Txt>
                  </View>
                </View>
              </FadeIn>

              {f.nextTest ? (
                <FadeIn delay={d()}>
                  <Card style={{ marginTop: 16, backgroundColor: alpha(colors.warn, 0.1), borderColor: alpha(colors.warn, 0.35) }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Icon name="alert" color={colors.warn} size={16} />
                      <Txt variant="headline" color={colors.warn}>Contrôle {relativeDay(parseYmd(f.nextTest.dueDate)).toLowerCase()}</Txt>
                    </View>
                    {f.nextTest.content ? <Txt variant="callout" style={{ marginTop: 6 }} numberOfLines={4}>{f.nextTest.content}</Txt> : null}
                  </Card>
                </FadeIn>
              ) : null}

              <FadeIn delay={d()}>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                  <Button
                    label={f.cards.length ? `Réviser · ${f.cards.length}` : 'Pas de cartes'}
                    icon="cards"
                    disabled={!f.cards.length}
                    onPress={() => {
                      setDeck(f.subject, f.cards);
                      router.push('/revision');
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label={copied ? 'Copiée' : 'Copier'}
                    icon={copied ? 'check' : 'edit'}
                    variant="secondary"
                    disabled={copied}
                    onPress={copy}
                  />
                </View>
              </FadeIn>

              {f.chapters.length ? (
                <Section title="Chapitres vus" icon="list" delay={d()}>
                  {f.chapters.map((c, i) => (
                    <View key={c} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
                      <Txt variant="callout" weight="700" color={color} num style={{ width: 20 }}>{i + 1}</Txt>
                      <Txt variant="body" style={{ flex: 1 }}>{c}</Txt>
                    </View>
                  ))}
                </Section>
              ) : null}

              {f.keyPoints.length ? (
                <Section title="À retenir" icon="bulb" delay={d()}>
                  {f.keyPoints.map((k) => (
                    <View key={k} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color, marginTop: 8 }} />
                      <Txt variant="body" style={{ flex: 1, lineHeight: 21 }}>{k}</Txt>
                    </View>
                  ))}
                </Section>
              ) : null}

              {f.vocab.length ? (
                <Section title="Vocabulaire & définitions" icon="book" delay={d()}>
                  {f.vocab.map((v, i) => (
                    <View key={v.term}>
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
                <Section title="Formules" icon="target" delay={d()}>
                  {f.formulas.map((x) => (
                    <View key={x} style={{ backgroundColor: colors.surface2, borderRadius: 10, padding: 10, marginVertical: 4 }}>
                      <Txt variant="body" weight="600" style={{ fontFamily: 'Menlo' }}>{x}</Txt>
                    </View>
                  ))}
                </Section>
              ) : null}

              <Section title="Fil des séances" icon="clock" delay={d()}>
                {(showAll ? f.timeline : f.timeline.slice(0, 5)).map((t, i) => (
                  <View key={`${t.date}${i}`} style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ alignItems: 'center' }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i ? colors.surface3 : color, marginTop: 5 }} />
                      {i < (showAll ? f.timeline.length : Math.min(5, f.timeline.length)) - 1 ? (
                        <View style={{ width: 2, flex: 1, backgroundColor: colors.surface3, marginVertical: 2 }} />
                      ) : null}
                    </View>
                    <View style={{ flex: 1, paddingBottom: 14 }}>
                      <Txt variant="caption" muted>{relativeDay(parseYmd(t.date))}</Txt>
                      <Txt variant="callout" style={{ marginTop: 2 }}>{t.text || 'Séance sans détail'}</Txt>
                    </View>
                  </View>
                ))}
                {f.timeline.length > 5 ? (
                  <Pressable onPress={() => setShowAll((s) => !s)} hitSlop={8}>
                    <Txt variant="callout" weight="600" color={color}>
                      {showAll ? 'Voir moins' : `Voir les ${f.timeline.length} séances`}
                    </Txt>
                  </Pressable>
                ) : null}
              </Section>

              {!f.keyPoints.length && !f.vocab.length && !f.chapters.length ? (
                <FadeIn delay={d()}>
                  <Txt variant="callout" muted style={{ marginTop: 16, textAlign: 'center' }}>
                    Ton prof écrit peu de détails dans le cahier de texte. Copie cette fiche dans « Mes fiches » pour la compléter.
                  </Txt>
                </FadeIn>
              ) : null}
              <View style={{ marginTop: 18, alignItems: 'center' }}>
                <Badge label="RÉDIGÉE PAR ORIS À PARTIR DU CAHIER DE TEXTE" color={colors.faint} />
              </View>
            </>
          )}
      </Screen>
    </>
  );
}

function Section({ title, icon, delay, children }: { title: string; icon: IconName; delay: number; children: React.ReactNode }) {
  return (
    <FadeIn delay={delay}>
      <Card style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Icon name={icon} color={colors.muted} size={15} />
          <Txt variant="overline" muted>{title}</Txt>
        </View>
        {children}
      </Card>
    </FadeIn>
  );
}
