import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { rowStartFor, type DayRow } from '@/domain/dayRows';
import { formatMinutes } from '@/domain/time';
import type { Appointment } from '@/domain/types';
import { tr } from '@/strings/tr';

import { sizes, useTheme, type Theme } from './theme';

interface Props {
  rows: DayRow[];
  onAddAt(startMinutes: number): void;
  onOpen(id: string): void;
  onToggleDone(id: string): void;
  /** Randevuya uzun basılınca; parmağın ekrandaki yüksekliğiyle. */
  onMenu?(id: string, pageY: number): void;
  /** false iken sayfa kaymaz (basılı tutup çubukta sürüklerken). */
  scrollEnabled?: boolean;
  /** Bugünün sayfasında şu anki saat; "şimdi" çizgisini çizer. */
  nowMinutes?: number | null;
  /** `token` her değiştiğinde sayfa bu saatin satırına kayar. */
  focus?: { minutes: number; token: number } | null;
}

/** Defter sayfası: yukarıdan aşağı saat dilimleri. */
export function DayPage({
  rows,
  onAddAt,
  onOpen,
  onToggleDone,
  onMenu,
  scrollEnabled = true,
  nowMinutes = null,
  focus = null,
}: Props) {
  const theme = useTheme();
  const slot = rows.length > 1 ? rows[1].startMinutes - rows[0].startMinutes : 0;

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowY = useRef(new Map<number, number>());
  const pending = useRef<number | null>(null);

  function scrollToRow(start: number) {
    const y = rowY.current.get(start);
    if (y === undefined) {
      // Satır henüz yerleşmedi; yerleşince kayılır.
      pending.current = start;
      return;
    }
    pending.current = null;
    // Bir satır yukarıdan başlat ki bağlam görünsün.
    scroll.current?.scrollTo({ y: Math.max(0, y - sizes.rowMin), animated: true });
  }

  const focusToken = focus?.token;
  useEffect(() => {
    if (!focus) return;
    const start = rowStartFor(rows, focus.minutes);
    if (start !== null) scrollToRow(start);
    // Yalnızca yeni bir odak isteği geldiğinde kayar; satırlar değişti diye kaymaz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusToken]);

  const last = rows[rows.length - 1];
  const nowRow =
    nowMinutes !== null && rows.length > 0 && nowMinutes >= rows[0].startMinutes && nowMinutes < last.startMinutes + (slot || 1440)
      ? rowStartFor(rows, nowMinutes)
      : null;

  return (
    <ScrollView
      ref={scroll}
      scrollEnabled={scrollEnabled}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.content}>
      {rows.map((row) => {
        const time = formatMinutes(row.startMinutes);
        const busy = row.continuing.length > 0;
        return (
          <View
            key={row.startMinutes}
            testID={`row-${row.startMinutes}`}
            style={[styles.row, { borderColor: theme.border, backgroundColor: busy ? theme.busy : theme.bg }]}
            onLayout={(e) => {
              rowY.current.set(row.startMinutes, e.nativeEvent.layout.y);
              if (pending.current === row.startMinutes) scrollToRow(row.startMinutes);
            }}>
            <Text style={[styles.time, { color: theme.textMuted }]}>{time}</Text>
            {row.starting.length === 0 ? (
              <Pressable
                testID={`slot-${row.startMinutes}`}
                accessibilityRole="button"
                accessibilityLabel={tr.addAt(time)}
                style={styles.emptySlot}
                onPress={() => onAddAt(row.startMinutes)}
              />
            ) : (
              <>
                <View style={styles.cards}>
                  {row.starting.map((a) => (
                    <Card
                      key={a.id}
                      a={a}
                      theme={theme}
                      showTime={a.startMinutes !== row.startMinutes || a.durationMinutes > slot}
                      onOpen={onOpen}
                      onToggleDone={onToggleDone}
                      onMenu={onMenu}
                    />
                  ))}
                </View>
                <Pressable
                  testID={`slot-${row.startMinutes}`}
                  accessibilityRole="button"
                  accessibilityLabel={tr.addAt(time)}
                  style={styles.addMore}
                  onPress={() => onAddAt(row.startMinutes)}>
                  <Text style={[styles.plus, { color: theme.textMuted }]}>+</Text>
                </Pressable>
              </>
            )}
            {nowRow === row.startMinutes && nowMinutes !== null ? (
              <View
                testID="now-line"
                pointerEvents="none"
                style={[
                  styles.nowLine,
                  { backgroundColor: theme.danger, top: `${((nowMinutes - row.startMinutes) / (slot || 1440)) * 100}%` },
                ]}
              />
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Card(props: {
  a: Appointment;
  theme: Theme;
  showTime: boolean;
  onOpen(id: string): void;
  onToggleDone(id: string): void;
  onMenu?(id: string, pageY: number): void;
}) {
  const { a, theme, onMenu } = props;
  const done = a.status === 'done';
  const cancelled = a.status === 'cancelled';
  const faded = done || cancelled || a.status === 'noShow';

  const notes: string[] = [];
  if (props.showTime) {
    notes.push(`${formatMinutes(a.startMinutes)}–${formatMinutes(a.startMinutes + a.durationMinutes)}`);
  }
  if (cancelled) notes.push(tr.statusCancelled);
  if (a.status === 'noShow') notes.push(tr.statusNoShow);

  return (
    <Pressable
      testID={`appt-${a.id}`}
      accessibilityRole="button"
      style={[styles.card, { backgroundColor: theme.surface }]}
      onPress={() => props.onOpen(a.id)}
      delayLongPress={400}
      onLongPress={onMenu ? (e) => onMenu(a.id, e?.nativeEvent?.pageY ?? 0) : undefined}>
      <Pressable
        testID={`tick-${a.id}`}
        accessibilityRole="checkbox"
        accessibilityLabel={tr.markDone}
        accessibilityState={{ checked: done }}
        style={styles.tickArea}
        onPress={() => props.onToggleDone(a.id)}>
        <View
          style={[
            styles.tick,
            { borderColor: done ? theme.accent : theme.textMuted, backgroundColor: done ? theme.accent : 'transparent' },
          ]}>
          {done ? <Text style={[styles.tickMark, { color: theme.accentText }]}>✓</Text> : null}
        </View>
      </Pressable>
      <View style={styles.cardText}>
        <Text
          numberOfLines={2}
          style={[
            styles.title,
            { color: faded ? theme.textMuted : theme.text },
            cancelled && styles.struck,
          ]}>
          {a.text}
        </Text>
        {notes.map((note) => (
          <Text key={note} style={[styles.note, { color: theme.textMuted }]}>
            {note}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 96 },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: sizes.rowMin,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  time: { width: 60, paddingTop: 10, paddingLeft: sizes.pad, fontSize: 14, fontVariant: ['tabular-nums'] },
  emptySlot: { flex: 1, minHeight: sizes.rowMin },
  cards: { flex: 1, paddingVertical: 4, gap: 4 },
  addMore: { width: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 22 },
  nowLine: { position: 'absolute', left: 56, right: 0, height: 2, borderRadius: 1 },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: sizes.radius, minHeight: sizes.touch },
  tickArea: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tickMark: { fontSize: 14, fontWeight: '700' },
  cardText: { flex: 1, paddingVertical: 8, paddingRight: 12 },
  title: { fontSize: 17, fontWeight: '500' },
  struck: { textDecorationLine: 'line-through' },
  note: { fontSize: 13, marginTop: 2 },
});
