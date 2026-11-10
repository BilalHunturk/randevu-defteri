import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { SqlDriver } from '@/data/driver';
import { createExpoDriver } from '@/data/expoDriver';
import { AppDataProvider } from '@/state/AppData';
import { tr } from '@/strings/tr';
import { sizes, useTheme } from '@/ui/theme';

export default function RootLayout() {
  const theme = useTheme();
  const [driver, setDriver] = useState<SqlDriver | null>(null);
  const [failed, setFailed] = useState(false);

  const onDataError = useCallback(() => setFailed(true), []);

  useEffect(() => {
    createExpoDriver('randevu-defteri.db').then(setDriver, () => setFailed(true));
  }, []);

  if (failed) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={[styles.error, { color: theme.text }]}>{tr.dbError}</Text>
      </View>
    );
  }
  if (!driver) return <View style={[styles.center, { backgroundColor: theme.bg }]} />;

  return (
    <AppDataProvider driver={driver} onError={onDataError}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
    </AppDataProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: sizes.pad },
  error: { fontSize: 16, textAlign: 'center' },
});
