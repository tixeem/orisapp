import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useOris } from '../store/oris';
import { colors } from '../theme';

export default function Index() {
  const { ready, geminiKey } = useOris();
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <Redirect href={geminiKey ? '/oris' : '/bienvenue'} />;
}
