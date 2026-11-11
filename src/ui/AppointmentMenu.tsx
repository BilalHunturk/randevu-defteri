import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMinutes } from '@/domain/time';
import type { Appointment, AppointmentStatus } from '@/domain/types';
import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

interface Props {
  appointment: Appointment;
  onStatus(status: AppointmentStatus): void;
  onDelete(): void;
  onClose(): void;
}

const STATUSES: { status: AppointmentStatus; label: string }[] = [
  { status: 'done', label: tr.statusDone },
  { status: 'noShow', label: tr.statusNoShow },
  { status: 'cancelled', label: tr.statusCancelled },
];

/** Randevuya uzun basınca açılan hızlı menü: durum ve silme, ayrıntı ekranına girmeden. */
export function AppointmentMenu({ appointment, onStatus, onDelete, onClose }: Props) {
  const theme = useTheme();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable testID="menu-backdrop" style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.bg }]} onPress={() => {}}>
          <Text style={[styles.when, { color: theme.textMuted }]}>{formatMinutes(appointment.startMinutes)}</Text>
          <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
            {appointment.text}
          </Text>
          <View style={styles.row}>
            {STATUSES.map(({ status, label }) => {
              const selected = appointment.status === status;
              return (
                <Pressable
                  key={status}
                  testID={`menu-${status}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.button,
                    { borderColor: selected ? theme.accent : theme.border },
                    selected && { backgroundColor: theme.accent },
                  ]}
                  onPress={() => onStatus(selected ? 'planned' : status)}>
                  <Text style={[styles.buttonText, { color: selected ? theme.accentText : theme.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            testID="menu-delete"
            accessibilityRole="button"
            style={[styles.button, styles.delete, { borderColor: theme.danger }]}
            onPress={onDelete}>
            <Text style={[styles.buttonText, { color: theme.danger }]}>{tr.delete}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: {
    padding: sizes.pad,
    paddingBottom: 32,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    gap: 8,
  },
  when: { fontSize: 14, fontVariant: ['tabular-nums'] },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8 },
  button: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 8,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: { flex: 0, marginTop: 4 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
