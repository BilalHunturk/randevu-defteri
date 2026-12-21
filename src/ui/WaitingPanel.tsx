import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatShortDate } from '@/strings/format';
import { tr } from '@/strings/tr';
import type { Firm, WaitingItem } from '@/visits/types';

import { sizes, useTheme } from './theme';

interface Props {
  items: WaitingItem[];
  open: boolean;
  onToggle(): void;
  onOpenFirm(id: string): void;
  /** Satıra basılı tutulunca: firma parmakla birlikte sürüklenmeye başlar. */
  onStartDrag(firm: Firm, pageX: number, pageY: number): void;
  /** Sürükleme sürerken panel görünmez olur ama yerinde kalır: parmağın dokunma olayları kesilmesin. */
  hidden?: boolean;
}

/**
 * Sağ kenarda bekleyenler sekmesi; açılınca bekleyen firmaların listesi. Bir firma basılı tutulup
 * hafta şeridindeki bir güne, Saatsiz satırına ya da bir saate sürüklenir.
 */
export function WaitingPanel({ items, open, onToggle, onOpenFirm, onStartDrag, hidden = false }: Props) {
  const theme = useTheme();
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, hidden && styles.hidden]}>
      <Pressable
        testID="waiting-tab"
        accessibilityRole="button"
        accessibilityLabel={`${tr.waiting}: ${items.length}`}
        accessibilityState={{ expanded: open }}
        style={[styles.tab, { backgroundColor: theme.accent, right: open ? PANEL_WIDTH : 0 }]}
        onPress={onToggle}>
        <Ionicons name={open ? 'chevron-forward' : 'hourglass-outline'} size={18} color={theme.accentText} />
        <Text style={[styles.tabCount, { color: theme.accentText }]}>{items.length}</Text>
      </Pressable>
      {open ? (
        <View style={[styles.panel, { backgroundColor: theme.card, borderLeftColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.textMuted }]}>{tr.waiting.toLocaleUpperCase('tr')}</Text>
          <FlatList
            data={items}
            scrollEnabled={!hidden}
            keyExtractor={(i) => i.firm.id}
            ListEmptyComponent={<Text style={[styles.empty, { color: theme.textMuted }]}>{tr.noWaiting}</Text>}
            renderItem={({ item }) => (
              <Pressable
                testID={`waiting-${item.firm.id}`}
                accessibilityRole="button"
                accessibilityHint={tr.waitingDragHint}
                delayLongPress={400}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: theme.border },
                  pressed && { backgroundColor: theme.surface },
                ]}
                onPress={() => onOpenFirm(item.firm.id)}
                onLongPress={(e) => onStartDrag(item.firm, e?.nativeEvent?.pageX ?? 0, e?.nativeEvent?.pageY ?? 0)}>
                <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>
                  {item.firm.name}
                </Text>
                <View style={styles.meta}>
                  <Text style={[styles.metaText, { color: theme.textMuted }]}>
                    {item.lastVisit ? tr.lastVisit(formatShortDate(item.lastVisit)) : tr.neverVisited}
                  </Text>
                  {item.reason === 'monthly' ? (
                    <Text style={[styles.tag, { color: theme.accent, backgroundColor: theme.accentSoft }]}>
                      {tr.monthlyTag}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        </View>
      ) : null}
    </View>
  );
}

const PANEL_WIDTH = 220;

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  tab: {
    position: 'absolute',
    top: '40%',
    minHeight: 64,
    width: 36,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    elevation: 6,
  },
  tabCount: { fontSize: 14, fontWeight: '800' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: PANEL_WIDTH,
    borderLeftWidth: StyleSheet.hairlineWidth,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: -2, height: 0 },
  },
  title: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, padding: sizes.pad, paddingBottom: 6 },
  empty: { fontSize: 14, paddingHorizontal: sizes.pad },
  row: { paddingHorizontal: 12, paddingVertical: 10, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaText: { fontSize: 12 },
  tag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, overflow: 'hidden' },
});
