import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fromDateKey, weekOf } from '@/domain/time';
import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';
import { useHorizontalSwipe } from './useHorizontalSwipe';

interface Props {
  selected: string;
  today: string;
  counts: Record<string, number>;
  onSelect(date: string): void;
  onShiftWeek(delta: -1 | 1): void;
  onPickDate(): void;
}

/** Seçili günün haftası; her günün randevu sayısıyla. */
export function WeekStrip({ selected, today, counts, onSelect, onShiftWeek, onPickDate }: Props) {
  const theme = useTheme();
  const swipe = useHorizontalSwipe(onShiftWeek);
  const current = fromDateKey(selected);

  return (
    <View {...swipe} style={[styles.wrap, { borderColor: theme.border }]}>
      <View style={styles.head}>
        <Pressable
          testID="week-prev"
          accessibilityRole="button"
          accessibilityLabel={tr.prevWeek}
          style={styles.arrow}
          onPress={() => onShiftWeek(-1)}>
          <Text style={[styles.arrowText, { color: theme.accent }]}>‹</Text>
        </Pressable>
        <Pressable
          testID="month-label"
          accessibilityRole="button"
          accessibilityHint={tr.pickDate}
          style={styles.month}
          onPress={onPickDate}>
          <Text style={[styles.monthText, { color: theme.text }]}>
            {`${tr.months[current.getMonth()]} ${current.getFullYear()}`}
          </Text>
        </Pressable>
        <Pressable
          testID="week-next"
          accessibilityRole="button"
          accessibilityLabel={tr.nextWeek}
          style={styles.arrow}
          onPress={() => onShiftWeek(1)}>
          <Text style={[styles.arrowText, { color: theme.accent }]}>›</Text>
        </Pressable>
      </View>
      <View style={styles.days}>
        {weekOf(selected).map((key, i) => {
          const isSelected = key === selected;
          const isToday = key === today;
          const count = counts[key] ?? 0;
          const ink = isSelected ? theme.accentText : theme.text;
          return (
            <Pressable
              key={key}
              testID={`day-${key}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.day,
                isSelected && { backgroundColor: theme.accent },
                !isSelected && isToday && { borderColor: theme.accent, borderWidth: 1.5 },
              ]}
              onPress={() => onSelect(key)}>
              <Text style={[styles.dayName, { color: isSelected ? theme.accentText : theme.textMuted }]}>
                {tr.weekdaysShort[i]}
              </Text>
              <Text style={[styles.dayNumber, { color: ink }]}>{fromDateKey(key).getDate()}</Text>
              <Text style={[styles.count, { color: isSelected ? theme.accentText : theme.accent }]}>
                {count > 0 ? String(count) : ' '}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 28, lineHeight: 30 },
  month: { minHeight: sizes.touch, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  monthText: { fontSize: 16, fontWeight: '600' },
  days: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    minHeight: 64,
    borderRadius: sizes.radius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dayName: { fontSize: 12 },
  dayNumber: { fontSize: 18, fontWeight: '600' },
  count: { fontSize: 12, fontWeight: '700' },
});
