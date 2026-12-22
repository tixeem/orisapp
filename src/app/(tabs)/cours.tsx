import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GeminiError, generateFiche } from '../../api/gemini';
import type { CoursSource, GeneratedFiche } from '../../api/types';
import { Icon, IconName } from '../../components/Icon';
import { animateLayout, FadeIn, PressScale, Slide } from '../../components/motion';
import { Button, Card, Chips, Empty, Screen, Segmented, SectionTitle, Txt } from '../../components/ui';
import { getGrades } from '../../store/cache';
import { getGeminiKey, loadFiches, saveFiche } from '../../store/cours';
import { useSession } from '../../store/session';
import { alpha, colors, hashColor, radius } from '../../theme';
import { relativeDay } from '../../utils/date';
import { Input } from '../../components/KeyboardDone';

type Tab = 'creer' | 'fiches';
type Level = 'courte' | 'complete';

const MAX_BYTES = 15 * 1024 * 1024;
/** Côté le plus long d'une photo envoyée à Gemini : assez pour lire un cahier, sans dépasser la taille maximale d'envoi. */
const MAX_SIDE = 2000;

/**
 * Réduit la photo et la convertit en JPEG (les photos d'iPhone sont souvent en HEIC
 * et pèsent plusieurs Mo, ce qui fait échouer l'envoi à Gemini).
 */
async function prepareImage(a: ImagePicker.ImagePickerAsset): Promise<{ kind: 'image'; mimeType: string; base64: string; uri: string }> {
  const landscape = (a.width ?? 0) >= (a.height ?? 0);
  const big = Math.max(a.width ?? 0, a.height ?? 0) > MAX_SIDE || !a.width;
  const ctx = ImageManipulator.manipulate(a.uri);
  if (big) ctx.resize(landscape ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!out.base64) throw new Error('photo');
  return { kind: 'image', mimeType: 'image/jpeg', base64: out.base64.replace(/^data:[^,]*,/, ''), uri: out.uri };
}

