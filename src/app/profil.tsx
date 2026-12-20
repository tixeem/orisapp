import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button, Card, IconButton, SectionTitle, Txt } from '../components/ui';
import { DEFAULT_PROFILE, Profile, useSession } from '../store/session';
import { ACCENTS, AccentName, alpha, colors, radius } from '../theme';
import { formatAvg } from '../utils/text';

const EMOJIS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐧', '🚀', '⚡️', '🎧', '🏀', '🎨', '🌸', '🔥', '🌙'];

export default function ProfilScreen() {
  const insets = useSafeAreaInsets();
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const isSetup = setup === '1';
  const { student, students, profile, saveProfile, signOut, switchStudent, mode } = useSession();
  const [p, setP] = useState<Profile | null>(profile ?? (student ? DEFAULT_PROFILE(student) : null));

  useEffect(() => {
    if (!student) router.replace('/login');
  }, [student]);

  if (!student || !p) return null;
  const accent = ACCENTS[p.accent];
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP({ ...p, [k]: v });

  async function pickPhoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!r.canceled && r.assets[0]) set('avatarUri', r.assets[0].uri);
  }

  async function save() {
    await saveProfile({ ...p!, pseudo: p!.pseudo.trim() || student!.prenom });
    if (isSetup) router.replace('/accueil');
    else router.back();
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: (isSetup ? insets.top : 0) + 24, paddingBottom: insets.bottom + 40 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt size={30} weight="800" style={{ flex: 1 }}>{isSetup ? 'Crée ton profil' : 'Mon profil'}</Txt>
        {!isSetup ? <IconButton icon="close" onPress={() => router.back()} /> : null}
      </View>
      {isSetup ? (
        <Txt muted style={{ marginTop: 6 }}>Bienvenue {student.prenom} ! Personnalise Oris en quelques secondes.</Txt>
      ) : null}

      <View style={{ alignItems: 'center', marginTop: 24, gap: 12 }}>
        <Pressable onPress={pickPhoto}>
          {p.avatarUri ? (
            <Image source={{ uri: p.avatarUri }} style={[s.avatar, { borderColor: accent }]} />
          ) : (
            <View style={[s.avatar, { borderColor: accent, backgroundColor: alpha(accent, 0.2) }]}>
              <Text style={{ fontSize: 52 }}>{p.emoji}</Text>
            </View>
          )}
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Choisir une photo" variant="ghost" onPress={pickPhoto} style={{ height: 40 }} />
          {p.avatarUri ? <Button label="Retirer" variant="ghost" onPress={() => set('avatarUri', null)} style={{ height: 40 }} /> : null}
        </View>
      </View>

      {!p.avatarUri ? (
        <>
          <SectionTitle>Ou un emoji</SectionTitle>
          <View style={s.wrap}>
            {EMOJIS.map((e) => (
              <Pressable key={e} onPress={() => set('emoji', e)} style={[s.emoji, p.emoji === e && { borderColor: accent, backgroundColor: alpha(accent, 0.2) }]}>
                <Text style={{ fontSize: 24 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>Pseudo</SectionTitle>
      <TextInput
        value={p.pseudo}
        onChangeText={(v) => set('pseudo', v)}
        placeholder={student.prenom}
        placeholderTextColor={colors.faint}
        maxLength={24}
        style={s.input}
      />

      <SectionTitle>Objectif de moyenne</SectionTitle>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconButton icon="chevronLeft" onPress={() => set('objectif', Math.max(5, p.objectif - 0.5))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt size={34} weight="800" style={{ color: accent }}>{formatAvg(p.objectif, 1)}</Txt>
          <Txt muted size={13}>sur 20</Txt>
        </View>
        <IconButton icon="chevronRight" onPress={() => set('objectif', Math.min(20, p.objectif + 0.5))} />
      </Card>

      <SectionTitle>Couleur</SectionTitle>
      <View style={s.wrap}>
        {(Object.keys(ACCENTS) as AccentName[]).map((k) => (
          <Pressable key={k} onPress={() => set('accent', k)} style={[s.color, { backgroundColor: ACCENTS[k] }]}>
            {p.accent === k ? <Icon name="check" color="#fff" size={20} strokeWidth={3} /> : null}
          </Pressable>
        ))}
      </View>

      {students.length > 1 ? (
        <>
          <SectionTitle>Élève</SectionTitle>
          <View style={{ gap: 8 }}>
            {students.map((st) => (
              <Card
                key={st.id}
                onPress={() => switchStudent(st.id)}
                style={st.id === student.id ? { borderColor: accent } : undefined}
              >
                <Txt weight="700">{st.prenom} {st.nom}</Txt>
                <Txt muted size={13}>{st.classe}</Txt>
              </Card>
            ))}
          </View>
        </>
      ) : null}

      <SectionTitle>Compte</SectionTitle>
      <Card>
        <Txt weight="700">{student.prenom} {student.nom}</Txt>
        <Txt muted size={13}>
          {[student.classe, student.etablissement].filter(Boolean).join(' · ')}
          {mode === 'demo' ? ' · mode démo' : ''}
        </Txt>
      </Card>

      <View style={{ gap: 10, marginTop: 24 }}>
        <Button label={isSetup ? "C'est parti" : 'Enregistrer'} onPress={save} style={{ backgroundColor: accent }} />
        <Button
          label="Se déconnecter"
          variant="danger"
          icon="logout"
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
        />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  avatar: { width: 112, height: 112, borderRadius: 56, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  emoji: {
    width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
  color: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  input: {
    height: 52, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 16, color: colors.text, fontSize: 16,
  },
});
