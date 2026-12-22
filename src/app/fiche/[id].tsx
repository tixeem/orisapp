import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import type { GeneratedFiche } from '../../api/types';
import { Icon, IconName } from '../../components/Icon';
import { animateLayout, FadeIn } from '../../components/motion';
import { Button, Card, Divider, Empty, Screen, SkeletonList, Txt } from '../../components/ui';
import { deleteFiche, ficheToText, getFiche } from '../../store/cours';
import { setDeck } from '../../store/deck';
import { useSession } from '../../store/session';
import { alpha, colors, hashColor, radius } from '../../theme';
import { longDate } from '../../utils/date';

type Quiz = NonNullable<GeneratedFiche['quiz']>[number];

/** Texte avec les mots-clés **en gras** (en blanc, pour rester sobre). */
function Rich({ text, style, variant = 'body' }: {
  text: string; color?: string; style?: object; variant?: 'body' | 'callout';
}) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <Txt variant={variant} style={[{ lineHeight: variant === 'body' ? 23 : 21 }, style]}>
      {parts.map((p, i) =>
        i % 2 ? (
          <Text key={i} style={{ fontWeight: '700', color: colors.text }}>{p}</Text>
        ) : (
          p
        ),
      )}
    </Txt>
  );
}

/** Estimation du temps de lecture (≈ 200 mots par minute). */
function readingMinutes(f: GeneratedFiche): number {
  const text = ficheToText(f);
  return Math.max(1, Math.round(text.split(/\s+/).length / 200));
}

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
  const d = () => (step.n += 50);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => f ? (
            <View style={{ flexDirection: 'row', gap: 18, paddingHorizontal: 4 }}>
              <Pressable hitSlop={8} accessibilityLabel="Partager" onPress={() => Share.share({ message: ficheToText(f) })}>
                <Icon name="share" size={20} color={colors.text} />
              </Pressable>
              <Pressable hitSlop={8} accessibilityLabel="Supprimer" onPress={remove}>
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
              {/* En-tête */}
              <FadeIn>
                {nouvelle ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                    <Icon name="check" size={15} color={colors.good} />
                    <Txt variant="caption" color={colors.good}>Enregistrée dans Mes fiches</Txt>
                  </View>
                ) : null}
                <Txt variant="callout" weight="600" color={color}>{f.subject || 'Perso'}</Txt>
                <Txt variant="largeTitle" style={{ marginTop: 4, lineHeight: 40 }}>{f.title}</Txt>
                <Txt variant="callout" muted style={{ marginTop: 6 }}>
                  {longDate(new Date(f.createdAt))} · {readingMinutes(f)} min de lecture
                </Txt>
              </FadeIn>

              {f.unclear?.length ? (
                <FadeIn delay={d()}>
                  <View style={[s.unclear, { backgroundColor: alpha(colors.warn, 0.1) }]}>
                    <Icon name="eye" size={16} color={colors.warn} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="callout" weight="600" color={colors.warn}>À vérifier dans ton cahier</Txt>
                      {f.unclear.map((x, i) => (
                        <Txt key={i} variant="callout" muted style={{ marginTop: 3, lineHeight: 20 }}>{x}</Txt>
                      ))}
                    </View>
                  </View>
                </FadeIn>
              ) : null}

              {/* Actions */}
              {f.cards.length ? (
                <FadeIn delay={d()}>
                  <Button
                    label={`Réviser · ${f.cards.length} carte${f.cards.length > 1 ? 's' : ''}`}
                    icon="cards"
                    onPress={() => {
                      setDeck(f.title, [...f.cards].sort(() => Math.random() - 0.5));
                      router.push('/revision');
                    }}
                    style={{ marginTop: 18 }}
                  />
                </FadeIn>
              ) : null}

              {/* L'essentiel */}
              {f.summary ? (
                <FadeIn delay={d()}>
                  <View style={[s.summary, { backgroundColor: alpha(color, 0.1), borderLeftColor: color }]}>
                    <Txt variant="caption" weight="700" color={color} style={{ marginBottom: 4 }}>L'essentiel</Txt>
                    <Rich text={f.summary} color={color} />
                  </View>
                </FadeIn>
              ) : null}

              {/* À retenir */}
              {f.keyPoints.length ? (
                <FadeIn delay={d()}>
                  <View style={[s.keyBox, { borderColor: alpha(colors.warn, 0.35), backgroundColor: alpha(colors.warn, 0.07) }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Icon name="target" size={16} color={colors.warn} />
                      <Txt variant="overline" color={colors.warn}>À retenir absolument</Txt>
                    </View>
                    {f.keyPoints.map((p, i) => (
                      <View key={i} style={s.point}>
                        <Txt variant="body" weight="700" color={colors.warn} style={{ width: 20 }}>{i + 1}.</Txt>
                        <Rich text={p} color={colors.warn} style={{ flex: 1 }} />
                      </View>
                    ))}
                  </View>
                </FadeIn>
              ) : null}

              {/* Parties du cours */}
              {f.sections.map((sec, si) => (
                <Section key={`${sec.title}${si}`} title={sec.title || `Partie ${si + 1}`} delay={d()} number={si + 1} color={color}>
                  {sec.points.map((p, i) => (
                    <View key={i} style={s.point}>
                      <View style={[s.dot, { backgroundColor: color }]} />
                      <Rich text={p} color={color} style={{ flex: 1 }} />
                    </View>
                  ))}
                  {sec.example ? <Example text={sec.example} color={color} /> : null}
                </Section>
              ))}

              {/* Tableaux */}
              {(f.tables ?? []).map((t, i) => (
                <Section key={`t${i}`} title={t.title || 'Tableau'} icon="list" delay={d()} color={color}>
                  <Table columns={t.columns} rows={t.rows} color={color} />
                </Section>
              ))}

              {/* Définitions */}
              {f.definitions.length ? (
                <Section title="Définitions" icon="book" delay={d()} color={color}>
                  {f.definitions.map((v, i) => (
                    <View key={`${v.term}${i}`}>
                      {i ? <Divider /> : null}
                      <View style={{ paddingVertical: 11 }}>
                        <Txt variant="headline" color={color}>{v.term}</Txt>
                        <Rich text={v.def} color={color} style={{ marginTop: 3 }} />
                        {v.example ? (
                          <Txt variant="callout" muted style={{ marginTop: 6, fontStyle: 'italic', lineHeight: 20 }}>
                            Ex. : {v.example}
                          </Txt>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </Section>
              ) : null}

              {/* Formules */}
              {f.formulas.length ? (
                <Section title="Formules et règles" icon="target" delay={d()} color={color}>
                  {f.formulas.map((x, i) => (
                    <View key={i} style={[s.formula, { borderColor: alpha(color, 0.35) }]}>
                      <Rich text={x} color={color} style={{ fontWeight: '500' }} />
                    </View>
                  ))}
                </Section>
              ) : null}

              {/* Méthodes */}
              {(f.methods ?? []).map((m, mi) => (
                <Section key={`m${mi}`} title={m.title || 'Méthode'} icon="list" delay={d()} color={colors.good}>
                  {m.steps.map((x, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ alignItems: 'center' }}>
                        <View style={[s.stepNum, { backgroundColor: alpha(colors.good, 0.18) }]}>
                          <Txt variant="caption" weight="800" color={colors.good}>{i + 1}</Txt>
                        </View>
                        {i < m.steps.length - 1 ? <View style={s.stepLine} /> : null}
                      </View>
                      <Rich text={x} color={colors.good} style={{ flex: 1, paddingBottom: 12, paddingTop: 1 }} />
                    </View>
                  ))}
                </Section>
              ))}

              {/* Dates */}
              {f.dates.length ? (
                <Section title="Dates clés" icon="calendar" delay={d()} color={color}>
                  {f.dates.map((x, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ alignItems: 'center' }}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginTop: 6 }} />
                        {i < f.dates.length - 1 ? <View style={s.stepLine} /> : null}
                      </View>
                      <View style={{ flex: 1, paddingBottom: 12 }}>
                        <Txt variant="headline">{x.date}</Txt>
                        <Txt variant="callout" muted style={{ marginTop: 2, lineHeight: 20 }}>{x.event}</Txt>
                      </View>
                    </View>
                  ))}
                </Section>
              ) : null}

              {/* Pièges */}
              {f.pitfalls?.length ? (
                <Section title="Pièges à éviter" icon="alert" delay={d()} color={colors.bad}>
                  {f.pitfalls.map((x, i) => (
                    <View key={i} style={s.point}>
                      <View style={{ marginTop: 4 }}><Icon name="close" size={14} color={colors.bad} strokeWidth={2.6} /></View>
                      <Rich text={x} color={colors.bad} style={{ flex: 1 }} />
                    </View>
                  ))}
                </Section>
              ) : null}

              {/* Astuces */}
              {f.tips?.length ? (
                <Section title="Astuces pour retenir" icon="bulb" delay={d()} color={colors.warn}>
                  {f.tips.map((x, i) => (
                    <View key={i} style={s.point}>
                      <View style={{ marginTop: 4 }}><Icon name="chevronRight" size={14} color={colors.warn} strokeWidth={2.6} /></View>
                      <Rich text={x} color={colors.warn} style={{ flex: 1 }} />
                    </View>
                  ))}
                </Section>
              ) : null}

              {/* Questions rédigées */}
              {f.exam?.length ? <ExamBlock exam={f.exam} color={color} delay={d()} /> : null}

              {/* Quiz */}
              {f.quiz?.length ? <QuizBlock quiz={f.quiz} color={color} delay={d()} /> : null}

              <View style={{ marginTop: 22, alignItems: 'center' }}>
                <Txt variant="caption" color={colors.faint} style={{ fontWeight: '400', textAlign: 'center' }}>
                  Rédigée par Gemini à partir de ton cours. Il peut se tromper : garde ton cahier à côté.
                </Txt>
              </View>
            </>
          )}
      </Screen>
    </>
  );
}