export default function Cours() {
  const { student, api } = useSession();
  const [tab, setTab] = useState<Tab>('creer');
  const [key, setKey] = useState<string | null | undefined>(undefined);
  const [fiches, setFiches] = useState<GeneratedFiche[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);

  const [sources, setSources] = useState<CoursSource[]>([]);
  const [showText, setShowText] = useState(false);
  const [text, setText] = useState('');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState<Level>('complete');
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getGeminiKey().then(setKey).catch(() => setKey(null));
      if (student) loadFiches(student.id).then(setFiches).catch(() => {});
    }, [student]),
  );

  useEffect(() => {
    getGrades(api)
      .then((g) => {
        const names = new Set<string>();
        Object.values(g.subjects).forEach((list) => list.forEach((s) => s.name && names.add(s.name)));
        setSubjects([...names].sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => {});
  }, [api]);

  const files = sources.filter((s): s is Extract<CoursSource, { kind: 'image' | 'pdf' }> => s.kind !== 'text');
  const ready = files.length > 0 || text.trim().length >= 10;

  async function addPhotos(camera: boolean) {
    setError(null);
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    let r: ImagePicker.ImagePickerResult;
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError("Autorise l'appareil photo dans les réglages de l'iPhone pour photographier ton cours.");
      r = await ImagePicker.launchCameraAsync(opts);
    } else {
      r = await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: 10, orderedSelection: true });
    }
    if (r.canceled) return;
    setPreparing(true);
    try {
      const imgs: CoursSource[] = [];
      for (const [i, a] of r.assets.entries()) {
        imgs.push({ ...(await prepareImage(a)), name: a.fileName ?? `Photo ${files.length + i + 1}` });
      }
      animateLayout();
      setSources((s) => [...s, ...imgs].slice(0, 12));
    } catch {
      setError("Impossible de lire cette photo. Essaie avec une autre ou fais une capture d'écran.");
    } finally {
      setPreparing(false);
    }
  }

  async function addPdf() {
    setError(null);
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, base64: true });
    if (r.canceled) return;
    const a = r.assets[0];
    if (a.size && a.size > MAX_BYTES) return setError('Ce PDF est trop lourd (15 Mo maximum).');
    try {
      const data = a.base64 ?? (a.uri.startsWith('data:') ? a.uri : await new File(a.uri).base64());
      animateLayout();
      setSources((s) => [...s, { kind: 'pdf', mimeType: 'application/pdf', base64: data.replace(/^data:[^,]*,/, ''), name: a.name }]);
    } catch {
      setError("Impossible de lire ce PDF. Réessaie depuis l'app Fichiers.");
    }
  }

  async function create() {
    if (!key || !student || !ready) return;
    setBusy(true);
    setReviewing(false);
    setError(null);
    try {
      const all: CoursSource[] = [...files, ...(text.trim() ? [{ kind: 'text' as const, text: text.trim() }] : [])];
      const kinds = new Set(all.map((s) => (s.kind === 'image' ? 'photo' : s.kind === 'pdf' ? 'pdf' : 'texte')));
      const r = await generateFiche(key, all, { subject: subject || undefined, level, classe: student.classe }, () => setReviewing(true));
      const fiche: GeneratedFiche = {
        ...r,
        subject: subject || r.subject,
        id: `${Date.now()}`,
        createdAt: Date.now(),
        source: kinds.size > 1 ? 'mixte' : ([...kinds][0] as GeneratedFiche['source']),
      };
      await saveFiche(student.id, fiche);
      setSources([]);
      setText('');
      setShowText(false);
      setFiches((f) => [fiche, ...f]);
      router.push({ pathname: '/fiche/[id]', params: { id: fiche.id, nouvelle: '1' } });
    } catch (e) {
      setError(e instanceof GeminiError || e instanceof Error ? e.message : 'Erreur inconnue');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      tab="cours"
      title="Oris cours"
      subtitle="Fiches de révision"
      right={key ? (
        <Pressable onPress={() => router.push('/gemini')} hitSlop={8} style={styles.roundBtn}>
          <Icon name="key" size={17} color={colors.text} />
        </Pressable>
      ) : undefined}
    >
      <Segmented<Tab>
        options={[
          { value: 'creer', label: 'Nouvelle fiche' },
          { value: 'fiches', label: 'Mes fiches', count: fiches.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      <Slide id={tab} dir={tab === 'fiches' ? 1 : -1}>
      {tab === 'fiches' ? <History fiches={fiches} onCreate={() => setTab('creer')} />
        : key === undefined ? null
        : !key ? <Setup />
        : busy ? <Generating count={files.length} review={reviewing} />
        : (
          <>
            <SectionTitle>Ton cours</SectionTitle>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SourceBtn icon="camera" label="Photo" onPress={() => addPhotos(true)} delay={0} />
              <SourceBtn icon="image" label="Galerie" onPress={() => addPhotos(false)} delay={50} />
              <SourceBtn icon="file" label="PDF" onPress={addPdf} delay={100} />
              <SourceBtn icon="text" label="Texte" active={showText} onPress={() => { animateLayout(); setShowText((v) => !v); }} delay={150} />
            </View>

            {preparing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
                <ActivityIndicator color={colors.muted} />
                <Txt variant="callout" muted>Préparation des photos…</Txt>
              </View>
            ) : null}
            {files.length ? (
              <FadeIn>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
                  {files.map((f, i) => (
                    <View key={`${f.kind}${i}`} style={styles.thumb}>
                      {f.kind === 'image' && f.uri ? (
                        <Image source={{ uri: f.uri }} style={StyleSheet.absoluteFill} />
                      ) : (
                        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 6, backgroundColor: alpha(colors.bad, 0.12) }]}>
                          <Icon name="file" color={colors.bad} size={24} />
                          <Txt variant="caption" numberOfLines={2} style={{ textAlign: 'center', fontSize: 10, marginTop: 4 }}>
                            {f.name}
                          </Txt>
                        </View>
                      )}
                      <Pressable
                        hitSlop={8}
                        onPress={() => { animateLayout(); setSources((s) => s.filter((x) => x !== f)); }}
                        style={styles.remove}
                      >
                        <Icon name="close" size={11} color="#fff" strokeWidth={3} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </FadeIn>
            ) : null}

            {showText ? (
              <FadeIn>
                <Input
                  value={text}
                  onChangeText={setText}
                  multiline
                  textAlignVertical="top"
                  placeholder="Colle ou écris ton cours ici…"
                  placeholderTextColor={colors.faint}
                  style={styles.input}
                />
              </FadeIn>
            ) : null}

            {!files.length && !showText ? (
              <Txt variant="callout" muted style={{ marginTop: 12 }}>
                Prends tes pages de cahier en photo (jusqu'à 12), importe un PDF ou colle le texte de ta leçon.
              </Txt>
            ) : null}

            <SectionTitle>Matière</SectionTitle>
            <Chips
              options={[{ value: '', label: 'Automatique' }, ...subjects.map((s) => ({ value: s, label: s }))]}
              value={subject}
              onChange={setSubject}
            />

            <SectionTitle>Longueur</SectionTitle>
            <Segmented<Level>
              options={[
                { value: 'courte', label: "L'essentiel" },
                { value: 'complete', label: 'Complète' },
              ]}
              value={level}
              onChange={setLevel}
            />

            {error ? (
              <FadeIn>
                <View style={[styles.error]}>
                  <Icon name="alert" color={colors.bad} size={16} />
                  <Txt variant="callout" color={colors.bad} style={{ flex: 1 }}>{error}</Txt>
                </View>
              </FadeIn>
            ) : null}

            <Button
              label="Rédiger la fiche"
              disabled={!ready || preparing}
              onPress={create}
              style={{ marginTop: 22 }}
            />
            <Txt variant="caption" color={colors.faint} style={{ textAlign: 'center', marginTop: 10, fontWeight: '400' }}>
              Le cours est envoyé à Gemini (Google). Relis la fiche avec ton cours.
            </Txt>
          </>
        )}
      </Slide>
    </Screen>
  );
}

function SourceBtn({ icon, label, onPress, active, delay }: {
  icon: IconName; label: string; onPress: () => void; active?: boolean; delay: number;
}) {
  const { accent } = useSession();
  return (
    <FadeIn delay={delay} style={{ flex: 1 }}>
      <PressScale onPress={onPress} scaleTo={0.96} style={[styles.source, active && { borderColor: accent }]}>
        <Icon name={icon} color={active ? accent : colors.text} size={24} strokeWidth={1.8} />
        <Txt variant="caption" weight="500" color={active ? accent : colors.text} style={{ marginTop: 6 }}>{label}</Txt>
      </PressScale>
    </FadeIn>
  );
}

/** Garde l'écran allumé : un iPhone qui se verrouille coupe la connexion. */
function KeepAwake() {
  useEffect(() => {
    activateKeepAwakeAsync('oris-fiche').catch(() => {});
    return () => { deactivateKeepAwake('oris-fiche').catch(() => {}); };
  }, []);
  return null;
}

/** Attente pendant la rédaction : barre qui avance (sans jamais finir seule) et étape en cours. */
function Generating({ count, review }: { count: number; review: boolean }) {
  const { accent } = useSession();
  const steps = [
    count > 1 ? `Lecture de tes ${count} documents` : 'Lecture de ton cours',
    'Repérage des notions importantes',
    'Rédaction des parties',
    'Écriture des définitions',
    'Création des cartes, du quiz et des questions de contrôle',
  ];
  const [step, setStep] = useState(0);
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    // Rapide au début puis de plus en plus lent : la barre reste crédible même si Gemini met du temps.
    Animated.timing(bar, { toValue: review ? 0.96 : 0.68, duration: review ? 30000 : 40000, easing: Easing.out(Easing.exp), useNativeDriver: false }).start();
  }, [bar, review]);
  useEffect(() => {
    const t = setInterval(() => {
      Animated.timing(fade, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
        setStep((s) => Math.min(s + 1, steps.length - 1));
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      });
    }, 4000);
    return () => clearInterval(t);
  }, [fade, steps.length]);
  return (
    <View style={{ paddingVertical: 64, paddingHorizontal: 12 }}>
      <KeepAwake />
      <Txt variant="headline">Rédaction de ta fiche</Txt>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surface2, marginTop: 14, overflow: 'hidden' }}>
        <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: accent, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
      <Animated.View style={{ opacity: fade }}>
        <Txt variant="callout" muted style={{ marginTop: 10 }}>{review ? 'Relecture : comparaison avec ton cours' : steps[step]}…</Txt>
      </Animated.View>
      <Txt variant="caption" color={colors.faint} style={{ marginTop: 22 }}>Oris rédige la fiche, puis la relit. Ça peut prendre une ou deux minutes : reste sur cet écran, sans quitter l'app.</Txt>
    </View>
  );
}

