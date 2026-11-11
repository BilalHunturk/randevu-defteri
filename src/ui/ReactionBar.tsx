import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Appointment } from '@/domain/types';
import { tr } from '@/strings/tr';

import { barGeometry, REACTIONS, type Reaction } from './reactionGeometry';
import { useTheme } from './theme';

interface Props {
  appointment: Appointment;
  /** Çubuğun üst kenarı, bu bileşeni içeren alana göre. */
  top: number;
  width: number;
  /** Parmağın üstünde durduğu seçenek (sürükleme sırasında). */
  hovered: number | null;
  onPick(reaction: Reaction): void;
  onClose(): void;
}

const ITEMS: Record<Reaction, { icon: string; label: string }> = {
  noShow: { icon: '✕', label: tr.statusNoShow },
  done: { icon: '✓', label: tr.statusDone },
  cancelled: { icon: '⊘', label: tr.statusCancelled },
  delete: { icon: '🗑', label: tr.delete },
};

/**
 * Randevuya basılı tutunca kartın üstünde açılan çubuk (WhatsApp'taki tepki çubuğu gibi).
 * Parmak kaldırılmadan kaydırılıp bırakılarak ya da dokunarak seçilir.
 */
export function ReactionBar({ appointment, top, width, hovered, onPick, onClose }: Props) {
  const theme = useTheme();
  const g = barGeometry(width, top);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable testID="menu-backdrop" style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
      <View
        style={[
          styles.bar,
          { left: g.left, top: g.top, width: g.width, height: g.height, backgroundColor: theme.bg, borderColor: theme.border },
        ]}>
        {REACTIONS.map((reaction, i) => {
          const item = ITEMS[reaction];
          const isHovered = hovered === i;
          const isCurrent = reaction !== 'delete' && appointment.status === reaction;
          const danger = reaction === 'delete';
          const ink = danger ? theme.danger : isCurrent ? theme.accentText : theme.text;
          return (
            <Pressable
              key={reaction}
              testID={`menu-${reaction}`}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isHovered, checked: isCurrent }}
              style={styles.item}
              onPress={() => onPick(reaction)}>
              <View
                style={[
                  styles.bubble,
                  isCurrent && { backgroundColor: theme.accent },
                  isHovered && styles.bubbleHovered,
                  isHovered && !isCurrent && { backgroundColor: theme.surface },
                ]}>
                <Text style={[styles.icon, { color: ink }]}>{item.icon}</Text>
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: danger ? theme.danger : theme.textMuted }, isHovered && styles.labelHovered]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.25)' },
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    borderRadius: 38,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bubble: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // Ölçek dönüşümü Android'de yuvarlak arka planı kare çiziyordu; boyut doğrudan büyütülür.
  bubbleHovered: { width: 58, height: 58, borderRadius: 29, marginTop: -14 },
  icon: { fontSize: 22, fontWeight: '700' },
  label: { fontSize: 11, marginTop: 1 },
  labelHovered: { fontWeight: '700' },
});
