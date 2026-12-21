import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  applySuggestion,
  canSave,
  DURATION_PRESETS,
  setDuration,
  stepDuration,
  stepStart,
  type EntryDraft,
} from '@/domain/entryDraft';
import { formatMinutes } from '@/domain/time';
import type { Appointment, Suggestion } from '@/domain/types';
import { formatDuration } from '@/strings/format';
import { tr } from '@/strings/tr';

import { Stepper } from './Stepper';
import { sizes, useTheme } from './theme';

interface Props {
  draft: EntryDraft;
  suggestions: Suggestion[];
  conflicts: Appointment[];
  onChange(next: EntryDraft): void;
  onSave(): void;
  onMore(): void;
  onCancel(): void;
  /** Saatsiz ile saatli arasında geçiş; verilmezse "Saatsiz" düğmesi görünmez. */
  onToggleUntimed?(): void;
  /** Verilirse "Firmalara ekle" seçeneği görünür. */
  addAsFirm?: { selected: boolean; onToggle(): void };
}

/** İkinci satırda ne ayarlanıyor: hazır süreler, başlangıç saati ya da elle süre. */
type Mode = 'presets' | 'time' | 'duration';

/**
 * Klavyenin üstünde duran hızlı giriş: saat, tek satır yazı, kaydet.
 * Hiçbir etkileşim klavyeyi kapatmaz ve başka ekrana geçirmez.
 */
export function EntryBar({
  draft,
  suggestions,
  conflicts,
  onChange,
  onSave,
  onMore,
  onCancel,
  onToggleUntimed,
  addAsFirm,
}: Props) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>('presets');
  const ready = canSave(draft);
  const untimed = draft.startMinutes === null || draft.durationMinutes === null;
  const isPreset = (DURATION_PRESETS as readonly number[]).includes(draft.durationMinutes ?? 0);
  const firstConflict = conflicts[0];
  // Saatsiz taslakta saat ve süre ayarı yoktur.
  const shownMode: Mode = untimed ? 'presets' : mode;
  const timeLabel = untimed ? tr.untimed : formatMinutes(draft.startMinutes ?? 0);

  return (
    <View style={[styles.bar, { backgroundColor: theme.bg, borderColor: theme.border }]}>
      <View style={styles.top}>
        <Pressable testID="entry-cancel" accessibilityRole="button" style={styles.link} onPress={onCancel}>
          <Text style={[styles.linkText, { color: theme.textMuted }]}>{tr.cancel}</Text>
        </Pressable>
        <Pressable testID="entry-more" accessibilityRole="button" style={styles.link} onPress={onMore}>
          <Text style={[styles.linkText, { color: theme.accent }]}>{tr.more}</Text>
        </Pressable>
      </View>

      {suggestions.length > 0 ? (
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false}>
          <View style={styles.chips}>
            {suggestions.map((s, i) => (
              <Pressable
                key={s.text}
                testID={`suggestion-${i}`}
                accessibilityRole="button"
                style={[styles.chip, { backgroundColor: theme.accentSoft }]}
                onPress={() => onChange(applySuggestion(draft, s))}>
                <Text numberOfLines={1} style={[styles.chipText, { color: theme.accent }]}>
                  {s.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : null}

      {firstConflict ? (
        <Text style={[styles.warning, { backgroundColor: theme.warningBg, color: theme.warningText }]}>
          {`${tr.conflictWarning}: ${formatMinutes(firstConflict.startMinutes ?? 0)} ${firstConflict.text}`}
        </Text>
      ) : null}

      <View style={styles.main}>
        <Pressable
          testID="entry-time"
          accessibilityRole="button"
          accessibilityLabel={untimed ? tr.untimed : `${tr.startTime} ${timeLabel}`}
          accessibilityState={{ selected: shownMode === 'time' }}
          style={[
            styles.time,
            { borderColor: shownMode === 'time' ? theme.accent : theme.border, backgroundColor: theme.surface },
          ]}
          onPress={() => {
            if (untimed) {
              onToggleUntimed?.();
              setMode('time');
            } else setMode(mode === 'time' ? 'presets' : 'time');
          }}>
          <Text style={[styles.timeText, { color: theme.text }]}>{timeLabel}</Text>
        </Pressable>
        <TextInput
          testID="entry-text"
          autoFocus
          value={draft.text}
          placeholder={tr.entryPlaceholder}
          placeholderTextColor={theme.textMuted}
          returnKeyType="done"
          submitBehavior="submit"
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
          onChangeText={(text) => onChange({ ...draft, text })}
          onSubmitEditing={() => {
            if (ready) onSave();
          }}
        />
        <Pressable
          testID="entry-save"
          accessibilityRole="button"
          disabled={!ready}
          style={[styles.save, { backgroundColor: theme.accent, opacity: ready ? 1 : 0.4 }]}
          onPress={onSave}>
          <Text style={[styles.saveText, { color: theme.accentText }]}>{tr.save}</Text>
        </Pressable>
      </View>

      {shownMode === 'presets' ? (
        <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false}>
          <View style={styles.chips}>
            {addAsFirm ? (
              <Choice
                testID="add-as-firm"
                label={tr.addAsFirm}
                selected={addAsFirm.selected}
                onPress={addAsFirm.onToggle}
              />
            ) : null}
            {onToggleUntimed ? (
              <Choice testID="untimed-toggle" label={tr.untimed} selected={untimed} onPress={onToggleUntimed} />
            ) : null}
            {untimed ? null : DURATION_PRESETS.map((minutes) => (
              <Choice
                key={minutes}
                testID={`duration-${minutes}`}
                label={formatDuration(minutes)}
                selected={draft.durationMinutes === minutes}
                onPress={() => onChange(setDuration(draft, minutes))}
              />
            ))}
            {untimed ? null : (
              <Choice
                testID="duration-other"
                label={isPreset ? tr.other : formatDuration(draft.durationMinutes ?? 0)}
                selected={!isPreset}
                onPress={() => setMode('duration')}
              />
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.adjust}>
          <Stepper
            onStep={(delta) => onChange(mode === 'time' ? stepStart(draft, delta) : stepDuration(draft, delta))}
          />
          <Pressable accessibilityRole="button" style={styles.done} onPress={() => setMode('presets')}>
            <Text style={[styles.linkText, { color: theme.accent }]}>
              {mode === 'time' ? tr.ok : `${formatDuration(draft.durationMinutes ?? 0)} · ${tr.ok}`}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Choice(props: { testID: string; label: string; selected: boolean; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      style={[styles.chip, { backgroundColor: props.selected ? theme.accent : theme.surface }]}
      onPress={props.onPress}>
      <Text style={[styles.chipText, { color: props.selected ? theme.accentText : theme.text }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Sayfanın üstünde yükselen bir tabaka gibi: yuvarlak üst köşeler ve gölge.
  bar: {
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 8,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
  },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '600' },
  warning: { fontSize: 14, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, overflow: 'hidden' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: {
    minHeight: sizes.touch,
    paddingHorizontal: 10,
    borderRadius: sizes.radius,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: sizes.touch,
    borderWidth: 1,
    borderRadius: sizes.radius,
    paddingHorizontal: 12,
    fontSize: 17,
  },
  save: {
    minHeight: sizes.touch,
    paddingHorizontal: 14,
    borderRadius: sizes.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 16, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 6 },
  chip: {
    minHeight: 40,
    minWidth: sizes.touch,
    paddingHorizontal: 14,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 15, fontWeight: '600' },
  adjust: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  done: { minHeight: sizes.touch, paddingHorizontal: 8, justifyContent: 'center' },
});
