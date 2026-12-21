import Ionicons from '@expo/vector-icons/Ionicons';
import { useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fromDateKey, weekOf } from '@/domain/time';
import { tr } from '@/strings/tr';

import type { Rect } from './dropTarget';
import { sizes, useTheme } from './theme';

/** Sürükle-bırak için: gün kutularının ekrandaki yeri. */
export interface WeekStripHandle {
  measureDays(): Promise<{ date: string; rect: Rect }[]>;
}
import { useHorizontalSwipe } from './useHorizontalSwipe';

interface Props {
  selected: string;
  today: string;
  /** Günlük kayıt sayısı; taslaklar da içindedir. */
  counts: Record<string, number>;
  /** Günlük taslak sayısı; soluk nokta olarak çizilir. */
  draftCounts?: Record<string, number>;
  /** Başlıkta "Ayı onayla" ya da "… hazırla" düğmesi. */
  action?: { label: string; onPress(): void } | null;
  onSelect(date: string): void;
  onShiftWeek(delta: -1 | 1): void;
  onPickDate(): void;
  handle?: Ref<WeekStripHandle>;
}

const MAX_DOTS = 3;

/** Seçili günün haftası; her günün altında randevu sayısı kadar nokta (en çok üç). */
export function WeekStrip({
  selected,
  today,
  counts,
  draftCounts = {},
  action = null,
  onSelect,
  onShiftWeek,
  onPickDate,
  handle,
}: Props) {
  const theme = useTheme();
  const dayRefs = useRef(new Map<string, ComponentRef<typeof View>>());
  useImperativeHandle(
    handle,
    () => ({
      measureDays: () =>
        Promise.all(
          weekOf(selected).map(
            (date) =>
              new Promise<{ date: string; rect: Rect } | null>((resolve) => {
                const view = dayRefs.current.get(date);
                if (!view) return resolve(null);
                view.measure((_x, _y, width, height, pageX, pageY) =>
                  resolve({ date, rect: { x: pageX, y: pageY, width, height } }),
                );
              }),
          ),
        ).then((list) => list.filter((d): d is { date: string; rect: Rect } => d !== null)),
    }),
    [selected],
  );
  const swipe = useHorizontalSwipe(onShiftWeek);
  const current = fromDateKey(selected);

  return (
    <View {...swipe} style={[styles.wrap, { borderBottomColor: theme.line }]}>
      <View style={styles.head}>
        <Pressable
          testID="month-label"
          accessibilityRole="button"
          accessibilityHint={tr.pickDate}
          style={styles.month}
          onPress={onPickDate}>
          <Text style={[styles.monthText, { color: theme.text }]}>
            {`${tr.months[current.getMonth()]} ${current.getFullYear()}`}
          </Text>
          <Ionicons name="chevron-down" size={16} color={theme.textMuted} />
        </Pressable>
        {action ? (
          <Pressable
            testID="month-action"
            accessibilityRole="button"
            style={[styles.action, { backgroundColor: theme.accentSoft }]}
            onPress={action.onPress}>
            <Text numberOfLines={1} style={[styles.actionText, { color: theme.accent }]}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.arrows}>
          <Pressable
            testID="week-prev"
            accessibilityRole="button"
            accessibilityLabel={tr.prevWeek}
            style={styles.arrow}
            onPress={() => onShiftWeek(-1)}>
            <Ionicons name="chevron-back" size={22} color={theme.accent} />
          </Pressable>
          <Pressable
            testID="week-next"
            accessibilityRole="button"
            accessibilityLabel={tr.nextWeek}
            style={styles.arrow}
            onPress={() => onShiftWeek(1)}>
            <Ionicons name="chevron-forward" size={22} color={theme.accent} />
          </Pressable>
        </View>
      </View>
      <View style={styles.days}>
        {weekOf(selected).map((key, i) => {
          const isSelected = key === selected;
          const isToday = key === today;
          const count = counts[key] ?? 0;
          const drafts = Math.min(draftCounts[key] ?? 0, count);
          // Önce kesinleşmiş kayıtlar, kalan yere taslaklar; toplam en çok üç nokta.
          const solid = Math.min(count - drafts, MAX_DOTS);
          const faint = Math.min(drafts, MAX_DOTS - solid);
          const day = fromDateKey(key).getDate();
          return (
            <Pressable
              key={key}
              ref={(view) => {
                if (view) dayRefs.current.set(key, view);
                else dayRefs.current.delete(key);
              }}
              testID={`day-${key}`}
              accessibilityRole="button"
              accessibilityLabel={`${tr.weekdaysLong[i]} ${day}${count > 0 ? `, ${tr.appointmentCount(count)}` : ''}`}
              accessibilityState={{ selected: isSelected }}
              style={styles.day}
              onPress={() => onSelect(key)}>
              <Text style={[styles.dayName, { color: isToday ? theme.accent : theme.textMuted }]}>
                {tr.weekdaysShort[i]}
              </Text>
              <View
                // Android, arka planı sonradan eklenen görünümde yuvarlak köşeyi uygulamayıp kare
                // çiziyordu. Görünüm durumu değişince yeniden oluşturulur; arka plan baştan gelir.
                key={`${isSelected}-${isToday}`}
                style={[
                  styles.circle,
                  isSelected && { backgroundColor: isToday ? theme.accent : theme.text },
                  !isSelected && isToday && { backgroundColor: theme.accentSoft },
                ]}>
                <Text
                  style={[
                    styles.dayNumber,
                    { color: isSelected ? theme.bg : isToday ? theme.accent : theme.text },
                  ]}>
                  {day}
                </Text>
              </View>
              <View style={styles.dots}>
                {Array.from({ length: solid }, (_, d) => (
                  <View key={d} testID={`dot-${key}`} style={[styles.dot, { backgroundColor: theme.accent }]} />
                ))}
                {Array.from({ length: faint }, (_, d) => (
                  <View
                    key={`d${d}`}
                    testID={`draftdot-${key}`}
                    style={[styles.dot, styles.draftDot, { borderColor: theme.accent }]}
                  />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 8, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: sizes.touch, paddingRight: 12 },
  monthText: { fontSize: 15, fontWeight: '600' },
  arrows: { flexDirection: 'row' },
  arrow: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', paddingVertical: 2, gap: 4 },
  dayName: { fontSize: 12, fontWeight: '600' },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: { fontSize: 17, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  draftDot: { borderWidth: 1, opacity: 0.7 },
  action: { flexShrink: 1, minHeight: 34, paddingHorizontal: 12, borderRadius: 17, justifyContent: 'center' },
  actionText: { fontSize: 14, fontWeight: '700' },
});
