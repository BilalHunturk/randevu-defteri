import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

const STEPS = [
  { delta: -60, label: tr.stepMinusHour },
  { delta: -5, label: tr.stepMinusFive },
  { delta: 5, label: tr.stepPlusFive },
  { delta: 60, label: tr.stepPlusHour },
] as const;

/** Saat ya da süreyi 5 dakika ve 1 saatlik adımlarla ayarlayan dört düğme. */
export function Stepper({ onStep, idPrefix }: { onStep(delta: number): void; idPrefix?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {STEPS.map((step) => (
        <Pressable
          key={step.delta}
          testID={idPrefix ? `${idPrefix}-${step.delta}` : undefined}
          accessibilityRole="button"
          style={[styles.button, { borderColor: theme.border, backgroundColor: theme.surface }]}
          onPress={() => onStep(step.delta)}>
          <Text style={[styles.label, { color: theme.text }]}>{step.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, flex: 1 },
  button: {
    flex: 1,
    minHeight: sizes.touch,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
