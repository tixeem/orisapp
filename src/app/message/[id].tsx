import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Card, ErrorBox, Loading, Screen, Txt } from '../../components/ui';
import { useLoader } from '../../hooks/useLoader';
import { useSession } from '../../store/session';
import { colors } from '../../theme';
import { longDate, parseYmd } from '../../utils/date';

export default function MessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const { data, error, loading, reload } = useLoader(() => api.message(Number(id)), [api, id]);

  return (
    <Screen>
      {loading ? <Loading /> : error ? <ErrorBox message={error} onRetry={reload} /> : data ? (
        <View style={{ gap: 14 }}>
          <Txt size={24} weight="800">{data.subject}</Txt>
          <View>
            <Txt weight="600">{data.from}</Txt>
            {data.date ? (
              <Txt muted size={13}>{longDate(parseYmd(data.date))} à {data.date.slice(11, 16)}</Txt>
            ) : null}
          </View>
          <Card>
            <Txt style={{ lineHeight: 23 }}>{data.content || '(message vide)'}</Txt>
          </Card>
          {data.files.length ? (
            <Card style={{ gap: 8 }}>
              <Txt muted size={13}>Pièces jointes (à ouvrir sur École Directe)</Txt>
              {data.files.map((f) => (
                <View key={f} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="clip" size={16} color={colors.muted} />
                  <Txt size={14}>{f}</Txt>
                </View>
              ))}
            </Card>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
