import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Toggle } from '../components/Toggle';
import { Card, Divider, Input, Note, Row, SectionTitle, Sheet, Txt } from '../components/ui';
import { useOris } from '../store/oris';
import { AccentName, ACCENT_LABELS, ACCENTS, colors, radius, textOn } from '../theme';
import { frenchVoices, say, shutUp, VoiceInfo } from '../utils/voice';

export default function Reglages() {
  const { settings, update, accent, memories, geminiKey, setGeminiKey, messages, clearMessages } = useOris();
  const [voices, setVoices] = useState<VoiceInfo[]>([]);

  useEffect(() => {
    let on = true;
    frenchVoices().then((v) => { if (on) setVoices(v); });
    return () => {
      on = false;
      void shutUp();
    };
  }, []);

  async function choose(v: VoiceInfo) {
    update({ voix: v.id });
    await shutUp();
    void say(`${settings.nom ? `Bonjour ${settings.nom}. ` : ''}Voilà à quoi ressemble ma voix.`, v.id);
  }

  return (
    <Sheet title="Réglages" onClose={() => router.back()}>
      <Input
        value={settings.nom} onChangeText={(nom) => update({ nom })} placeholder="Ton prénom" accessibilityLabel="Ton prénom"
        autoCorrect={false} maxLength={30} returnKeyType="done" style={styles.name}
      />

      <SectionTitle>Conversation</SectionTitle>
      <Card>
        <Row icon="speaker" color={accent} label="Réponses à voix haute" right={<Toggle value={settings.parler} onChange={(parler) => update({ parler })} color={accent} />} />
        <Divider inset={58} />
        <Row
          icon="mic" color={accent} label="Mains libres" detail="Oris réécoute tout seul après avoir répondu."
          right={<Toggle value={settings.mainsLibres && settings.parler} disabled={!settings.parler} onChange={(mainsLibres) => update({ mainsLibres })} color={accent} />}
        />
        <Divider inset={58} />
        <Row icon="memory" color={accent} label="Mémoire" value={String(memories.length)} onPress={() => router.push('/memoire')} />
      </Card>

      <SectionTitle>Couleur</SectionTitle>
      <Card style={styles.accents}>
        {(Object.keys(ACCENTS) as AccentName[]).map((a) => (
          <Pressable
            key={a} onPress={() => update({ accent: a })} hitSlop={6} accessibilityRole="button" accessibilityLabel={ACCENT_LABELS[a]}
            accessibilityState={{ selected: settings.accent === a }} style={[styles.dot, { backgroundColor: ACCENTS[a] }]}
          >
            {settings.accent === a ? <Icon name="check" size={18} strokeWidth={3} color={textOn(ACCENTS[a])} /> : null}
          </Pressable>
        ))}
      </Card>

      {voices.length ? (
        <>
          <SectionTitle>Voix</SectionTitle>
          <Card>
            {voices.slice(0, 12).map((v, i) => (
              <View key={v.id}>
                {i ? <Divider /> : null}
                <Row
                  label={v.name} detail={[v.enhanced ? 'Haute qualité' : null, v.region === 'CA' ? 'Québec' : null].filter(Boolean).join(' · ') || undefined}
                  onPress={() => choose(v)}
                  right={(settings.voix ?? voices[0].id) === v.id ? <Icon name="check" color={accent} size={20} strokeWidth={2.6} /> : <View />}
                />
              </View>
            ))}
          </Card>
          <Note>Pour une voix plus naturelle, télécharge-en une dans les réglages d&apos;accessibilité de l&apos;iPhone, puis reviens ici.</Note>
        </>
      ) : null}

      <SectionTitle>Gemini</SectionTitle>
      <Card>
        <Row icon="key" color={accent} label="Clé Gemini" value={geminiKey ? 'Enregistrée' : 'Absente'} onPress={() => router.push('/cle')} />
      </Card>

      <Card style={{ marginTop: 26 }}>
        <Row
          icon="trash" color={colors.bad} label="Effacer la conversation" right={<View />}
          onPress={messages.length ? () => Alert.alert('Effacer la conversation ?', 'La mémoire d’Oris est conservée.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Effacer', style: 'destructive', onPress: clearMessages },
          ]) : undefined}
        />
        <Divider inset={58} />
        <Row
          icon="logout" color={colors.bad} label="Retirer la clé de ce téléphone" right={<View />}
          onPress={() => Alert.alert('Retirer la clé ?', 'Oris ne pourra plus répondre tant que tu n’en remets pas une.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Retirer', style: 'destructive', onPress: () => { void setGeminiKey(null).then(() => { router.dismissAll(); router.replace('/bienvenue'); }); } },
          ])}
        />
      </Card>
      <Txt variant="caption" color={colors.faint} style={{ textAlign: 'center', marginTop: 24 }}>Oris Assistant 1.0</Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  name: { height: 52, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.text, fontSize: 17, marginTop: 8 },
  accents: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
