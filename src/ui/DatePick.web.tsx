import { createElement } from 'react';
import { Modal, Pressable, StyleSheet, Text } from 'react-native';

import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

interface Props {
  /** 'YYYY-MM-DD' */
  value: string;
  onPick(date: string): void;
  onClose(): void;
}

/** Tarayıcı önizlemesi için tarih seçici (telefonda DatePick.tsx kullanılır). */
export function DatePick({ value, onPick, onClose }: Props) {
  const theme = useTheme();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.bg }]} onPress={() => {}}>
          {createElement('input', {
            type: 'date',
            defaultValue: value,
            style: { fontSize: 18, padding: 8 },
            onChange: (e: { target: { value: string } }) => {
              if (e.target.value) {
                onClose();
                onPick(e.target.value);
              }
            },
          })}
          <Pressable accessibilityRole="button" style={styles.ok} onPress={onClose}>
            <Text style={{ color: theme.accent, fontSize: 16, fontWeight: '600' }}>{tr.ok}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  sheet: { borderRadius: sizes.radius, padding: sizes.pad, gap: 8 },
  ok: { minHeight: sizes.touch, alignItems: 'center', justifyContent: 'center' },
});
