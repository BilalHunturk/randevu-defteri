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
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Text style={[styles.backText, { color: theme.accent }]}>{`‹ ${tr.back}`}</Text>
        </Pressable>
        <TextInput
          testID="search-input"
          autoFocus
          value={query}
          placeholder={tr.searchPlaceholder}
          placeholderTextColor={theme.textMuted}
          returnKeyType="search"
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
          onChangeText={setQuery}
        />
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
              style={[styles.row, { borderColor: theme.border }]}
              onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: item.id } })}>
              <Text style={[styles.when, { color: theme.textMuted }]}>
                {`${formatDayTitle(item.date, true)} · ${formatMinutes(item.startMinutes)}`}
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
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: { minHeight: sizes.touch, paddingHorizontal: 8, justifyContent: 'center' },
  backText: { fontSize: 17, fontWeight: '600' },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: sizes.touch,
    borderWidth: 1,
    borderRadius: sizes.radius,
    paddingHorizontal: 12,
    fontSize: 17,
  },
  empty: { padding: 24, fontSize: 16, textAlign: 'center' },
  row: {
    minHeight: sizes.rowMin,
    paddingHorizontal: sizes.pad,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  when: { fontSize: 14 },
  title: { fontSize: 17, fontWeight: '500' },
  struck: { textDecorationLine: 'line-through' },
});
