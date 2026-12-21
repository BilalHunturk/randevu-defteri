import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { rowStartFor, type DayRow } from '@/domain/dayRows';
import { formatMinutes } from '@/domain/time';
import type { Appointment } from '@/domain/types';
import { tr } from '@/strings/tr';

import type { Rect } from './dropTarget';
import { sizes, useTheme, type Theme } from './theme';

/** Sürükle-bırak için sayfanın dışarıya açtığı işlemler. */
export interface DayPageHandle {
  /** Sayfanın ekrandaki yeri (dokunma olaylarının pageX/pageY'siyle aynı koordinatta). */
  measurePage(): Promise<Rect>;
  /** Verilen sayfa yerine göre Saatsiz satırı ve saat satırlarının o anki yeri (kaydırma hesaba katılır). */
  zonesIn(page: Rect): { untimed: Rect | null; rows: { startMinutes: number; rect: Rect }[] };
  scrollBy(dy: number): void;
}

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
  /** O günün saatsiz kayıtları; sayfanın en üstündeki Saatsiz satırında çizilir. */
  untimed?: Appointment[];
  /** Saatsiz satırı görünsün mü (firma varsa ya da o gün saatsiz kayıt varsa). */
  showUntimed?: boolean;
  onAddUntimed?(): void;
  handle?: Ref<DayPageHandle>;
}

const TIME_COLUMN = 64;
const STRIPE = 4;

