import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildDayRows } from '@/domain/dayRows';
import { canSave, defaultStartForAdd, newDraft, stepStart, type EntryDraft } from '@/domain/entryDraft';
import { findOverlaps } from '@/domain/overlap';
import { foldText } from '@/domain/textFold';
import { addDays, toDateKey, weekOf } from '@/domain/time';
import type { Appointment, AppointmentStatus, Suggestion } from '@/domain/types';
import { useDayAppointments, useMutations, useRepos, useSettings, useWeekCounts } from '@/state/AppData';
import { formatDayTitle } from '@/strings/format';
import { tr } from '@/strings/tr';
import { AppointmentMenu } from '@/ui/AppointmentMenu';
import { DatePick } from '@/ui/DatePick';
import { DayPage } from '@/ui/DayPage';
import { EntryBar } from '@/ui/EntryBar';
import { sizes, useTheme } from '@/ui/theme';
import { UndoBar } from '@/ui/UndoBar';
import { useHorizontalSwipe } from '@/ui/useHorizontalSwipe';
import { useKeyboardVisible } from '@/ui/useKeyboardVisible';
import { WeekStrip } from '@/ui/WeekStrip';

const UNDO_MS = 5000;

const UNDO_MESSAGE: Record<AppointmentStatus, string> = {
  done: tr.undoDone,
  noShow: tr.undoNoShow,
  cancelled: tr.undoCancelled,
  planned: tr.undoPlanned,
};

function minutesOfDay(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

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
  const [nowMinutes, setNowMinutes] = useState(minutesOfDay);
  const [focus, setFocus] = useState<{ minutes: number; token: number } | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ message: string; run: () => Promise<unknown> } | null>(null);

  /** Gün sayfasını verilen saatin satırına kaydırır. */
  const focusOn = useCallback(
    (minutes: number) => setFocus((f) => ({ minutes, token: (f?.token ?? 0) + 1 })),
    [],
  );

  // "Şimdi" çizgisi dakikayı izler.
  useEffect(() => {
    const timer = setInterval(() => setNowMinutes(minutesOfDay()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Bugünün sayfası açıldığında şu anki saate gelir.
  useEffect(() => {
    if (date === today) focusOn(minutesOfDay());
  }, [date, today, focusOn]);

  // "Geri al" çubuğu birkaç saniye sonra kendiliğinden kaybolur.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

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
  const { create, update, remove, undoRemove } = useMutations();

  // Klavye açılınca sayfa küçülür; yazılan randevunun satırı klavyenin arkasında kalmasın.
  const entryStart = draftState?.startMinutes ?? null;
  useEffect(() => {
    if (!keyboardVisible || entryStart === null) return;
    const timer = setTimeout(() => focusOn(entryStart), 80);
    return () => clearTimeout(timer);
  }, [keyboardVisible, entryStart, focusOn]);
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

  const menuAppointment = menuId ? (appointments.find((a) => a.id === menuId) ?? null) : null;

  /** Menüden durum değiştirir ve birkaç saniyeliğine geri almayı sunar. */
  async function setStatusFromMenu(a: Appointment, status: AppointmentStatus) {
    setMenuId(null);
    await update(a.id, { status });
    setUndo({ message: UNDO_MESSAGE[status], run: () => update(a.id, { status: a.status }) });
  }

  /** Menüden siler; onay sormaz, yerine geri almayı sunar. */
  async function removeFromMenu(a: Appointment) {
    setMenuId(null);
    await remove(a.id);
    setUndo({ message: tr.undoDeleted, run: () => undoRemove(a.id) });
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
            onPress={() => {
              setDate(today);
              focusOn(minutesOfDay());
            }}>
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
            onMenu={setMenuId}
            nowMinutes={date === today ? nowMinutes : null}
            focus={focus}
          />
          {undo ? (
            <View style={[styles.undo, { bottom: draft ? 8 : insets.bottom + 88 }]}>
              <UndoBar
                message={undo.message}
                onUndo={() => {
                  void undo.run();
                  setUndo(null);
                }}
              />
            </View>
          ) : null}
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
      {menuAppointment ? (
        <AppointmentMenu
          appointment={menuAppointment}
          onStatus={(status) => void setStatusFromMenu(menuAppointment, status)}
          onDelete={() => void removeFromMenu(menuAppointment)}
          onClose={() => setMenuId(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  undo: { position: 'absolute', left: 16, right: 16 },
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
