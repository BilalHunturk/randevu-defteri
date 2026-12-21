import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pickBackupText, shareBackup } from '@/data/backupFiles';
import { BackupError, parseBackup, planRestore, serializeBackup, type BackupFile } from '@/domain/backup';
import { formatMinutes } from '@/domain/time';
import { ValidationError, type Settings } from '@/domain/types';
import { useMutations, useRepos, useSettings } from '@/state/AppData';
import { formatDuration } from '@/strings/format';
import { tr } from '@/strings/tr';
import { confirmAction, notify } from '@/ui/dialogs';
import { sizes, useTheme, type Theme } from '@/ui/theme';

const SLOTS = [15, 30, 60] as const;
const HALF_HOUR = 30;

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Çalışma saatleri, dilim uzunluğu ve yedekleme. */
export function SettingsScreen() {
  const theme = useTheme();
  const settings = useSettings();
  const repos = useRepos();
  const { saveSettings, restore } = useMutations();
  const [invalidHours, setInvalidHours] = useState(false);

  async function change(next: Settings) {
    try {
      await saveSettings(next);
      setInvalidHours(false);
    } catch (e) {
      // Geçersiz değer kaydedilmez; ekran önceki değerde kalır.
      if (e instanceof ValidationError) setInvalidHours(true);
      else notify(tr.backupFailed);
    }
  }

  async function exportBackup() {
    try {
      const now = new Date();
      await shareBackup(
        serializeBackup(await repos.appointments.exportAll(), await repos.firms.exportAll(), settings, now),
        now,
      );
    } catch {
      notify(tr.backupFailed);
    }
  }

  async function importBackup() {
    let file: BackupFile;
    try {
      const text = await pickBackupText();
      if (text === null) return;
      file = parseBackup(text);
    } catch (e) {
      if (!(e instanceof BackupError)) console.warn('Yedek dosyası okunamadı', e);
      notify(e instanceof BackupError ? tr.backupInvalid : tr.backupFailed);
      return;
    }
    const plan = planRestore(await repos.appointments.exportAll(), file.appointments);
    const firmPlan = planRestore(await repos.firms.exportAll(), file.firms);
    const firmChanges = firmPlan.toInsert.length + firmPlan.toUpdate.length;
    if (plan.toInsert.length === 0 && plan.toUpdate.length === 0 && firmChanges === 0) {
      notify(tr.backupNothing);
      return;
    }
    confirmAction(tr.backupConfirm(plan.toInsert.length, plan.toUpdate.length, firmChanges), tr.backupImport, () => {
      restore(file).then(
        () => notify(tr.backupDone),
        () => notify(tr.backupFailed),
      );
    });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <View style={styles.header}>
        <Pressable
          testID="settings-close"
          accessibilityRole="button"
          accessibilityLabel={tr.back}
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Ionicons name="chevron-back" size={24} color={theme.accent} />
          <Text style={[styles.backText, { color: theme.accent }]}>{tr.back}</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{tr.settings}</Text>
        <View style={styles.backSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{tr.workHours.toLocaleUpperCase('tr')}</Text>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <HoursRow
            theme={theme}
            icon="sunny-outline"
            idPrefix="work-start"
            label={tr.workStart}
            value={formatMinutes(settings.workStartMinutes)}
            onStep={(delta) =>
              change({ ...settings, workStartMinutes: clamp(settings.workStartMinutes + delta, 0, 1440 - HALF_HOUR) })
            }
          />
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <HoursRow
            theme={theme}
            icon="moon-outline"
            idPrefix="work-end"
            label={tr.workEnd}
            value={formatMinutes(settings.workEndMinutes)}
            onStep={(delta) =>
              change({ ...settings, workEndMinutes: clamp(settings.workEndMinutes + delta, HALF_HOUR, 1440) })
            }
          />
        </View>
        {invalidHours ? <Text style={[styles.error, { color: theme.danger }]}>{tr.workHoursInvalid}</Text> : null}
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.workHoursHint}</Text>

        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{tr.slotLength.toLocaleUpperCase('tr')}</Text>
        <View style={[styles.segment, { backgroundColor: theme.surface }]}>
          {SLOTS.map((minutes) => {
            const selected = settings.slotMinutes === minutes;
            return (
              <Pressable
                key={minutes}
                testID={`slot-${minutes}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && [styles.segmentSelected, { backgroundColor: theme.card }]]}
                onPress={() => change({ ...settings, slotMinutes: minutes })}>
                <Text style={[styles.segmentText, { color: selected ? theme.accent : theme.textMuted }]}>
                  {formatDuration(minutes)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.slotLengthHint}</Text>

        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{tr.offDays.toLocaleUpperCase('tr')}</Text>
        <View style={[styles.segment, { backgroundColor: theme.surface }]}>
          {tr.weekdaysShort.map((label, day) => {
            const selected = settings.offDays.includes(day);
            return (
              <Pressable
                key={day}
                testID={`offday-${day}`}
                accessibilityRole="button"
                accessibilityLabel={tr.weekdaysLong[day]}
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && [styles.segmentSelected, { backgroundColor: theme.card }]]}
                onPress={() =>
                  change({
                    ...settings,
                    offDays: selected
                      ? settings.offDays.filter((d) => d !== day)
                      : [...settings.offDays, day].sort((a, b) => a - b),
                  })
                }>
                <Text style={[styles.dayText, { color: selected ? theme.accent : theme.textMuted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.offDaysHint}</Text>

        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{tr.firms.toLocaleUpperCase('tr')}</Text>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <Pressable
            testID="settings-firms"
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: theme.surface }]}
            onPress={() => router.push('/firms')}>
            <Ionicons name="business-outline" size={22} color={theme.text} />
            <Text style={[styles.actionText, styles.grow, { color: theme.text }]}>{tr.firms}</Text>
            <Ionicons name="chevron-forward" size={18} color={theme.textFaint} />
          </Pressable>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{tr.backup.toLocaleUpperCase('tr')}</Text>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <Pressable
            testID="backup-export"
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: theme.surface }]}
            onPress={exportBackup}>
            <Ionicons name="cloud-upload-outline" size={22} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>{tr.backupExport}</Text>
          </Pressable>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <Pressable
            testID="backup-import"
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: theme.surface }]}
            onPress={importBackup}>
            <Ionicons name="cloud-download-outline" size={22} color={theme.text} />
            <Text style={[styles.actionText, { color: theme.text }]}>{tr.backupImport}</Text>
          </Pressable>
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.backupHint}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function HoursRow(props: {
  theme: Theme;
  icon: ComponentProps<typeof Ionicons>['name'];
  idPrefix: string;
  label: string;
  value: string;
  onStep(delta: number): void;
}) {
  const { theme } = props;
  return (
    <View style={styles.hoursRow}>
      <Ionicons name={props.icon} size={22} color={theme.textMuted} />
      <View style={styles.hoursText} accessible accessibilityLabel={`${props.label}: ${props.value}`}>
        <Text style={[styles.hoursLabel, { color: theme.textMuted }]}>{props.label}</Text>
        <Text style={[styles.hoursValue, { color: theme.text }]}>{props.value}</Text>
      </View>
      <Pressable
        testID={`${props.idPrefix}-minus`}
        accessibilityRole="button"
        style={({ pressed }) => [styles.step, { backgroundColor: pressed ? theme.accentSoft : theme.surface }]}
        onPress={() => props.onStep(-HALF_HOUR)}>
        <Text style={[styles.stepText, { color: theme.text }]}>{tr.minusHalfHour}</Text>
      </Pressable>
      <Pressable
        testID={`${props.idPrefix}-plus`}
        accessibilityRole="button"
        style={({ pressed }) => [styles.step, { backgroundColor: pressed ? theme.accentSoft : theme.surface }]}
        onPress={() => props.onStep(HALF_HOUR)}>
        <Text style={[styles.stepText, { color: theme.text }]}>{tr.plusHalfHour}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    minHeight: 52,
  },
  back: { flexDirection: 'row', alignItems: 'center', minWidth: 88, minHeight: sizes.touch },
  backSpacer: { minWidth: 88 },
  backText: { fontSize: 17, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  body: { paddingHorizontal: sizes.pad, paddingBottom: 48, paddingTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  card: { borderRadius: sizes.radiusLarge, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 50 },
  hint: { fontSize: 13, lineHeight: 19, marginTop: 8, marginHorizontal: 4 },
  error: { fontSize: 15, fontWeight: '600', marginTop: 8, marginHorizontal: 4 },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: sizes.pad },
  hoursText: { flex: 1 },
  hoursLabel: { fontSize: 12 },
  hoursValue: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  step: { minWidth: 64, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 14, fontWeight: '600' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: sizes.radius + 2 },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: sizes.radius, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  segmentText: { fontSize: 15, fontWeight: '700' },
  dayText: { fontSize: 13, fontWeight: '700' },
  grow: { flex: 1 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: sizes.pad },
  actionText: { fontSize: 16, fontWeight: '600' },
});
