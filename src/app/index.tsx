import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buildDayRows } from '@/domain/dayRows';
import { addDays, fromDateKey, toDateKey, weekOf } from '@/domain/time';
import { useDayAppointments, useMutations, useSettings, useWeekCounts } from '@/state/AppData';
import { tr } from '@/strings/tr';
import { DatePick } from '@/ui/DatePick';
import { DayPage } from '@/ui/DayPage';
import { sizes, useTheme } from '@/ui/theme';
import { useHorizontalSwipe } from '@/ui/useHorizontalSwipe';
import { WeekStrip } from '@/ui/WeekStrip';

/** Ana ekran: bugünün sayfası. */
export default function DayScreen() {
  const theme = useTheme();
  const [today, setToday] = useState(() => toDateKey(new Date()));
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);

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

  const settings = useSettings();
  const appointments = useDayAppointments(date);
  const counts = useWeekCounts(weekOf(date));
  const { update } = useMutations();
  const swipe = useHorizontalSwipe((direction) => setDate((d) => addDays(d, direction)));

  const rows = buildDayRows(settings, appointments);
  const day = fromDateKey(date);
  const title = `${day.getDate()} ${tr.months[day.getMonth()]} ${tr.weekdaysLong[(day.getDay() + 6) % 7]}`;

  function toggleDone(id: string) {
    const a = appointments.find((x) => x.id === id);
    if (a) void update(id, { status: a.status === 'done' ? 'planned' : 'done' });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bg }]} edges={['top', 'left', 'right']}>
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
      </View>
      <WeekStrip
        selected={date}
        today={today}
        counts={counts}
        onSelect={setDate}
        onShiftWeek={(delta) => setDate((d) => addDays(d, delta * 7))}
        onPickDate={() => setPicking(true)}
      />
      <View {...swipe} style={styles.page}>
        <DayPage rows={rows} onAddAt={() => {}} onOpen={() => {}} onToggleDone={toggleDone} />
      </View>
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
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  page: { flex: 1 },
});
