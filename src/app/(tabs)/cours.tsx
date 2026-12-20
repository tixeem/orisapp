import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GeminiError, generateFiche } from '../../api/gemini';
import type { CoursSource, GeneratedFiche } from '../../api/types';
import { Icon, IconName } from '../../components/Icon';
import { FadeIn, PressScale } from '../../components/motion';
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

export default function Cours() {
  const { student, api, accent } = useSession();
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
  const ready = files.length > 0 || text.trim().length > 20;

  async function addPhotos(camera: boolean) {
    setError(null);
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };
    let r: ImagePicker.ImagePickerResult;
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError("Autorise l'appareil photo dans les réglages de l'iPhone pour photographier ton cours.");
      r = await ImagePicker.launchCameraAsync(opts);
    } else {
      r = await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: 10, orderedSelection: true });
    }
    if (r.canceled) return;
    const imgs = r.assets
      .filter((a) => a.base64)
      .map<CoursSource>((a, i) => ({
        kind: 'image',
        mimeType: a.mimeType ?? 'image/jpeg',
        base64: a.base64!,
        name: a.fileName ?? `Photo ${files.length + i + 1}`,
        uri: a.uri,
      }));
    setSources((s) => [...s, ...imgs].slice(0, 12));
  }

  async function addPdf() {
    setError(null);
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, base64: true });
    if (r.canceled) return;
    const a = r.assets[0];
    if (a.size && a.size > MAX_BYTES) return setError('Ce PDF est trop lourd (15 Mo maximum).');
    try {
      const data = a.base64 ?? (a.uri.startsWith('data:') ? a.uri : await new File(a.uri).base64());
      setSources((s) => [...s, { kind: 'pdf', mimeType: 'application/pdf', base64: data.replace(/^data:[^,]*,/, ''), name: a.name }]);
    } catch {
      setError("Impossible de lire ce PDF. Réessaie depuis l'app Fichiers.");
    }
  }

  async function create() {
    if (!key || !student || !ready) return;
    setBusy(true);
    setError(null);
    try {
      const all: CoursSource[] = [...files, ...(text.trim() ? [{ kind: 'text' as const, text: text.trim() }] : [])];
      const kinds = new Set(all.map((s) => (s.kind === 'image' ? 'photo' : s.kind === 'pdf' ? 'pdf' : 'texte')));
      const r = await generateFiche(key, all, { subject: subject || undefined, level, classe: student.classe });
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
      title="Oris cours"
      subtitle="Ton cours devient une fiche de révision"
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

      {tab === 'fiches' ? <History fiches={fiches} onCreate={() => setTab('creer')} />
        : key === undefined ? null
        : !key ? <Setup accent={accent} />
        : busy ? <Generating accent={accent} count={files.length} />
        : (
          <>
            <SectionTitle>1 · Ajoute ton cours</SectionTitle>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SourceBtn icon="camera" label="Photo" onPress={() => addPhotos(true)} delay={0} />
              <SourceBtn icon="image" label="Galerie" onPress={() => addPhotos(false)} delay={50} />
              <SourceBtn icon="file" label="PDF" onPress={addPdf} delay={100} />
              <SourceBtn icon="text" label="Texte" active={showText} onPress={() => setShowText((v) => !v)} delay={150} />
            </View>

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
                        onPress={() => setSources((s) => s.filter((x) => x !== f))}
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

            <SectionTitle>2 · Matière</SectionTitle>
            <Chips
              options={[{ value: '', label: 'Automatique' }, ...subjects.map((s) => ({ value: s, label: s }))]}
              value={subject}
              onChange={setSubject}
            />

            <SectionTitle>3 · Type de fiche</SectionTitle>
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
              label="Rédiger ma fiche"
              icon="sparkles"
              disabled={!ready}
              onPress={create}
              style={{ marginTop: 22 }}
            />
            <Txt variant="caption" color={colors.faint} style={{ textAlign: 'center', marginTop: 10, fontWeight: '400' }}>
              Ton cours est envoyé à Gemini (Google) pour rédiger la fiche. Vérifie toujours le résultat.
            </Txt>
          </>
        )}
    </Screen>
  );
}

function SourceBtn({ icon, label, onPress, active, delay }: {
  icon: IconName; label: string; onPress: () => void; active?: boolean; delay: number;
}) {
  const { accent } = useSession();
  return (
    <FadeIn delay={delay} style={{ flex: 1 }}>
      <PressScale onPress={onPress} style={[styles.source, active && { borderColor: accent, backgroundColor: alpha(accent, 0.14) }]}>
        <View style={[styles.sourceIcon, { backgroundColor: alpha(accent, 0.16) }]}>
          <Icon name={icon} color={accent} size={20} />
        </View>
        <Txt variant="caption" weight="600" style={{ marginTop: 8 }}>{label}</Txt>
      </PressScale>
    </FadeIn>
  );
}