function Section({ title, icon, delay, number, color, children }: {
  title: string; icon?: IconName; delay: number; number?: number; color: string; children: React.ReactNode;
}) {
  return (
    <FadeIn delay={delay}>
      <Card style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          {number ? (
            <View style={[s.num, { backgroundColor: alpha(color, 0.18) }]}>
              <Txt variant="caption" weight="800" color={color}>{number}</Txt>
            </View>
          ) : icon ? (
            <View style={[s.num, { backgroundColor: alpha(color, 0.16) }]}>
              <Icon name={icon} color={color} size={14} />
            </View>
          ) : null}
          <Txt variant="headline" style={{ flex: 1 }}>{title}</Txt>
        </View>
        {children}
      </Card>
    </FadeIn>
  );
}

function Example({ text, color }: { text: string; color: string }) {
  return (
    <View style={[s.example, { borderLeftColor: alpha(color, 0.6) }]}>
      <Txt variant="caption" weight="700" color={colors.muted} style={{ marginBottom: 2 }}>Exemple</Txt>
      <Txt variant="callout" style={{ fontStyle: 'italic', lineHeight: 21 }}>{text}</Txt>
    </View>
  );
}

/** Tableau : il tient dans la carte si possible ; sinon (4 colonnes, mots longs) il défile sur le côté. */
function Table({ columns, rows, color }: { columns: string[]; rows: string[][]; color: string }) {
  // Largeur qu'il faut pour ne jamais couper un mot en deux.
  const longest = Math.max(...[columns, ...rows].flat().flatMap((c) => c.split(/\s+/)).map((w) => w.length));
  const need = Math.min(200, Math.max(112, longest * 8.2 + 18));
  const wide = columns.length > 3 || need > 318 / columns.length + 8;
  const cell = wide ? { width: need } : { flex: 1, minWidth: 0 };
  const grid = (
    <View style={[s.table, wide ? null : { alignSelf: 'stretch' }]}>
      <View style={[s.tr, { backgroundColor: alpha(color, 0.16) }]}>
        {columns.map((c, i) => (
          <Txt key={i} variant="caption" weight="700" color={color} style={[s.td, cell]}>{c}</Txt>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={[s.tr, s.trLine]}>
          {r.map((c, i) => (
            <Txt key={i} variant="callout" weight={i ? '400' : '600'} style={[s.td, cell, { lineHeight: 19, fontSize: 14 }]}>{c}</Txt>
          ))}
        </View>
      ))}
    </View>
  );
  return wide ? <ScrollView horizontal showsHorizontalScrollIndicator={false}>{grid}</ScrollView> : grid;
}

