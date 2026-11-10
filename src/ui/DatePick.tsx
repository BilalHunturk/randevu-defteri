import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fromDateKey, toDateKey } from '@/domain/time';
import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

interface Props {
  /** 'YYYY-MM-DD' */
  value: string;
  onPick(date: string): void;
  onClose(): void;
}

/** Takvimden tarih seçtirir. Android'de sistem penceresi, iOS'ta sayfa içi takvim. */
export function DatePick({ value, onPick, onClose }: Props) {
  const theme = useTheme();
  const [draft, setDraft] = useState(() => fromDateKey(value));

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        value={fromDateKey(value)}
        mode="date"
        onValueChange={(_event, date) => {
          onClose();
          onPick(toDateKey(date));
        }}
        onDismiss={onClose}
      />
    );
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.bg }]} onPress={() => {}}>
          <DateTimePicker
            value={draft}
            mode="date"
            display="inline"
            onValueChange={(_event, date) => setDraft(date)}
          />
          <Pressable
            accessibilityRole="button"
            style={[styles.ok, { backgroundColor: theme.accent }]}
            onPress={() => {
              onClose();
              onPick(toDateKey(draft));
            }}>
            <Text style={[styles.okText, { color: theme.accentText }]}>{tr.ok}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: sizes.pad },
  sheet: { borderRadius: sizes.radius, padding: sizes.pad },
  ok: { minHeight: sizes.touch, borderRadius: sizes.radius, alignItems: 'center', justifyContent: 'center' },
  okText: { fontSize: 16, fontWeight: '600' },
});