/** Defter sayfası: yukarıdan aşağı saat dilimleri. Tam saatler öne çıkar. */
export function DayPage({
  rows,
  onAddAt,
  onOpen,
  onToggleDone,
  onMenu,
  scrollEnabled = true,
  nowMinutes = null,
  focus = null,
  untimed = [],
  showUntimed = false,
  onAddUntimed,
  handle,
}: Props) {
  const theme = useTheme();
  const slot = rows.length > 1 ? rows[1].startMinutes - rows[0].startMinutes : 0;

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowY = useRef(new Map<number, number>());
  const rowHeight = useRef(new Map<number, number>());
  const untimedBox = useRef<{ y: number; height: number } | null>(null);
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const viewHeight = useRef(0);
  const pending = useRef<number | null>(null);

  useImperativeHandle(
    handle,
    () => ({
      measurePage: () =>
        new Promise<Rect>((resolve) => {
          // measure, dokunma olaylarıyla aynı koordinatı (pageY) verir; measureInWindow durum çubuğunu hesaba katmıyor.
          const view = scroll.current;
          if (!view) return resolve({ x: 0, y: 0, width: 0, height: 0 });
          view.measure((_x, _y, width, height, pageX, pageY) => resolve({ x: pageX, y: pageY, width, height }));
        }),
      zonesIn(page) {
        const top = page.y - scrollY.current;
        const box = untimedBox.current;
        return {
          untimed: showUntimed && box ? { x: page.x, y: top + box.y, width: page.width, height: box.height } : null,
          rows: rows.flatMap((r) => {
            const y = rowY.current.get(r.startMinutes);
            const height = rowHeight.current.get(r.startMinutes);
            if (y === undefined || height === undefined) return [];
            return [{ startMinutes: r.startMinutes, rect: { x: page.x, y: top + y, width: page.width, height } }];
          }),
        };
      },
      scrollBy(dy) {
        const max = Math.max(0, contentHeight.current - viewHeight.current);
        const next = Math.min(max, Math.max(0, scrollY.current + dy));
        if (next === scrollY.current) return;
        scrollY.current = next;
        scroll.current?.scrollTo({ y: next, animated: false });
      },
    }),
    [rows, showUntimed],
  );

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
      scrollEventThrottle={16}
      onScroll={(e) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
      }}
      onLayout={(e) => {
        viewHeight.current = e.nativeEvent.layout.height;
      }}
      onContentSizeChange={(_w, h) => {
        contentHeight.current = h;
      }}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.content}>
      {showUntimed ? (
        <View
          testID="untimed-row"
          style={[styles.row, styles.untimedRow, { borderBottomColor: theme.line }]}
          onLayout={(e) => {
            untimedBox.current = { y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height };
          }}>
          <Text style={[styles.untimedLabel, { color: theme.textMuted }]}>{tr.untimed}</Text>
          <View style={styles.content2}>
            <View style={styles.cards}>
              {untimed.map((a) => (
                <Card
                  key={a.id}
                  a={a}
                  theme={theme}
                  showTime={false}
                  onOpen={onOpen}
                  onToggleDone={onToggleDone}
                  onMenu={onMenu}
                />
              ))}
            </View>
            <Pressable
              testID="untimed-add"
              accessibilityRole="button"
              accessibilityLabel={tr.addUntimed}
              style={({ pressed }) => [untimed.length > 0 ? styles.addMore : styles.emptySlot, pressed && { backgroundColor: theme.accentSoft }]}
              onPress={() => onAddUntimed?.()}>
              {untimed.length > 0 ? <Ionicons name="add" size={22} color={theme.textFaint} /> : null}
            </Pressable>
          </View>
        </View>
      ) : null}
      {rows.map((row) => {
        const time = formatMinutes(row.startMinutes);
        const isHour = row.startMinutes % 60 === 0;
        return (
          <View
            key={row.startMinutes}
            testID={`row-${row.startMinutes}`}
            style={[styles.row, { borderTopColor: isHour ? theme.line : theme.lineSoft }]}
            onLayout={(e) => {
              rowY.current.set(row.startMinutes, e.nativeEvent.layout.y);
              rowHeight.current.set(row.startMinutes, e.nativeEvent.layout.height);
              if (pending.current === row.startMinutes) scrollToRow(row.startMinutes);
            }}>
            <Text style={isHour ? [styles.hour, { color: theme.text }] : [styles.quarter, { color: theme.textFaint }]}>
              {time}
            </Text>
            <View style={styles.content2}>
              {row.continuing.length > 0 ? (
                // Daha önce başlayıp süren randevular, kartın şeridinin devamı olarak çizilir.
                <View pointerEvents="none" style={styles.stripes}>
                  {row.continuing.map((a) => (
                    <View key={a.id} style={[styles.stripe, { backgroundColor: theme.status[a.status].strong }]} />
                  ))}
                </View>
              ) : null}
              {row.starting.length === 0 ? (
                <Pressable
                  testID={`slot-${row.startMinutes}`}
                  accessibilityRole="button"
                  accessibilityLabel={tr.addAt(time)}
                  style={({ pressed }) => [styles.emptySlot, pressed && { backgroundColor: theme.accentSoft }]}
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
                        showTime={a.startMinutes !== row.startMinutes || (a.durationMinutes ?? 0) > slot}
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
                    style={({ pressed }) => [styles.addMore, pressed && { backgroundColor: theme.accentSoft }]}
                    onPress={() => onAddAt(row.startMinutes)}>
                    <Ionicons name="add" size={22} color={theme.textFaint} />
                  </Pressable>
                </>
              )}
            </View>
            {nowRow === row.startMinutes && nowMinutes !== null ? (
              <View
                testID="now-line"
                pointerEvents="none"
                style={[styles.now, { top: `${((nowMinutes - row.startMinutes) / (slot || 1440)) * 100}%` }]}>
                <View style={[styles.nowDot, { backgroundColor: theme.danger }]} />
                <View style={[styles.nowLine, { backgroundColor: theme.danger }]} />
              </View>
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
  const color = theme.status[a.status];
  const done = a.status === 'done';
  const cancelled = a.status === 'cancelled';
  const faded = cancelled || a.status === 'noShow';

  const timeNote =
    props.showTime && a.startMinutes !== null && a.durationMinutes !== null
      ? `${formatMinutes(a.startMinutes)}–${formatMinutes(a.startMinutes + a.durationMinutes)}`
      : null;
  const statusNote = cancelled ? tr.statusCancelled : a.status === 'noShow' ? tr.statusNoShow : null;

  return (
    <Pressable
      testID={`appt-${a.id}`}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: color.soft, borderLeftColor: color.strong },
        // Taslak: henüz onaylanmamış, kesik kenarlı ve soluk.
        a.isDraft && [styles.draft, { borderColor: color.strong }],
        pressed && styles.cardPressed,
      ]}
      onPress={() => props.onOpen(a.id)}
      delayLongPress={400}
      onLongPress={onMenu ? (e) => onMenu(a.id, e?.nativeEvent?.pageY ?? 0) : undefined}>
      <Pressable
        testID={`tick-${a.id}`}
        accessibilityRole="checkbox"
        accessibilityLabel={tr.markDone}
        accessibilityState={{ checked: done }}
        hitSlop={4}
        style={styles.tickArea}
        onPress={() => props.onToggleDone(a.id)}>
        <View
          style={[
            styles.tick,
            { borderColor: done ? color.strong : theme.textFaint, backgroundColor: done ? color.strong : 'transparent' },
          ]}>
          {done ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
        </View>
      </Pressable>
      <View style={styles.cardText}>
        <Text
          numberOfLines={2}
          style={[styles.title, { color: faded ? theme.textMuted : theme.text }, cancelled && styles.struck]}>
          {a.text}
        </Text>
        {timeNote || statusNote || a.isDraft ? (
          <View style={styles.notes}>
            {a.isDraft ? (
              <Text testID={`draft-${a.id}`} style={[styles.note, styles.statusNote, { color: theme.textMuted }]}>
                {tr.draft}
              </Text>
            ) : null}
            {timeNote ? <Text style={[styles.note, { color: theme.textMuted }]}>{timeNote}</Text> : null}
            {statusNote ? (
              <Text style={[styles.note, styles.statusNote, { color: color.strong }]}>{statusNote}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 112 },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: sizes.rowMin,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hour: {
    width: TIME_COLUMN,
    paddingTop: 8,
    paddingLeft: sizes.pad,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  quarter: {
    width: TIME_COLUMN,
    paddingTop: 9,
    paddingLeft: sizes.pad,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  content2: { flex: 1, flexDirection: 'row' },
  stripes: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row', gap: 3 },
  stripe: { width: STRIPE, opacity: 0.55 },
  emptySlot: { flex: 1, minHeight: sizes.rowMin },
  untimedRow: { borderTopWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  untimedLabel: { width: TIME_COLUMN, paddingTop: 9, paddingLeft: sizes.pad, fontSize: 12, fontWeight: '700' },
  cards: { flex: 1, paddingVertical: 4, gap: 4 },
  addMore: { width: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  now: { position: 'absolute', left: TIME_COLUMN - 6, right: 0, height: 10, marginTop: -5, flexDirection: 'row', alignItems: 'center' },
  nowDot: { width: 10, height: 10, borderRadius: 5 },
  nowLine: { flex: 1, height: 2 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.touch,
    borderRadius: 10,
    borderLeftWidth: STRIPE,
    paddingRight: 12,
  },
  cardPressed: { opacity: 0.75 },
  draft: { opacity: 0.6, borderStyle: 'dashed', borderWidth: 1 },
  tickArea: { width: 44, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, paddingVertical: 8 },
  title: { fontSize: 16, fontWeight: '600' },
  struck: { textDecorationLine: 'line-through' },
  notes: { flexDirection: 'row', gap: 8, marginTop: 2 },
  note: { fontSize: 13, fontVariant: ['tabular-nums'] },
  statusNote: { fontWeight: '700' },
});