/** Questions à rédiger : on cherche d'abord, puis on ouvre le corrigé. */
function ExamBlock({ exam, color, delay }: { exam: NonNullable<GeneratedFiche['exam']>; color: string; delay: number }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <FadeIn delay={delay}>
      <Txt variant="title" style={{ marginTop: 26 }}>Comme au contrôle</Txt>
      <Txt variant="callout" muted style={{ marginTop: 3 }}>Réponds sur une feuille, puis compare avec le corrigé.</Txt>
      {exam.map((x, i) => (
        <Card key={i} style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="caption" weight="700" color={color}>Exercice {i + 1}</Txt>
            {x.points ? <Txt variant="caption" muted num>{x.points} {x.points > 1 ? 'points' : 'point'}</Txt> : null}
          </View>
          <Txt variant="headline" style={{ marginTop: 4, lineHeight: 22 }}>{x.q}</Txt>
          {open[i] ? (
            <View style={[s.example, { borderLeftColor: colors.good, marginTop: 12 }]}>
              <Txt variant="caption" weight="700" color={colors.good} style={{ marginBottom: 3 }}>Corrigé</Txt>
              <Rich text={x.answer} variant="callout" />
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => { animateLayout(240); setOpen({ ...open, [i]: !open[i] }); }}
            hitSlop={8}
            style={({ pressed }) => ({ alignSelf: 'flex-start', marginTop: 12, opacity: pressed ? 0.6 : 1 })}
          >
            <Txt variant="callout" weight="600" color={color}>{open[i] ? 'Masquer le corrigé' : 'Voir le corrigé'}</Txt>
          </Pressable>
        </Card>
      ))}
    </FadeIn>
  );
}

