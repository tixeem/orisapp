import { Redirect, router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bubble } from '../components/Bubble';
import { GlassButton } from '../components/Glass';
import { Icon } from '../components/Icon';
import { animateLayout, FadeIn, PressScale } from '../components/motion';
import { Orb, orbLabel } from '../components/Orb';
import { Input, Txt } from '../components/ui';
import { Phase, useAssistant } from '../hooks/useAssistant';
import { useOris } from '../store/oris';
import { colors, textOn } from '../theme';
import { greeting } from '../utils/text';

const STATUS: Record<Phase, string> = {
  repos: 'Appuie pour parler', ecoute: "Je t'écoute", reflexion: 'Je réfléchis', parole: 'Appuie pour me couper',
};

const IDEAS = ['Quel temps demain à Paris ?', 'Rappelle-moi de sortir les poubelles à 20 h', 'Quoi de neuf dans le monde ?'];

export default function Oris() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { accent, settings, messages, geminiKey } = useOris();
  const { phase, hint, volume, tap, send, retry, cancel } = useAssistant();
  const [text, setText] = useState('');
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const empty = !messages.length;
  const big = Math.min(width * 0.84, height * 0.4, 400);
  const orb = empty ? big : Math.min(168, height * 0.21);

  const count = messages.length;
  const wasEmpty = useRef(empty);
  if (wasEmpty.current !== empty) {
    wasEmpty.current = empty;
    animateLayout(380);
  }
  const toEnd = useCallback(() => list.current?.scrollToEnd({ animated: true }), []);
  useEffect(() => {
    const t = setTimeout(toEnd, 60);
    return () => clearTimeout(t);
  }, [count, toEnd]);

  function submit() {
    if (!text.trim()) return;
    void send(text);
    setText('');
  }

  const onRetry = useCallback((id: string) => { void retry(id); }, [retry]);

  // Réglages, mémoire : on coupe la parole et le micro avant de changer d'écran.
  function open(path: '/reglages' | '/memoire') {
    void cancel();
    router.push(path);
  }

  if (!geminiKey) return <Redirect href="/bienvenue" />;

  const orbButton = (
    <PressScale onPress={tap} scaleTo={0.95} haptic={false} accessibilityRole="button" accessibilityLabel={orbLabel(phase)} style={{ alignSelf: 'center' }}>
      <Orb size={orb} phase={phase} volume={volume} color={accent} />
    </PressScale>
  );
  const status = <Txt variant="callout" muted style={{ textAlign: 'center' }}>{hint ?? STATUS[phase]}</Txt>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <GlassButton label="Mémoire" onPress={() => open('/memoire')}><Icon name="memory" size={19} /></GlassButton>
        <GlassButton label="Réglages" onPress={() => open('/reglages')}><Icon name="settings" size={19} /></GlassButton>
      </View>

      {empty ? (
        <ScrollView contentContainerStyle={styles.home} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {orbButton}
          <FadeIn style={{ alignItems: 'center' }}>
            <Txt variant="largeTitle" style={{ textAlign: 'center' }}>{`${greeting(new Date())}${settings.nom.trim() ? ` ${settings.nom.trim()}` : ''}`}</Txt>
            <View style={{ marginTop: 6 }}>{status}</View>
            <View style={{ gap: 8, marginTop: 28, alignItems: 'center' }}>
              {IDEAS.map((i) => (
                <PressScale key={i} onPress={() => { void send(i); }} accessibilityRole="button" style={styles.idea}>
                  <Txt variant="callout">{i}</Txt>
                </PressScale>
              ))}
            </View>
          </FadeIn>
        </ScrollView>
      ) : (
        <>
          <View style={{ marginTop: -34, paddingBottom: 10 }}>
            {orbButton}
            {status}
          </View>
          <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={styles.list} onContentSizeChange={toEnd} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            {messages.map((m) => <Bubble key={m.id} m={m} accent={accent} onRetry={onRetry} />)}
          </ScrollView>
        </>
      )}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.field}>
          <Input
            value={text} onChangeText={setText} placeholder="Écris à Oris" accessibilityLabel="Message" multiline
            maxLength={4000} style={styles.input}
          />
          {text.trim() ? (
            <PressScale onPress={submit} accessibilityRole="button" accessibilityLabel="Envoyer" style={[styles.send, { backgroundColor: accent }]}>
              <Icon name="arrowUp" size={19} strokeWidth={2.6} color={textOn(accent)} />
            </PressScale>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, zIndex: 2 },
  home: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 20 },
  idea: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.surface },
  list: { padding: 20, paddingTop: 10, gap: 18, width: '100%', maxWidth: 680, alignSelf: 'center' },
  composer: { paddingHorizontal: 14, paddingTop: 8, width: '100%', maxWidth: 680, alignSelf: 'center' },
  field: {
    flexDirection: 'row', alignItems: 'flex-end', minHeight: 48, borderRadius: 24, backgroundColor: colors.surface,
    paddingLeft: 18, paddingRight: 6, paddingVertical: 6,
  },
  input: { flex: 1, color: colors.text, fontSize: 17, maxHeight: 120, paddingTop: 7, paddingBottom: 7 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
});
