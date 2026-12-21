import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Input, KeyboardBar } from '../components/KeyboardDone';
import { FadeIn, PressScale } from '../components/motion';
import { Button, Txt } from '../components/ui';
import { AGENDA_COLORS, newId, useAccount } from '../store/account';
import { alpha, colors, textOn } from '../theme';

/** Créer ou modifier un agenda (nom + couleur). */
export default function AgendaScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { agendas, events, accent, saveAgenda, deleteAgenda } = useAccount();
  const existing = agendas.find((a) => a.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState(existing?.color ?? AGENDA_COLORS[agendas.length % AGENDA_COLORS.length]);
  const count = existing ? events.filter((e) => e.agendaId === existing.id).length : 0;

  function save() {
    if (!name.trim()) return;
    saveAgenda({ id: existing?.id ?? newId(), name: name.trim(), color, visible: existing?.visible ?? true });
    router.back();
  }

  function remove() {
    if (!existing) return;
    const go = () => {
      deleteAgenda(existing.id);
      router.back();
    };
    if (Platform.OS === 'web') return go();
    Alert.alert(
      `Supprimer « ${existing.name} » ?`,
      count ? count === 1 ? 'Son événement sera aussi supprimé.' : `Ses ${count} événements seront aussi supprimés.` : undefined,
      [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: go }],
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.top, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ width: 80 }}>
          <Txt variant="body" color={accent}>Annuler</Txt>
        </Pressable>
        <Txt variant="headline" style={{ flex: 1, textAlign: 'center' }}>{existing ? 'Agenda' : 'Nouvel agenda'}</Txt>
        <View style={{ width: 80, alignItems: 'flex-end' }}>
          <PressScale onPress={save} style={[s.saveBtn, { backgroundColor: name.trim() ? accent : colors.surface2 }]}>
            <Txt variant="callout" weight="700" color={name.trim() ? textOn(accent) : colors.muted}>OK</Txt>
          </PressScale>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <FadeIn style={{ alignItems: 'center', marginVertical: 20 }}>
          <View style={[s.preview, { backgroundColor: alpha(color, 0.18) }]}>
            <Icon name="calendar" size={34} color={color} />
          </View>
        </FadeIn>
        <FadeIn delay={40}>
          <View style={s.card}>
            <Input
              value={name}
              onChangeText={setName}
              placeholder="Nom de l'agenda (ex. Musique)"
              placeholderTextColor={colors.faint}
              style={s.input}
              autoFocus={!existing}
              returnKeyType="done"
              onSubmitEditing={save}
            />
          </View>
        </FadeIn>
        <FadeIn delay={80}>
          <Txt variant="overline" muted style={{ marginTop: 24, marginBottom: 10, marginLeft: 4 }}>Couleur</Txt>
          <View style={[s.card, s.colors]}>
            {AGENDA_COLORS.map((c) => (
              <PressScale key={c} onPress={() => setColor(c)} scaleTo={0.85}>
                <View style={[s.ring, { borderColor: c === color ? c : 'transparent' }]}>
                  <View style={[s.swatch, { backgroundColor: c }]}>
                    {c === color ? <Icon name="check" size={16} color={textOn(c)} strokeWidth={3} /> : null}
                  </View>
                </View>
              </PressScale>
            ))}
          </View>
        </FadeIn>
        {existing && agendas.length > 1 ? (
          <FadeIn delay={120}>
            <Button label="Supprimer l'agenda" variant="danger" icon="trash" onPress={remove} style={{ marginTop: 28 }} />
          </FadeIn>
        ) : null}
      </ScrollView>
      <KeyboardBar />
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10 },
  saveBtn: { height: 32, paddingHorizontal: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  preview: { width: 84, height: 84, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 14 },
  input: { color: colors.text, fontSize: 17, paddingHorizontal: 16, height: 52 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', padding: 14, rowGap: 12 },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
