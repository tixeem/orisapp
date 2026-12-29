import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { animateLayout } from '../components/motion';
import { Button, Card, Divider, Input, Note, Sheet, Txt } from '../components/ui';
import { useOris } from '../store/oris';
import { colors, radius } from '../theme';

export default function Memoire() {
  const { memories, remember, forget, clearMemories } = useOris();
  const [text, setText] = useState('');

  function add() {
    if (!text.trim()) return;
    animateLayout();
    const result = remember(text.trim());
    if (result.startsWith('Échec')) Alert.alert('Mémoire pleine', 'Efface quelques souvenirs pour en ajouter.');
    else setText('');
  }

  return (
    <Sheet title="Mémoire" onClose={() => router.back()}>
      <View style={styles.add}>
        <Input
          value={text} onChangeText={setText} onSubmitEditing={add} placeholder="Ajouter quelque chose à retenir"
          accessibilityLabel="Nouveau souvenir" returnKeyType="done" maxLength={300} style={{ flex: 1, color: colors.text, fontSize: 16, height: 48 }}
        />
        <Pressable onPress={add} hitSlop={10} accessibilityRole="button" accessibilityLabel="Ajouter" disabled={!text.trim()} style={{ opacity: text.trim() ? 1 : 0.35 }}>
          <Icon name="plus" size={22} />
        </Pressable>
      </View>

      {memories.length ? (
        <>
          <Card style={{ marginTop: 18 }}>
            {[...memories].reverse().map((m, i) => (
              <View key={m.id}>
                {i ? <Divider /> : null}
                <View style={styles.item}>
                  <Txt style={{ flex: 1, lineHeight: 23 }}>{m.text}</Txt>
                  <Pressable onPress={() => { animateLayout(); forget(m.id); }} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Oublier : ${m.text}`}>
                    <Icon name="trash" size={18} color={colors.muted} />
                  </Pressable>
                </View>
              </View>
            ))}
          </Card>
          <Button
            label="Tout oublier" variant="danger" style={{ marginTop: 24 }}
            onPress={() => Alert.alert('Tout oublier ?', 'Oris perdra tous ses souvenirs. Tu ne pourras pas les récupérer.', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Tout oublier', style: 'destructive', onPress: clearMemories },
            ])}
          />
        </>
      ) : (
        <Txt muted style={{ textAlign: 'center', marginTop: 40, lineHeight: 24 }}>
          {'Oris ne sait encore rien sur toi.\nDis-lui par exemple : « Retiens que je fais mes lives le vendredi. »'}
        </Txt>
      )}
      <Note>Ces souvenirs sont gardés sur ce téléphone et envoyés à Gemini avec tes questions.</Note>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  add: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface, marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13 },
});
