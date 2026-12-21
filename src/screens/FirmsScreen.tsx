import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { foldText } from '@/domain/textFold';
import { toDateKey } from '@/domain/time';
import { useFirms, useLastVisits, useMutations } from '@/state/AppData';
import { formatShortDate } from '@/strings/format';
import { tr } from '@/strings/tr';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { sizes, useTheme } from '@/ui/theme';
import { UndoBar } from '@/ui/UndoBar';
import { addMonths, monthOf } from '@/visits/calendar';
import type { Firm } from '@/visits/types';

const UNDO_MS = 5000;

/** Firma listesi: arama, son gidiş, dosyadan alma ve ayı elle hazırlama. */
export function FirmsScreen() {
  const theme = useTheme();
  const firms = useFirms();
  const lastVisits = useLastVisits();
  const { prepareMonth } = useMutations();
  const [query, setQuery] = useState('');
  const thisMonth = monthOf(toDateKey(new Date()));
  const months = [0, 1, 2].map((n) => addMonths(thisMonth, n));
  const [month, setMonth] = useState(months[1]);
  const [undo, setUndo] = useState<{ message: string; run: (() => Promise<void>) | null } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const key = foldText(query);
  const shown = key === '' ? firms : firms.filter((f) => foldText(f.name).includes(key));

  async function prepare() {
    const result = await prepareMonth(month);
    const index = Number(month.slice(5, 7)) - 1;
    setUndo(
      result.count === 0
        ? { message: tr.preparedNone, run: null }
        : { message: tr.prepared(result.count, index), run: result.undo },
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <ScreenHeader title={tr.firms} />
      <View style={styles.tools}>
        <TextInput
          testID="firm-search"
          value={query}
          onChangeText={setQuery}
          placeholder={tr.firmSearch}
          placeholderTextColor={theme.textFaint}
          style={[styles.search, { backgroundColor: theme.card, color: theme.text }]}
        />
        <View style={styles.buttons}>
          <ToolButton testID="firms-import" icon="document-attach-outline" label={tr.importFromFile} onPress={() => router.push('/firms/import')} />
          <ToolButton testID="firms-new" icon="add" label={tr.newFirm} onPress={() => router.push('/firms/new')} />
        </View>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(f) => f.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: theme.textMuted }]}>{firms.length === 0 ? tr.noFirms : tr.noResults}</Text>
        }
        renderItem={({ item }) => <FirmRow firm={item} lastVisit={lastVisits[item.id] ?? null} />}
        ListFooterComponent={
          <View>
            <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
              {tr.prepareSection.toLocaleUpperCase('tr')}
            </Text>
            <View style={[styles.card, styles.prepare, { backgroundColor: theme.card }]}>
              <View style={styles.months}>
                {months.map((m) => {
                  const selected = m === month;
                  return (
                    <Pressable
                      key={m}
                      testID={`prepare-month-${m}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.chip, { backgroundColor: selected ? theme.accent : theme.surface }]}
                      onPress={() => setMonth(m)}>
                      <Text style={[styles.chipText, { color: selected ? theme.accentText : theme.text }]}>
                        {tr.months[Number(m.slice(5, 7)) - 1]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                testID="prepare-run"
                accessibilityRole="button"
                style={[styles.run, { backgroundColor: theme.accent }]}
                onPress={() => void prepare()}>
                <Text style={[styles.runText, { color: theme.accentText }]}>
                  {tr.prepareMonth(Number(month.slice(5, 7)) - 1)}
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.prepareHint}</Text>
          </View>
        }
      />
      {undo ? (
        <View style={styles.undo}>
          <UndoBar
            message={undo.message}
            onUndo={
              undo.run
                ? () => {
                    void undo.run?.();
                    setUndo(null);
                  }
                : undefined
            }
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function FirmRow({ firm, lastVisit }: { firm: Firm; lastVisit: string | null }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={`firm-${firm.id}`}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.surface : theme.card, borderBottomColor: theme.border }]}
      onPress={() => router.push({ pathname: '/firms/[id]', params: { id: firm.id } })}>
      <View style={styles.rowText}>
        <Text numberOfLines={1} style={[styles.name, { color: theme.text }]}>
          {firm.name}
        </Text>
        <Text style={[styles.meta, { color: theme.textMuted }]}>
          {lastVisit ? tr.lastVisit(formatShortDate(lastVisit)) : tr.neverVisited}
        </Text>
      </View>
      {firm.monthly ? (
        <Text style={[styles.tag, { color: theme.accent, backgroundColor: theme.accentSoft }]}>{tr.monthlyTag}</Text>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={theme.textFaint} />
    </Pressable>
  );
}

function ToolButton(props: { testID: string; icon: 'add' | 'document-attach-outline'; label: string; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      style={[styles.tool, { backgroundColor: theme.card }]}
      onPress={props.onPress}>
      <Ionicons name={props.icon} size={20} color={theme.accent} />
      <Text style={[styles.toolText, { color: theme.accent }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tools: { paddingHorizontal: sizes.pad, gap: 8, paddingBottom: 8 },
  search: { minHeight: sizes.touch, borderRadius: sizes.radius, paddingHorizontal: 12, fontSize: 17 },
  buttons: { flexDirection: 'row', gap: 8 },
  tool: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: sizes.touch,
    borderRadius: sizes.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolText: { fontSize: 15, fontWeight: '700' },
  list: { paddingHorizontal: sizes.pad, paddingBottom: 120 },
  empty: { fontSize: 15, textAlign: 'center', marginVertical: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 60,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600' },
  meta: { fontSize: 13, marginTop: 2 },
  tag: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: sizes.radiusLarge, overflow: 'hidden' },
  prepare: { padding: 12, gap: 12 },
  months: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: '600' },
  run: { minHeight: sizes.touch, borderRadius: sizes.radius, alignItems: 'center', justifyContent: 'center' },
  runText: { fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 19, marginTop: 8, marginHorizontal: 4 },
  undo: { position: 'absolute', left: sizes.pad, right: sizes.pad, bottom: 24 },
});
