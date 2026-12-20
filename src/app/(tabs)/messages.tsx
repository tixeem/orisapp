import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Card, Empty, ErrorBox, Loading, Screen, Segmented, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { colors, radius } from '../../theme';
import { parseYmd, relativeDay } from '../../utils/date';

type Filter = 'tous' | 'nonlus';

export default function Messages() {
  const { api, accent } = useSession();
  const { data, error, loading, refreshing, refresh, reload } = useLoader(() => api.messages(), [api]);
  const [filter, setFilter] = useState<Filter>('tous');
  const [query, setQuery] = useState('');

  // Rafraîchit l'état "lu" en revenant d'un message.
  useFocusEffect(useCallback(() => { if (data) refresh(); }, [data != null]));

  const q = query.trim().toLowerCase();
  const list = (data ?? [])
    .filter((m) => (filter === 'nonlus' ? !m.read : true))
    .filter((m) => !q || m.subject.toLowerCase().includes(q) || m.from.toLowerCase().includes(q));
  const unread = (data ?? []).filter((m) => !m.read).length;

  return (
    <Screen title="Messages" subtitle={unread ? `${unread} non lu${unread > 1 ? 's' : ''}` : 'Tout est lu'} refreshing={refreshing} onRefresh={refresh}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Rechercher un message ou une personne"
        placeholderTextColor={colors.faint}
        style={{
          height: 46, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
          paddingHorizontal: 18, color: colors.text, fontSize: 15, marginBottom: 10,
        }}
      />
      <Segmented<Filter>
        options={[{ value: 'tous', label: 'Tous' }, { value: 'nonlus', label: 'Non lus' }]}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ marginTop: 12, gap: 8 }}>
        {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : list.length === 0 ? (
          <Empty icon="mail" title="Aucun message" />
        ) : (
          list.map((m) => (
            <Card key={m.id} onPress={() => router.push({ pathname: '/message/[id]', params: { id: String(m.id) } })} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ width: 8, paddingTop: 7 }}>
                {!m.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent }} /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Txt weight={m.read ? '500' : '800'} style={{ flex: 1 }} numberOfLines={1}>{m.from || 'École'}</Txt>
                  <Txt muted size={12}>{m.date ? relativeDay(parseYmd(m.date)) : ''}</Txt>
                </View>
                <Txt muted={m.read} numberOfLines={2} size={14}>{m.subject}</Txt>
              </View>
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}