/** Écran d'attente animé pendant que Gemini rédige. */
function Generating({ accent, count }: { accent: string; count: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const steps = [
    count ? `Lecture de ${count > 1 ? `tes ${count} documents` : 'ton document'}…` : 'Lecture de ton cours…',
    'Repérage des notions importantes…',
    'Rédaction des parties…',
    'Écriture des définitions…',
    'Création des cartes de révision…',
    'Dernières vérifications…',
  ];
  const [step, setStep] = useState(0);
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start();
    b.start();
    const t = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 3200);
    return () => {
      a.stop();
      b.stop();
      clearInterval(t);
    };
  }, [spin, pulse, steps.length]);
  return (
    <FadeIn style={{ alignItems: 'center', paddingVertical: 60 }}>
      <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }}>
        <LinearGradient colors={[accent, alpha(accent, 0.4)]} style={styles.orb}>
          <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Icon name="sparkles" color="#fff" size={40} />
          </Animated.View>
        </LinearGradient>
      </Animated.View>
      <Txt variant="title" style={{ marginTop: 26 }}>Rédaction en cours</Txt>
      <FadeIn key={step} distance={6}>
        <Txt variant="callout" muted style={{ marginTop: 6 }}>{steps[step]}</Txt>
      </FadeIn>
      <Txt variant="caption" color={colors.faint} style={{ marginTop: 18, fontWeight: '400' }}>Ça prend en général 10 à 30 secondes.</Txt>
    </FadeIn>
  );
}

/** Première utilisation : explique comment obtenir la clé Gemini gratuite. */
function Setup({ accent }: { accent: string }) {
  return (
    <FadeIn delay={60}>
      <LinearGradient colors={[accent, alpha(accent, 0.5), '#1B1F3D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Icon name="sparkles" color="#fff" size={26} />
        <Txt variant="title" color="#fff" style={{ marginTop: 12 }}>Active Oris cours</Txt>
        <Txt variant="callout" color="#ffffffdd" style={{ marginTop: 6, lineHeight: 20 }}>
          Oris utilise Gemini, l'IA gratuite de Google, pour transformer tes photos, PDF ou textes de cours en fiches de révision.
          Il te faut juste une clé gratuite, ça prend une minute.
        </Txt>
        <Button label="Connecter Gemini" icon="key" variant="secondary" onPress={() => router.push('/gemini')} style={{ marginTop: 18, backgroundColor: '#ffffff2e' }} />
      </LinearGradient>
      {[
        ['camera', 'Photo, PDF ou texte', 'Prends ton cahier en photo, importe un PDF ou colle ton cours.'],
        ['sparkles', 'Fiche rédigée pour toi', "Résumé, parties, définitions, formules, dates et l'essentiel à retenir."],
        ['cards', 'Cartes de révision', 'Chaque fiche crée des cartes pour réviser et voir ce que tu sais.'],
        ['clock', 'Retrouve tout', 'Toutes tes fiches restent rangées dans « Mes fiches ».'],
      ].map(([icon, title, text], i) => (
        <FadeIn key={title} delay={140 + i * 60}>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 18 }}>
            <View style={[styles.sourceIcon, { backgroundColor: alpha(accent, 0.16) }]}>
              <Icon name={icon as IconName} color={accent} size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="headline">{title}</Txt>
              <Txt variant="callout" muted style={{ marginTop: 2 }}>{text}</Txt>
            </View>
          </View>
        </FadeIn>
      ))}
    </FadeIn>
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
          onChangeText={setQ}
          placeholder="Rechercher une fiche, une notion…"
          returnKeyType="done"
          placeholderTextColor={colors.faint}
          style={{ flex: 1, color: colors.text, fontSize: 15, paddingVertical: 0 }}
          clearButtonMode="while-editing"
        />
      </View>
      {subjects.length > 1 ? (
        <View style={{ marginTop: 12 }}>
          <Chips options={[{ value: '', label: 'Toutes' }, ...subjects.map((s) => ({ value: s, label: s }))]} value={subject} onChange={setSubject} />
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
                  <Txt variant="caption" weight="700" color={c} style={{ flex: 1 }} numberOfLines={1}>{(f.subject || 'Perso').toUpperCase()}</Txt>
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
    alignItems: 'center', paddingVertical: 14, borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  sourceIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 76, height: 100, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface2 },
  remove: {
    position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: '#000000aa',
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    color: colors.text, fontSize: 15, lineHeight: 21, minHeight: 180, marginTop: 14, padding: 14,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 18, padding: 12, borderRadius: radius.md, backgroundColor: alpha(colors.bad, 0.1) },
  orb: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: 22, padding: 20, marginTop: 18 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, marginTop: 18,
    borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
});