/** QCM interactif : on choisit, la bonne réponse et l'explication s'affichent. */
function QuizBlock({ quiz, color, delay }: { quiz: Quiz[]; color: string; delay: number }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const done = Object.keys(picked).length;
  const score = quiz.reduce((n, q, i) => n + (picked[i] === q.answer ? 1 : 0), 0);

  function pick(qi: number, ci: number) {
    if (picked[qi] != null) return;
    animateLayout(220);
    if (Platform.OS === 'ios') {
      Haptics.notificationAsync(
        ci === quiz[qi].answer ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      ).catch(() => {});
    }
    setPicked({ ...picked, [qi]: ci });
  }

  return (
    <FadeIn delay={delay}>
      <View style={{ marginTop: 26, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Txt variant="title">Teste-toi</Txt>
        <Txt variant="callout" muted num>
          {done === quiz.length ? `${score}/${quiz.length} bonnes réponses` : `${done}/${quiz.length}`}
        </Txt>
      </View>
      {quiz.map((q, qi) => {
        const chosen = picked[qi];
        const answered = chosen != null;
        return (
          <Card key={qi} style={{ marginTop: 12 }}>
            <Txt variant="caption" weight="700" color={color}>Question {qi + 1}</Txt>
            <Txt variant="headline" style={{ marginTop: 4, marginBottom: 10, lineHeight: 22 }}>{q.q}</Txt>
            <View style={{ gap: 8 }}>
              {q.choices.map((c, ci) => {
                const right = answered && ci === q.answer;
                const wrong = answered && ci === chosen && ci !== q.answer;
                const tint = right ? colors.good : wrong ? colors.bad : null;
                return (
                  <Pressable
                    key={ci}
                    onPress={() => pick(qi, ci)}
                    disabled={answered}
                    style={({ pressed }) => [
                      s.choice,
                      tint ? { backgroundColor: alpha(tint, 0.14), borderColor: alpha(tint, 0.6) } : null,
                      answered && !tint ? { opacity: 0.55 } : null,
                      pressed ? { backgroundColor: colors.surface3 } : null,
                    ]}
                  >
                    <View style={[s.letter, tint ? { backgroundColor: tint, borderColor: tint } : null]}>
                      {right ? <Icon name="check" size={12} color="#fff" strokeWidth={3} />
                        : wrong ? <Icon name="close" size={11} color="#fff" strokeWidth={3} />
                        : <Txt variant="caption" weight="700" muted>{String.fromCharCode(65 + ci)}</Txt>}
                    </View>
                    <Txt variant="callout" style={{ flex: 1, lineHeight: 20 }}>{c}</Txt>
                  </Pressable>
                );
              })}
            </View>
            {answered && q.why ? (
              <Txt variant="callout" muted style={{ marginTop: 10, lineHeight: 20 }}>
                <Text style={{ fontWeight: '700', color: chosen === q.answer ? colors.good : colors.bad }}>
                  {chosen === q.answer ? 'Bonne réponse. ' : 'Raté. '}
                </Text>
                {q.why}
              </Txt>
            ) : null}
          </Card>
        );
      })}
      {done > 0 ? (
        <Pressable onPress={() => { animateLayout(220); setPicked({}); }} hitSlop={8} style={{ alignSelf: 'center', marginTop: 14 }}>
          <Txt variant="callout" weight="600" color={color}>Recommencer le quiz</Txt>
        </Pressable>
      ) : null}
    </FadeIn>
  );
}

const s = StyleSheet.create({
  summary: { marginTop: 18, padding: 14, borderLeftWidth: 3, borderRadius: radius.md },
  unclear: { flexDirection: 'row', gap: 10, marginTop: 16, padding: 14, borderRadius: radius.md },
  table: { borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface2, marginTop: 4 },
  tr: { flexDirection: 'row' },
  trLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.surface3 },
  td: { paddingHorizontal: 8, paddingVertical: 9 },
  point: { flexDirection: 'row', gap: 10, paddingVertical: 5, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  num: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  example: { marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderLeftWidth: 3, backgroundColor: colors.surface2, borderRadius: 8 },
  formula: { borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 4, backgroundColor: colors.surface2 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, backgroundColor: colors.surface3, marginVertical: 3 },
  keyBox: { marginTop: 14, padding: 16, borderRadius: radius.lg, borderWidth: 1 },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: 'transparent',
  },
  letter: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.surface3,
    alignItems: 'center', justifyContent: 'center',
  },
});
