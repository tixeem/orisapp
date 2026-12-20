import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ColorPicker } from '../components/ColorPicker';
import { Icon } from '../components/Icon';
import { animateLayout } from '../components/motion';
import { Toggle } from '../components/Toggle';
import { Button, Card, Divider, IconButton, ListRow, Monogram, SectionTitle, Txt } from '../components/ui';
import { DEFAULT_PROFILE, Profile, useSession } from '../store/session';
import { ACCENT_LABELS, ACCENTS, AccentName, accentOf, colors, textOn } from '../theme';
import { formatAvg } from '../utils/text';
import { Input, KeyboardBar } from '../components/KeyboardDone';

export default function ProfilScreen() {
  const insets = useSafeAreaInsets();
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const isSetup = setup === '1';
  const { ready, student, students, profile, saveProfile, signOut, switchStudent } = useSession();
  const [p, setP] = useState<Profile | null>(profile ?? (student ? DEFAULT_PROFILE(student) : null));

  useEffect(() => {
    if (ready && !student) router.replace('/login');
  }, [ready, student]);
  useEffect(() => {
    if (profile) setP(profile);
    else if (student) setP((cur) => cur ?? DEFAULT_PROFILE(student));
  }, [profile, student]);

  if (!student || !p) return null;
  const accent = accentOf(p);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP({ ...p, [k]: v });

  async function pickPhoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!r.canceled && r.assets[0]) set('avatarUri', r.assets[0].uri);
  }

  async function save() {
    await saveProfile({ ...p!, home: profile?.home ?? p!.home, pseudo: p!.pseudo.trim() || student!.prenom });
    if (isSetup) router.replace('/accueil');
    else router.back();
  }

  async function logout() {
    const go = async () => {
      await signOut();
      router.replace('/login');
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Se déconnecter ?', 'Tes identifiants seront effacés de cet appareil.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: go },
    ]);
  }

  const name = p.pseudo || student.prenom;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: (isSetup ? insets.top : 0) + 20, paddingBottom: insets.bottom + 40 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt variant="largeTitle" style={{ flex: 1 }}>{isSetup ? 'Ton profil' : 'Profil'}</Txt>
        {!isSetup ? <IconButton icon="close" onPress={() => router.back()} /> : null}
      </View>
      {isSetup ? (
        <Txt variant="body" muted style={{ marginTop: 6 }}>
          Connecté en tant que {student.prenom} {student.nom}. Personnalise ton espace, tu pourras le modifier plus tard.
        </Txt>
      ) : null}

      <View style={{ alignItems: 'center', marginTop: 28 }}>
        <Pressable onPress={pickPhoto}>
          {p.avatarUri ? (
            <Image source={{ uri: p.avatarUri }} style={s.avatar} />
          ) : (
            <Monogram name={name} size={104} color={accent} />
          )}
          <View style={[s.cameraBadge, { backgroundColor: accent }]}>
            <Icon name="camera" size={16} color={textOn(accent)} />
          </View>
        </Pressable>
        <Txt variant="title" style={{ marginTop: 14 }}>{name}</Txt>
        <Txt variant="callout" muted>{[student.classe, student.etablissement].filter(Boolean).join(' · ')}</Txt>
        {p.avatarUri ? (
          <Pressable onPress={() => set('avatarUri', null)} hitSlop={8} style={{ marginTop: 8 }}>
            <Txt variant="callout" color={accent} weight="600">Retirer la photo</Txt>
          </Pressable>
        ) : null}
      </View>

      <SectionTitle>Nom affiché</SectionTitle>
      <Card padded={false}>
        <Input
          value={p.pseudo}
          onChangeText={(v) => set('pseudo', v)}
          placeholder={student.prenom}
          returnKeyType="done"
          placeholderTextColor={colors.faint}
          maxLength={24}
          style={s.input}
        />
      </Card>

      <SectionTitle>Objectif de moyenne générale</SectionTitle>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="chevronLeft" onPress={() => set('objectif', Math.max(5, p.objectif - 0.5))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="display" num color={accent} style={{ fontSize: 38 }}>{formatAvg(p.objectif, 1)}</Txt>
          <Txt variant="caption" muted>sur 20</Txt>
        </View>
        <IconButton icon="chevronRight" onPress={() => set('objectif', Math.min(20, p.objectif + 0.5))} />
      </Card>

      <SectionTitle>Couleur de l'application</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {(Object.keys(ACCENTS) as AccentName[]).map((k) => {
            const active = p.accent === k;
            return (
              <Pressable key={k} onPress={() => { animateLayout(220); set('accent', k); }} style={{ alignItems: 'center', gap: 6 }}>
                <Swatch color={ACCENTS[k]} active={active} />
                <Txt variant="caption" color={active ? colors.text : colors.muted}>{ACCENT_LABELS[k]}</Txt>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => {
              animateLayout(260);
              setP({ ...p, accent: 'custom', customAccent: p.customAccent ?? '#FF8E3C' });
            }}
            style={{ alignItems: 'center', gap: 6 }}
          >
            {p.customAccent ? (
              <Swatch color={p.customAccent} active={p.accent === 'custom'} />
            ) : (
              <View style={s.colorRing}>
                <LinearGradient
                  colors={['#FF5E5E', '#FFC93C', '#3DDC84', '#3DB8FF', '#A066FF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[s.color, { transform: [{ scale: 0.86 }] }]}
                >
                  <Icon name="plus" color="#fff" size={18} strokeWidth={3} />
                </LinearGradient>
              </View>
            )}
            <Txt variant="caption" color={p.accent === 'custom' ? colors.text : colors.muted}>Perso</Txt>
          </Pressable>
        </View>
        {p.accent === 'custom' ? (
          <View style={{ marginTop: 18, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong }}>
            <ColorPicker value={p.customAccent ?? '#FF8E3C'} onChange={(c) => setP((cur) => (cur ? { ...cur, accent: 'custom', customAccent: c } : cur))} />
          </View>
        ) : null}
      </Card>

      {students.length > 1 ? (
        <>
          <SectionTitle>Élève suivi</SectionTitle>
          <Card padded={false}>
            {students.map((st, i) => (
              <View key={st.id}>
                {i > 0 ? <Divider inset={58} /> : null}
                <ListRow
                  icon="user"
                  label={`${st.prenom} ${st.nom}`}
                  value={st.classe}
                  color={st.id === student.id ? accent : undefined}
                  chevron={false}
                  onPress={() => switchStudent(st.id)}
                >
                  {st.id === student.id ? <Icon name="check" size={18} color={accent} /> : null}
                </ListRow>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <View style={{ marginTop: 28, gap: 10 }}>
        <Button label={isSetup ? 'Continuer' : 'Enregistrer'} onPress={save} style={{ backgroundColor: accent }} />
      </View>

      <SectionTitle>Accueil</SectionTitle>
      <Card padded={false}>
        <ListRow icon="home" label="Personnaliser l'accueil" onPress={() => router.push('/accueil-reglages')} />
      </Card>

      <SectionTitle>Confidentialité</SectionTitle>
      <Card padded={false}>
        <ListRow icon="eyeOff" label="Cacher les notes">
          <Toggle
            value={!!p.hideGrades}
            color={accent}
            onChange={(v) => {
              set('hideGrades', v);
              saveProfile({ ...(profile ?? p), hideGrades: v });
            }}
          />
        </ListRow>
      </Card>
      <Txt variant="caption" muted style={{ marginTop: 8, marginHorizontal: 4, fontWeight: '400' }}>
        Tes moyennes et tes notes sont floutées. Appuie dessus pour les afficher ; elles se cachent à nouveau quand tu quittes l'app.
      </Txt>

      <SectionTitle>Compte</SectionTitle>
      <Card padded={false}>
        <ListRow icon="shield" label="Compte École Directe" value={student.prenom} />
        <Divider inset={58} />
        <ListRow icon="key" label="Clé Gemini (Oris cours)" onPress={() => router.push('/gemini')} />
        <Divider inset={58} />
        <ListRow icon="logout" label="Se déconnecter" color={colors.bad} chevron={false} onPress={logout} />
      </Card>
      <Txt variant="caption" muted style={{ textAlign: 'center', marginTop: 20, fontWeight: '400' }}>
        Oris 1.0 · Application indépendante, non affiliée à École Directe
      </Txt>
    </ScrollView>
    <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  avatar: { width: 104, height: 104, borderRadius: 52 },
  cameraBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, alignItems: 'center',
    justifyContent: 'center', borderWidth: 3, borderColor: colors.bg,
  },
  input: { height: 52, paddingHorizontal: 16, color: colors.text, fontSize: 16 },
  colorRing: { padding: 3, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  color: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

/** Pastille de couleur : grossit avec un rebond quand on la choisit. */
function Swatch({ color, active }: { color: string; active: boolean }) {
  const v = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: active ? 1 : 0, useNativeDriver: true, speed: 20, bounciness: 12 }).start();
  }, [active, v]);
  return (
    <View style={[s.colorRing, active && { borderColor: color }]}>
      <Animated.View style={[s.color, { backgroundColor: color, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
        <Animated.View style={{ opacity: v, transform: [{ scale: v }] }}>
          <Icon name="check" color={textOn(color)} size={16} strokeWidth={3} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