/** Première utilisation : explique comment obtenir la clé Gemini gratuite. */
function Setup() {
  return (
    <View style={{ marginTop: 22 }}>
      <Txt variant="title">Écris tes fiches à partir de ton cours</Txt>
      <Txt variant="callout" muted style={{ marginTop: 6, lineHeight: 21 }}>
        Oris envoie ton cours à Gemini, le service gratuit de Google, qui rédige la fiche.
        Pour l'activer, il faut une clé Gemini gratuite. Ça prend une minute.
      </Txt>
      <Card padded={false} style={{ marginTop: 20 }}>
        {[
          ['camera', 'Photo, PDF ou texte', 'Ton cahier en photo, un PDF ou le texte de la leçon.'],
          ['list', 'Une fiche structurée', 'Résumé, parties, définitions, tableaux, méthodes.'],
          ['cards', 'De quoi réviser', 'Cartes, quiz et questions de contrôle corrigées.'],
          ['clock', 'Un historique', 'Toutes tes fiches restent dans « Mes fiches ».'],
        ].map(([icon, title, text], i) => (
          <View key={title}>
            {i ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginLeft: 56 }} /> : null}
            <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center' }}>
              <Icon name={icon as IconName} color={colors.muted} size={22} />
              <View style={{ flex: 1 }}>
                <Txt variant="body">{title}</Txt>
                <Txt variant="caption" muted style={{ marginTop: 1 }}>{text}</Txt>
              </View>
            </View>
          </View>
        ))}
      </Card>
      <Button label="Ajouter ma clé Gemini" onPress={() => router.push('/gemini')} style={{ marginTop: 20 }} />
    </View>
  );
}

