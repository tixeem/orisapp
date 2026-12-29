import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { PressScale } from '../components/motion';
import { Toggle } from '../components/Toggle';
import { Card, Divider, Input, Note, Row, SectionTitle, Sheet, Txt } from '../components/ui';
import { useOris } from '../store/oris';
import { AccentName, ACCENT_LABELS, ACCENTS, alpha, colors, radius, textOn } from '../theme';
import { NATURAL, phoneVoices, preview, Speaker, VoiceInfo } from '../utils/voice';

export default function Reglages() {
  const { settings, update, accent, memories, geminiKey, setGeminiKey } = useOris();
  const [phone, setPhone] = useState<VoiceInfo[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const speaker = useRef<Speaker | null>(null);

  useEffect(() => {
    let on = true;
    phoneVoices().then((v) => { if (on) setPhone(v); });
    return () => {
      on = false;
      speaker.current?.stop();
    };
  }, []);

  async function choose(v: VoiceInfo) {
    update({ voice: v.id });
    setProblem(null);
    speaker.current?.stop();
    const sp: Speaker = new Speaker({ voice: v.id, key: geminiKey, onStart: () => { if (speaker.current === sp) setLoading(null); } });
    speaker.current = sp;
    setLoading(v.id);
    try {
      await preview(v.id, geminiKey, sp);
    } catch (e) {
      if (speaker.current === sp) setProblem(e instanceof Error ? e.message : 'Extrait indisponible.');
    }
    if (speaker.current === sp) setLoading(null);
  }

  return (
    <Sheet title="Réglages" onClose={() => router.back()}>
      <Input
        value={settings.nom} onChangeText={(nom) => update({ nom })} placeholder="Ton prénom" accessibilityLabel="Ton prénom"
        autoCorrect={false} maxLength={30} returnKeyType="done" style={styles.name}
      />

      <SectionTitle>Réflexion</SectionTitle>
      <View style={styles.modes}>
        {([
          ['rapide', 'bolt', 'Rapide', 'Répond presque tout de suite'],
          ['reflechi', 'memory', 'Réfléchi', 'Plus lent, pour les questions difficiles'],
        ] as const).map(([mode, icon, label, detail]) => {
          const on = settings.mode === mode;
          return (
            <PressScale
              key={mode} onPress={() => update({ mode })} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={[styles.mode, on && { backgroundColor: alpha(accent, 0.18), borderColor: accent }]}
            >
              <Icon name={icon} size={22} color={on ? accent : colors.muted} weight="semibold" />
              <Txt variant="headline" style={{ marginTop: 10 }}>{label}</Txt>
              <Txt variant="caption" muted style={{ marginTop: 2, lineHeight: 17 }}>{detail}</Txt>
            </PressScale>
          );
        })}
      </View>

      <SectionTitle>Conversation</SectionTitle>
      <Card>
        <Row icon="speaker" color={accent} label="Réponses à voix haute" right={<Toggle value={settings.parler} onChange={(parler) => update({ parler })} color={accent} />} />
        <Divider inset={58} />
        <Row
          icon="hands" color={accent} label="Mains libres" detail="Oris réécoute tout seul après avoir répondu."
          right={<Toggle value={settings.mainsLibres && settings.parler} disabled={!settings.parler} onChange={(mainsLibres) => update({ mainsLibres })} color={accent} />}
        />
        <Divider inset={58} />
        <Row icon="memory" color={accent} label="Mémoire" value={String(memories.length)} onPress={() => router.push('/memoire')} />
      </Card>

      <SectionTitle>Voix naturelles</SectionTitle>
      <View style={styles.voices}>
        {NATURAL.map((v) => {
          const on = settings.voice === v.id;
          return (
            <PressScale
              key={v.id} onPress={() => { void choose(v); }} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`Voix ${v.name}, ${v.detail}`} style={[styles.voice, on && { backgroundColor: alpha(accent, 0.18), borderColor: accent }]}
            >
              <View style={{ flex: 1 }}>
                <Txt weight="600">{v.name}</Txt>
                <Txt variant="caption" muted style={{ marginTop: 1 }}>{v.detail}</Txt>
              </View>
              {loading === v.id ? <ActivityIndicator color={accent} /> : on ? <Icon name="check" size={17} color={accent} weight="bold" /> : null}
            </PressScale>
          );
        })}
      </View>
      {problem ? <Note>{problem}</Note> : null}
      <Note>Appuie sur une voix pour l&apos;écouter. Google limite leur nombre d&apos;utilisations gratuites : au-delà, Oris prend une voix de l&apos;appareil.</Note>

      {phone.length ? (
        <>
          <SectionTitle>Voix de l&apos;appareil</SectionTitle>
          <Card>
            {phone.slice(0, 8).map((v, i) => (
              <View key={v.id}>
                {i ? <Divider /> : null}
                <Row label={v.name} detail={v.detail} onPress={() => { void choose(v); }} right={settings.voice === v.id ? <Icon name="check" color={accent} size={18} weight="bold" /> : <View />} />
              </View>
            ))}
          </Card>
          <Note>Elles répondent un peu plus vite, sans limite, mais sonnent moins naturel.</Note>
        </>
      ) : null}

      <SectionTitle>Couleur</SectionTitle>
      <Card style={styles.accents}>
        {(Object.keys(ACCENTS) as AccentName[]).map((a) => (
          <Pressable
            key={a} onPress={() => update({ accent: a })} hitSlop={6} accessibilityRole="button" accessibilityLabel={ACCENT_LABELS[a]}
            accessibilityState={{ selected: settings.accent === a }} style={[styles.dot, { backgroundColor: ACCENTS[a] }]}
          >
            {settings.accent === a ? <Icon name="check" size={17} weight="bold" color={textOn(ACCENTS[a])} /> : null}
          </Pressable>
        ))}
      </Card>

      <SectionTitle>Gemini</SectionTitle>
      <Card>
        <Row icon="key" color={accent} label="Clé Gemini" value={geminiKey ? 'Enregistrée' : 'Absente'} onPress={() => router.push('/cle')} />
        <Divider inset={58} />
        <Row
          icon="logout" color={colors.bad} label="Retirer la clé de cet appareil" right={<View />}
          onPress={() => Alert.alert('Retirer la clé ?', 'Oris ne pourra plus répondre tant que tu n’en remets pas une.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Retirer', style: 'destructive', onPress: () => { void setGeminiKey(null).then(() => { router.dismissAll(); router.replace('/bienvenue'); }); } },
          ])}
        />
      </Card>
      <Txt variant="caption" color={colors.faint} style={{ textAlign: 'center', marginTop: 24 }}>Oris Assistant 1.1</Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  name: { height: 52, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.text, fontSize: 17, marginTop: 8 },
  modes: { flexDirection: 'row', gap: 10 },
  mode: { flex: 1, padding: 16, minHeight: 124, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.surface },
  voices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  voice: {
    flexGrow: 1, flexBasis: '46%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 15, height: 62, borderRadius: 16,
    backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.surface,
  },
  accents: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
