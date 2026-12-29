import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bubble, Dots, Draft } from '../components/Bubble';
import { GlassButton } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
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

/** `ask` part tout de suite, `start` commence la phrase à ta place. */
const QUICK: { icon: IconName; color: string; label: string; ask?: string; start?: string }[] = [
  { icon: 'weather', color: '#4FB7FF', label: 'La météo', ask: 'Quel temps fait-il chez moi ?' },
  { icon: 'bell', color: '#FF9F0A', label: 'Un rappel', start: 'Rappelle-moi de ' },
  { icon: 'news', color: '#FF6B74', label: 'Les actus', ask: 'Quelles sont les actus importantes du jour ?' },
  { icon: 'music', color: '#30D158', label: 'De la musique', ask: 'Ouvre Spotify.' },
];

export default function Oris() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { accent, settings, messages, geminiKey, clearMessages } = useOris();
  const { phase, hint, draft, volume, tap, send, retry, replay, cancel } = useAssistant();
  const [text, setText] = useState('');
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);

  const wide = width >= 900 && width > height;
  const empty = !messages.length && !draft;
  const active = phase !== 'repos';
  const name = settings.nom.trim();

  // Le bas de l'écran change de forme quand l'échange commence ou se termine.
  const shape = `${empty}|${active}`;
  const [seen, setSeen] = useState(shape);
  if (seen !== shape) {
    setSeen(shape);
    animateLayout(300);
  }

  // On suit la réponse, sauf si tu es remonté relire quelque chose.
  const follow = useRef(true);
  const toEnd = useCallback(() => { if (follow.current) list.current?.scrollToEnd({ animated: true }); }, []);
  const count = messages.length;
  useEffect(() => {
    follow.current = true;
    const t = setTimeout(toEnd, 60);
    return () => clearTimeout(t);
  }, [count, active, toEnd]);

  function submit() {
    if (!text.trim()) return;
    void send(text);
    setText('');
  }
  function quick(q: (typeof QUICK)[number]) {
    if (q.ask) void send(q.ask);
    else {
      setText(q.start ?? '');
      field.current?.focus();
    }
  }
  const onRetry = useCallback((id: string) => { void retry(id); }, [retry]);
  const onReplay = useCallback((t: string) => { void replay(t); }, [replay]);

  // Réglages, mémoire : on coupe la parole et le micro avant de changer d'écran.
  function open(path: '/reglages' | '/memoire') {
    void cancel();
    router.push(path);
  }
  function restart() {
    void cancel().then(clearMessages);
  }

  if (!geminiKey) return <Redirect href="/bienvenue" />;

  const orb = (size: number) => (
    <PressScale onPress={tap} scaleTo={0.95} haptic={false} accessibilityRole="button" accessibilityLabel={orbLabel(phase)} style={{ alignSelf: 'center' }}>
      <Orb size={size} phase={phase} volume={volume} color={accent} />
    </PressScale>
  );
  const status = (
    <View style={{ minHeight: 24, justifyContent: 'center', paddingHorizontal: 20 }}>
      <Txt variant="callout" weight="500" muted={!active} style={{ textAlign: 'center' }}>{hint ?? STATUS[phase]}</Txt>
    </View>
  );
  const hello = <Txt variant="largeTitle" style={{ textAlign: 'center' }}>{`${greeting(new Date())}${name ? ` ${name}` : ''}`}</Txt>;

  const tiles = (
    <View style={styles.tiles}>
      {QUICK.map((q) => (
        <PressScale key={q.label} onPress={() => quick(q)} accessibilityRole="button" style={styles.tile}>
          <Icon name={q.icon} size={22} color={q.color} weight="semibold" />
          <Txt variant="callout" weight="600">{q.label}</Txt>
        </PressScale>
      ))}
    </View>
  );

  const thinking = phase === 'reflexion' && !draft;
  const lastId = messages[count - 1]?.id;
  const conversation = (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={list} style={{ flex: 1 }} contentContainerStyle={styles.list} onContentSizeChange={toEnd}
        onScrollBeginDrag={() => { follow.current = false; }}
        onScrollEndDrag={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          follow.current = contentOffset.y + layoutMeasurement.height > contentSize.height - 60;
        }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
      >
        {messages.map((m) => (
          <Bubble key={m.id} m={m} accent={accent} last={m.id === lastId && phase === 'repos'} onRetry={onRetry} onReplay={onReplay} />
        ))}
        {draft ? <Draft text={draft} /> : thinking && !hint?.startsWith('Je prépare ma voix') ? <Dots color={colors.muted} /> : null}
      </ScrollView>
      <LinearGradient pointerEvents="none" colors={['#000000', '#00000000']} style={[styles.fade, { top: 0 }]} />
      <LinearGradient pointerEvents="none" colors={['#00000000', '#000000']} style={[styles.fade, { bottom: 0 }]} />
    </View>
  );

  const composer = (withOrb: boolean) => (
    <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
      {withOrb && hint ? <Txt variant="caption" muted style={{ textAlign: 'center', marginBottom: 8 }}>{hint}</Txt> : null}
      <View style={styles.composerRow}>
        <View style={styles.field}>
          <Input
            ref={field} value={text} onChangeText={setText} placeholder="Écris à Oris" accessibilityLabel="Message" multiline
            maxLength={4000} style={styles.input}
          />
          {text.trim() ? (
            <PressScale onPress={submit} accessibilityRole="button" accessibilityLabel="Envoyer" style={[styles.send, { backgroundColor: accent }]}>
              <Icon name="arrowUp" size={17} weight="bold" color={textOn(accent)} />
            </PressScale>
          ) : null}
        </View>
        {withOrb ? orb(68) : null}
      </View>
    </View>
  );

  const topBar = (
    <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
      <GlassButton size={44} label="Mémoire" onPress={() => open('/memoire')}><Icon name="memory" size={20} /></GlassButton>
      <View style={{ flex: 1 }} />
      {empty ? null : <GlassButton size={44} label="Nouvelle conversation" onPress={restart}><Icon name="compose" size={19} /></GlassButton>}
      <GlassButton size={44} label="Réglages" onPress={() => open('/reglages')}><Icon name="settings" size={20} /></GlassButton>
    </View>
  );

  let body: React.ReactNode;
  if (wide) {
    body = (
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View style={styles.side}>
          {orb(Math.min(width * 0.3, height * 0.5, 400))}
          <View style={{ height: 34 }} />
          {status}
        </View>
        <View style={{ flex: 1.25, paddingRight: 24 }}>
          {empty ? <View style={styles.wideHome}>{hello}<View style={{ height: 28 }} />{tiles}</View> : conversation}
          {composer(false)}
        </View>
      </View>
    );
  } else if (empty) {
    const size = Math.min(width * 0.72, height * 0.36, 400);
    body = (
      <>
        <ScrollView
          // L'accueil passe sous la barre du haut : le halo de l'orbe n'est pas coupé.
          style={{ marginTop: -(insets.top + 56) }} contentContainerStyle={[styles.home, { paddingTop: insets.top + 64 }]}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {orb(size)}
          <FadeIn style={{ marginTop: 26 }}>{hello}</FadeIn>
          <View style={{ marginTop: 6, marginBottom: 30 }}>{status}</View>
          <View style={{ opacity: active ? 0.25 : 1 }} pointerEvents={active ? 'none' : 'auto'}>{tiles}</View>
        </ScrollView>
        {composer(false)}
      </>
    );
  } else {
    body = (
      <>
        {conversation}
        {active ? (
          <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 14) + 4 }]}>
            {status}
            <View style={{ height: 14 }} />
            {orb(Math.min(168, height * 0.2))}
            {phase === 'ecoute' ? (
              <View style={[styles.stop, { bottom: Math.max(insets.bottom, 14) + 14 }]}>
                <GlassButton size={48} label="Annuler l'écoute" onPress={() => { void cancel(); }}><Icon name="close" size={18} weight="semibold" /></GlassButton>
              </View>
            ) : null}
          </View>
        ) : composer(true)}
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {topBar}
      {body}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 6, zIndex: 2 },
  home: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 24 },
  wideHome: { flex: 1, justifyContent: 'center' },
  side: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 30 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%', maxWidth: 460, alignSelf: 'center' },
  tile: {
    flexGrow: 1, flexBasis: '46%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 58,
    borderRadius: 18, backgroundColor: colors.surface,
  },
  list: { padding: 20, paddingTop: 28, paddingBottom: 28, gap: 22, width: '100%', maxWidth: 720, alignSelf: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, height: 24 },
  composer: { paddingHorizontal: 14, paddingTop: 6, width: '100%', maxWidth: 720, alignSelf: 'center' },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: 50, borderRadius: 25, backgroundColor: colors.surface,
    paddingLeft: 19, paddingRight: 7, paddingVertical: 7,
  },
  input: { flex: 1, color: colors.text, fontSize: 17, maxHeight: 120, paddingTop: 7, paddingBottom: 7 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  panel: { alignItems: 'center', paddingTop: 4 },
  stop: { position: 'absolute', right: 24 },
});
