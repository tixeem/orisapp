import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Logo } from '../components/Logo';
import { useAccount } from '../store/account';
import { colors } from '../theme';

export default function Index() {
  const { ready, account } = useAccount();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Logo size={88} spinning />
      </View>
    );
  }
  return <Redirect href={account ? '/aujourdhui' : '/bienvenue'} />;
}