/** Onglet « Mes fiches » : recherche + filtre par matière. */
function History({ fiches, onCreate }: { fiches: GeneratedFiche[]; onCreate: () => void }) {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const subjects = useMemo(() => [...new Set(fiches.map((f) => f.subject).filter(Boolean))].sort(), [fiches]);
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = fiches.filter((f) => {
    if (subject && f.subject !== subject) return false;
    if (!q.trim()) return true;
    const hay = norm([f.title, f.subject, f.summary, ...f.sections.map((s) => s.title), ...f.definitions.map((d) => d.term)].join(' '));
    return norm(q).split(/\s+/).every((w) => hay.includes(w));
  });

  if (!fiches.length) {
    return (
      <View style={{ marginTop: 18 }}>
        <Empty icon="book" title="Aucune fiche pour l'instant" text="Tes fiches de révision apparaîtront ici." />
        <Button label="Créer ma première fiche" icon="plus" onPress={onCreate} style={{ marginTop: 14 }} />
      </View>
    );
  }

  return (
    <>
      <View style={styles.search}>
        <Icon name="search" color={colors.muted} size={17} />
        <Input
          value={q}
          onChangeText={(t) => { animateLayout(160); setQ(t); }}
          placeholder="Rechercher une fiche, une notion…"
          returnKeyType="done"
          placeholderTextColor={colors.faint}
          style={{ flex: 1, color: colors.text, fontSize: 15, paddingVertical: 0 }}
          clearButtonMode="while-editing"
        />
      </View>
      {subjects.length > 1 ? (
        <View style={{ marginTop: 12 }}>
          <Chips options={[{ value: '', label: 'Toutes' }, ...subjects.map((s) => ({ value: s, label: s }))]} value={subject} onChange={(v) => { animateLayout(); setSubject(v); }} />
        </View>
      ) : null}
      <View style={{ gap: 10, marginTop: 14 }}>
        {list.length === 0 ? <Empty icon="search" title="Aucun résultat" text="Essaie un autre mot." /> : list.map((f, i) => {
          const c = hashColor(f.subject || 'Perso');
          return (
            <FadeIn key={f.id} delay={Math.min(i, 8) * 45}>
              <Card onPress={() => router.push({ pathname: '/fiche/[id]', params: { id: f.id } })}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
                  <Txt variant="caption" weight="600" color={c} style={{ flex: 1 }} numberOfLines={1}>{f.subject || 'Perso'}</Txt>
                  <Txt variant="caption" color={colors.faint}>{relativeDay(new Date(f.createdAt))}</Txt>
                </View>
                <Txt variant="headline" style={{ marginTop: 6 }} numberOfLines={2}>{f.title}</Txt>
                {f.summary ? <Txt variant="callout" muted numberOfLines={2} style={{ marginTop: 4 }}>{f.summary}</Txt> : null}
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
                  <Meta icon={f.source === 'pdf' ? 'file' : f.source === 'texte' ? 'text' : 'camera'} label={sourceLabel(f.source)} />
                  <Meta icon="cards" label={`${f.cards.length} carte${f.cards.length > 1 ? 's' : ''}`} />
                </View>
              </Card>
            </FadeIn>
          );
        })}
      </View>
    </>
  );
}

function Meta({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name={icon} color={colors.faint} size={13} />
      <Txt variant="caption" color={colors.faint}>{label}</Txt>
    </View>
  );
}

function sourceLabel(s: GeneratedFiche['source']) {
  return s === 'pdf' ? 'PDF' : s === 'texte' ? 'Texte' : s === 'mixte' ? 'Plusieurs sources' : 'Photos';
}

const styles = StyleSheet.create({
  roundBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  source: {
    alignItems: 'center', paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.surface,
  },
  sourceIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 76, height: 100, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface2 },
  remove: {
    position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: '#000000aa',
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    color: colors.text, fontSize: 17, lineHeight: 23, minHeight: 180, marginTop: 12, padding: 14,
    backgroundColor: colors.surface, borderRadius: radius.md,
  },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 18, padding: 12, borderRadius: radius.md, backgroundColor: alpha(colors.bad, 0.1) },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 10, marginTop: 16,
    borderRadius: 10, backgroundColor: colors.surface2,
  },
});
