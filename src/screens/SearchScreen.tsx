import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatMinutes } from '@/domain/time';
import type { Appointment } from '@/domain/types';
import { useDataVersion, useRepos } from '@/state/AppData';
import { formatDayTitle } from '@/strings/format';
import { tr } from '@/strings/tr';
import { sizes, useTheme } from '@/ui/theme';

const DEBOUNCE_MS = 200;

/** Tüm randevularda yazıya, telefona ve adrese göre arama. */
export function SearchScreen() {
  const theme = useTheme();
  const repos = useRepos();
  const version = useDataVersion();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; list: Appointment[] } | null>(null);

  // Her tuşta değil, yazma kısa bir an durunca arar.
  useEffect(() => {
    if (query.trim() === '') return;
    let alive = true;
    const timer = setTimeout(() => {
      repos.appointments.search(query).then((list) => {
        if (alive) setFound({ query, list });
      });
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [repos, query, version]);

  const list = query.trim() === '' ? null : found?.list ?? null;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { borderColor: theme.border }]}>
        <Pressable
          testID="search-close"
          accessibilityRole="button"
          accessibilityLabel={tr.back}
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Ionicons name="chevron-back" size={26} color={theme.accent} />
        </Pressable>
        <View style={[styles.field, { backgroundColor: theme.surface }]}>
          <Ionicons name="search" size={20} color={theme.textMuted} />
          <TextInput
            testID="search-input"
            autoFocus
            value={query}
            placeholder={tr.searchPlaceholder}
            placeholderTextColor={theme.textFaint}
            returnKeyType="search"
            style={[styles.input, { color: theme.text }]}
            onChangeText={setQuery}
          />
        </View>
      </View>
      {list && list.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textMuted }]}>{tr.noResults}</Text>
      ) : (
        <FlatList
          data={list ?? []}
          keyExtractor={(a) => a.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: theme.border, borderLeftColor: theme.status[item.status].strong },
                pressed && { backgroundColor: theme.surface },
              ]}
              onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: item.id } })}>
              <Text style={[styles.when, { color: theme.textMuted }]}>
                {`${formatDayTitle(item.date, true)} · ${item.startMinutes === null ? tr.untimed : formatMinutes(item.startMinutes)}`}
              </Text>
              <Text
                numberOfLines={2}
                style={[
                  styles.title,
                  { color: theme.text },
                  item.status === 'cancelled' && styles.struck,
                ]}>
                {item.text}
              </Text>
              {item.phone ? <Text style={[styles.when, { color: theme.textMuted }]}>{item.phone}</Text> : null}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 4,
    paddingRight: sizes.pad,
    paddingVertical: 8,
  },
  back: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: sizes.touch,
    borderRadius: 24,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minWidth: 0, fontSize: 17, padding: 0 },
  empty: { padding: 32, fontSize: 16, textAlign: 'center' },
  row: {
    minHeight: sizes.rowMin,
    paddingLeft: sizes.pad - 4,
    paddingRight: sizes.pad,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
    gap: 2,
  },
  when: { fontSize: 13 },
  title: { fontSize: 17, fontWeight: '600' },
  struck: { textDecorationLine: 'line-through' },
});
