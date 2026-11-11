import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildDayRows } from '@/domain/dayRows';
import { canSave, defaultStartForAdd, newDraft, stepStart, type EntryDraft } from '@/domain/entryDraft';
import { findOverlaps } from '@/domain/overlap';
import { foldText } from '@/domain/textFold';
import { addDays, toDateKey, weekOf } from '@/domain/time';
import type { Suggestion } from '@/domain/types';
import { useDayAppointments, useMutations, useRepos, useSettings, useWeekCounts } from '@/state/AppData';
import { formatDayTitle } from '@/strings/format';
import { tr } from '@/strings/tr';
import { DatePick } from '@/ui/DatePick';
import { DayPage } from '@/ui/DayPage';
import { EntryBar } from '@/ui/EntryBar';
import { sizes, useTheme } from '@/ui/theme';
import { useHorizontalSwipe } from '@/ui/useHorizontalSwipe';
import { useKeyboardVisible } from '@/ui/useKeyboardVisible';
import { WeekStrip } from '@/ui/WeekStrip';

/** Ana ekran: bugünün sayfası. */
export default function DayScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [today, setToday] = useState(() => toDateKey(new Date()));
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);
  const [draftState, setDraft] = useState<EntryDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  // Uygulama arka planda gece yarısını geçtiyse öne gelince yeni günü açar.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const now = toDateKey(new Date());
      setToday((prev) => {
        if (prev !== now) setDate(now);
        return now;
      });
    });
    return () => sub.remove();
  }, []);

  // Android'in geri tuşu, giriş açıkken uygulamadan çıkmak yerine önce girişi kapatır.
  const entryOpen = draftState !== null;
  useEffect(() => {
    if (!entryOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setDraft(null);
      return true;
    });
    return () => sub.remove();
  }, [entryOpen]);

  const settings = useSettings();
  const repos = useRepos();
  const appointments = useDayAppointments(date);
  const counts = useWeekCounts(weekOf(date));
  const { create, update } = useMutations();
  const swipe = useHorizontalSwipe((direction) => setDate((d) => addDays(d, direction)));

  // Giriş açıkken gün değiştirilirse taslak bakılan güne taşınır.
  const draft = draftState && draftState.date !== date ? { ...draftState, date } : draftState;
  const query = draft?.text ?? '';

  useEffect(() => {
    let alive = true;
    repos.appointments.suggest(query).then((list) => {
      if (alive) setSuggestions(list.filter((s) => foldText(s.text) !== foldText(query)));
    });
    return () => {
      alive = false;
    };
  }, [repos, query]);

  const rows = buildDayRows(settings, appointments);
  const title = formatDayTitle(date);

  function toggleDone(id: string) {
    const a = appointments.find((x) => x.id === id);
    if (a) void update(id, { status: a.status === 'done' ? 'planned' : 'done' });
  }

  function addAt(startMinutes: number) {
    // Giriş zaten açıksa yazılanı koruyup yalnızca saati taşır.
    setDraft(draft ? stepStart(draft, startMinutes - draft.startMinutes) : newDraft(date, startMinutes, settings));
  }

  /** Hızlı girişteki taslağı, telefon/adres/ücret eklenebilen tam forma taşır. */
  function openFullForm() {
    if (!draft) return;
    router.push({
      pathname: '/appointment/[id]',
      params: {
        id: 'new',
        date: draft.date,
        start: String(draft.startMinutes),
        duration: String(draft.durationMinutes),
        text: draft.text,
        phone: draft.phone ?? '',
        address: draft.address ?? '',
      },
    });
    setDraft(null);
  }

  async function save() {
    if (!draft || !canSave(draft) || saving) return;
    setSaving(true);
    try {
      await create(draft);
      setDraft(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bg }]} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <View style={styles.header}>
          <Pressable
            testID="today-button"
            accessibilityRole="button"
            style={[styles.headerButton, { borderColor: theme.border }]}
            onPress={() => setDate(today)}>
            <Text style={[styles.headerButtonText, { color: theme.accent }]}>{tr.today}</Text>
          </Pressable>
          <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
          <Pressable
            testID="search-button"
            accessibilityRole="button"
            style={styles.headerLink}
            onPress={() => router.push('/search')}>
            <Text style={[styles.headerButtonText, { color: theme.accent }]}>{tr.search}</Text>
          </Pressable>
          <Pressable
            testID="settings-button"
            accessibilityRole="button"
            style={styles.headerLink}
            onPress={() => router.push('/settings')}>
            <Text style={[styles.headerButtonText, { color: theme.accent }]}>{tr.settings}</Text>
          </Pressable>
        </View>
        <WeekStrip
          selected={date}
          today={today}
          counts={counts}
          onSelect={setDate}
          onShiftWeek={(delta) => setDate((d) => addDays(d, delta * 7))}
          onPickDate={() => setPicking(true)}
        />
        <View {...swipe} style={styles.screen}>
          <DayPage
            rows={rows}
            onAddAt={addAt}
            onOpen={(id) => router.push({ pathname: '/appointment/[id]', params: { id } })}
            onToggleDone={toggleDone}
          />
          {draft ? null : (
            <Pressable
              testID="add-button"
              accessibilityRole="button"
              accessibilityLabel={tr.add}
              style={[styles.fab, { backgroundColor: theme.accent, bottom: insets.bottom + 16 }]}
              onPress={() => setDraft(newDraft(date, defaultStartForAdd(date, new Date(), settings), settings))}>
              <Text style={[styles.fabText, { color: theme.accentText }]}>{`+ ${tr.add}`}</Text>
            </Pressable>
          )}
        </View>
        {draft ? (
          // Klavye kapalıyken çubuk telefonun gezinme çubuğunun altında kalmasın.
          <View style={{ paddingBottom: keyboardVisible ? 0 : insets.bottom }}>
            <EntryBar
              draft={draft}
              suggestions={suggestions}
              conflicts={findOverlaps(draft, appointments)}
              onChange={setDraft}
              onSave={save}
              onMore={openFullForm}
              onCancel={() => setDraft(null)}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
      {picking ? <DatePick value={date} onPick={setDate} onClose={() => setPicking(false)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: sizes.pad, paddingVertical: 4 },
  headerButton: {
    minHeight: sizes.touch,
    paddingHorizontal: 14,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: { fontSize: 15, fontWeight: '600' },
  headerLink: { minHeight: sizes.touch, minWidth: 40, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 16,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  fabText: { fontSize: 17, fontWeight: '700' },
});
