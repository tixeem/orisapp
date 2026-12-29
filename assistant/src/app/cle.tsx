import { router } from 'expo-router';
import React from 'react';
import { KeyForm } from '../components/KeyForm';
import { Sheet } from '../components/ui';

export default function Cle() {
  return (
    <Sheet title="Clé Gemini" onClose={() => router.back()}>
      <KeyForm onDone={() => router.back()} />
    </Sheet>
  );
}
