import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/strings/tr';

import { sizes, useTheme } from './theme';

const STEPS = [
  { delta: -60, label: tr.stepMinusHour },
  { delta: -5, label: tr.stepMinusFive },
  { delta: 5, label: tr.stepPlusFive },
  { delta: 60, label: tr.stepPlusHour },
] as const;

/**
 * Saat ya da süreyi 5 dakika ve 1 saatlik adımlarla ayarlayan dört düğme.
 * compact: değerin yanında duran küçük düğmeler (ayrıntı ekranı).
 */
export function Stepper({
  onStep,
  idPrefix,
  compact = false,
}: {
  onStep(delta: number): void;
  idPrefix?: string;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      {STEPS.map((step) => (
        <Pressable
          key={step.delta}
          testID={idPrefix ? `${idPrefix}-${step.delta}` : undefined}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            compact && styles.buttonCompact,
            { backgroundColor: pressed ? theme.accentSoft : theme.surface },
          ]}
          onPress={() => onStep(step.delta)}>
          <Text style={[styles.label, compact && styles.labelCompact, { color: theme.text }]}>{step.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, flex: 1 },
  rowCompact: { flex: 0, gap: 4 },
  button: {
    flex: 1,
    minHeight: sizes.touch,
    borderRadius: sizes.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: { flex: 0, minWidth: 54, minHeight: 44, paddingHorizontal: 6, borderRadius: 10 },
  label: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  labelCompact: { fontSize: 14 },
});
