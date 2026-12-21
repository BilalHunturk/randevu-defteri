import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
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
  /** Soldan sağa seçenekler; verilmezse düz randevununkiler. */
  reactions?: readonly Reaction[];
  onPick(reaction: Reaction): void;
  onClose(): void;
}

const ITEMS: Record<Reaction, { icon: ComponentProps<typeof Ionicons>['name']; label: string }> = {
  noShow: { icon: 'close', label: tr.statusNoShow },
  done: { icon: 'checkmark', label: tr.statusDone },
  cancelled: { icon: 'ban-outline', label: tr.statusCancelled },
  delete: { icon: 'trash-outline', label: tr.delete },
  tomorrow: { icon: 'arrow-forward', label: tr.tomorrow },
  waiting: { icon: 'hourglass-outline', label: tr.toWaiting },
  pickDay: { icon: 'calendar-outline', label: tr.pickDay },
};

/**
 * Randevuya basılı tutunca kartın üstünde açılan çubuk (WhatsApp'taki tepki çubuğu gibi).
 * Parmak kaldırılmadan kaydırılıp bırakılarak ya da dokunarak seçilir.
 */
export function ReactionBar({ appointment, top, width, hovered, reactions = REACTIONS, onPick, onClose }: Props) {
  const theme = useTheme();
  const g = barGeometry(width, top);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable testID="menu-backdrop" style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} />
      <View
        style={[
          styles.bar,
          { left: g.left, top: g.top, width: g.width, height: g.height, backgroundColor: theme.card, borderColor: theme.border },
        ]}>
        {reactions.map((reaction, i) => {
          const item = ITEMS[reaction];
          const isHovered = hovered === i;
          const isStatus = reaction === 'noShow' || reaction === 'done' || reaction === 'cancelled';
          const isCurrent = isStatus && appointment.status === reaction;
          const danger = reaction === 'delete';
          // Her durum seçeneği kendi rengindedir; mevcut durum o renkle dolu görünür. Erteleme seçenekleri vurgu rengindedir.
          const color = danger ? theme.danger : isStatus ? theme.status[reaction].strong : theme.accent;
          const ink = isCurrent ? '#FFFFFF' : color;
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
                // Arka planı sonradan eklenen görünümde Android yuvarlak köşeyi uygulamıyor;
                // durum değişince görünüm yeniden oluşturulur (WeekStrip'teki gibi).
                key={`${isHovered}-${isCurrent}`}
                style={[
                  styles.bubble,
                  isCurrent && { backgroundColor: color },
                  isHovered && styles.bubbleHovered,
                  isHovered && !isCurrent && { backgroundColor: theme.surface },
                ]}>
                <Ionicons name={item.icon} size={isHovered ? 30 : 24} color={ink} />
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: isHovered || danger ? color : theme.textMuted }, isHovered && styles.labelHovered]}>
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
  bubbleHovered: { width: 58, height: 58, borderRadius: 29, marginTop: -14 },
  label: { fontSize: 11, marginTop: 1 },
  labelHovered: { fontWeight: '700' },
});
