import { router, useLocalSearchParams } from 'expo-router';
import type { MessageBox } from '../../api/types';
import React from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Button, Card, Divider, ErrorBox, Monogram, Screen, SkeletonList, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { colors } from '../../theme';
import { longDate, parseYmd } from '../../utils/date';

export default function MessageScreen() {
  const { id, box } = useLocalSearchParams<{ id: string; box?: MessageBox }>();
  const { api } = useSession();
  const mbox: MessageBox = box === 'sent' ? 'sent' : 'received';
  const { data, error, loading, reload } = useLoader(() => api.message(Number(id), mbox), [api, id, mbox]);

  function reply() {
    if (!data?.sender) return;
    const subj = /^re\s*:/i.test(data.subject) ? data.subject : `RE : ${data.subject}`;
    router.push({ pathname: '/nouveau-message', params: { to: String(data.sender.id), subject: subj } });
  }

  return (
    <Screen header={false}>
      {loading ? <SkeletonList count={2} height={100} /> : error ? <ErrorBox message={error} onRetry={reload} /> : data ? (
        <View style={{ gap: 16 }}>
          <Txt variant="title" style={{ fontSize: 24, lineHeight: 30 }}>{data.subject}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Monogram name={data.from || 'École'} size={42} />
            <View style={{ flex: 1 }}>
              <Txt variant="headline">{mbox === 'sent' ? `À ${data.from}` : data.from || 'École'}</Txt>
              {data.date ? <Txt variant="caption" muted style={{ fontWeight: '400' }}>{longDate(parseYmd(data.date))} à {data.date.slice(11, 16)}</Txt> : null}
            </View>
          </View>
          <Divider />
          <Txt variant="body" style={{ lineHeight: 24 }}>{data.content || 'Ce message est vide.'}</Txt>
          {data.files.length ? (
            <Card padded={false} style={{ marginTop: 8 }}>
              <View style={{ padding: 14, paddingBottom: 8 }}>
                <Txt variant="overline" muted>Pièces jointes</Txt>
              </View>
              {data.files.map((f, i) => (
                <View key={f + i}>
                  {i > 0 ? <Divider inset={44} /> : null}
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }}>
                    <Icon name="clip" size={17} color={colors.muted} />
                    <Txt variant="callout" style={{ flex: 1 }} numberOfLines={1}>{f}</Txt>
                  </View>
                </View>
              ))}
              <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
                <Txt variant="caption" muted style={{ fontWeight: '400' }}>Les pièces jointes s'ouvrent depuis le site École Directe.</Txt>
              </View>
            </Card>
          ) : null}
          {data.sender ? (
            <Button label="Répondre" icon="reply" onPress={reply} style={{ marginTop: 8 }} />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
