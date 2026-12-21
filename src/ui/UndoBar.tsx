import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/strings/tr';

import { sizes } from './theme';

/** Az önceki işlemi birkaç saniyeliğine geri almayı sunan çubuk; geri alma yoksa yalnızca bilgi verir. */
export function UndoBar({ message, onUndo }: { message: string; onUndo?(): void }) {
  return (
    <View style={styles.bar}>
      <Text numberOfLines={1} style={styles.message}>
        {message}
      </Text>
      {onUndo ? (
        <Pressable testID="undo-button" accessibilityRole="button" style={styles.button} onPress={onUndo}>
          <Text style={styles.buttonText}>{tr.undo}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// Açık ve koyu temada aynı: koyu zemin, her ikisinde de sayfadan ayrışır.
const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingLeft: 16,
    borderRadius: sizes.radius,
    backgroundColor: '#2B3038',
    elevation: 4,
  },
  message: { flex: 1, color: '#FFFFFF', fontSize: 15 },
  button: { minHeight: 56, paddingHorizontal: 16, justifyContent: 'center' },
  buttonText: { color: '#8AB8FF', fontSize: 15, fontWeight: '700' },
});
