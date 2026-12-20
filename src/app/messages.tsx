import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Card, Divider, Empty, ErrorBox, Monogram, Screen, Segmented, SkeletonList, Txt } from '../components/ui';
import { useLoader } from '../hooks/useLoader';
import { useSession } from '../store/session';
import { colors, radius } from '../theme';
import { MONTHS_SHORT, parseYmd, sameDay } from '../utils/date';
import { Input } from '../components/KeyboardDone';
import { animateLayout } from '../components/motion';

type Filter = 'tous' | 'nonlus';

function when(s: string) {
  if (!s) return '';
  const d = parseYmd(s);
  const now = new Date();
  if (sameDay(d, now)) return s.slice(11, 16);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (sameDay(d, y)) return 'Hier';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export default function Messages() {
  const { api, accent } = useSession();
  const { data, error, loading, refreshing, refresh, reload } = useLoader(() => api.messages(), [api]);
  const [filter, setFilter] = useState<Filter>('tous');
  const [query, setQuery] = useState('');
  const first = useRef(true);

  // Met à jour l'état « lu » en revenant d'un message.
  useFocusEffect(useCallback(() => {
    if (first.current) { first.current = false; return; }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  const q = query.trim().toLowerCase();
  const unread = (data ?? []).filter((m) => !m.read).length;
  const list = (data ?? [])
    .filter((m) => (filter === 'nonlus' ? !m.read : true))
    .filter((m) => !q || m.subject.toLowerCase().includes(q) || m.from.toLowerCase().includes(q));

  return (
    <Screen
      onBack={() => router.back()}
      title="Messages"
      subtitle={data ? (unread ? `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}` : 'Tous tes messages sont lus') : undefined}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      <View style={s.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <Input
          value={query}
          onChangeText={(t) => { animateLayout(160); setQuery(t); }}
          placeholder="Rechercher"
          returnKeyType="done"
          placeholderTextColor={colors.faint}
          style={{ flex: 1, color: colors.text, fontSize: 16, height: '100%' }}
          clearButtonMode="while-editing"
        />
      </View>
      <Segmented<Filter>
        options={[{ value: 'tous', label: 'Tous' }, { value: 'nonlus', label: 'Non lus', count: unread }]}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ marginTop: 16 }}>
        {loading ? <SkeletonList count={5} /> : error ? <ErrorBox message={error} onRetry={reload} /> : list.length === 0 ? (
          <Empty icon="mail" title={q ? 'Aucun résultat' : 'Aucun message'} text={q ? 'Essaie avec un autre mot.' : undefined} />
        ) : (
          <Card padded={false}>
            {list.map((m, i) => (
              <View key={m.id}>
                {i > 0 ? <Divider inset={72} /> : null}
                <Pressable
                  onPress={() => router.push({ pathname: '/message/[id]', params: { id: String(m.id) } })}
                  style={({ pressed }) => [{ flexDirection: 'row', gap: 12, padding: 14, paddingLeft: 16 }, pressed && { backgroundColor: colors.surface2 }]}
                >
                  <Monogram name={m.from || 'École'} size={42} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Txt variant="headline" weight={m.read ? '500' : '700'} style={{ flex: 1 }} numberOfLines={1}>{m.from || 'École'}</Txt>
                      <Txt variant="caption" color={m.read ? colors.muted : accent} num>{when(m.date)}</Txt>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Txt variant="callout" color={m.read ? colors.muted : colors.text} numberOfLines={2} style={{ flex: 1 }}>{m.subject}</Txt>
                      {!m.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: accent }} /> : null}
                    </View>
                  </View>
                </Pressable>
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  search: {
    height: 44, borderRadius: radius.md, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center',
    gap: 10, paddingHorizontal: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong,
  },
});
