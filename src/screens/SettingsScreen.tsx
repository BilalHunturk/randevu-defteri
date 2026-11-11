import { router } from 'expo-router';
import { useState } from 'react';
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
      await shareBackup(serializeBackup(await repos.appointments.exportAll(), settings, now), now);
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
    if (plan.toInsert.length === 0 && plan.toUpdate.length === 0) {
      notify(tr.backupNothing);
      return;
    }
    confirmAction(tr.backupConfirm(plan.toInsert.length, plan.toUpdate.length), tr.backupImport, () => {
      restore(file).then(
        () => notify(tr.backupDone),
        () => notify(tr.backupFailed),
      );
    });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { borderColor: theme.border }]}>
        <Pressable
          testID="settings-close"
          accessibilityRole="button"
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <Text style={[styles.backText, { color: theme.accent }]}>{`‹ ${tr.back}`}</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{tr.settings}</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <HoursRow
          theme={theme}
          idPrefix="work-start"
          label={`${tr.workStart}: ${formatMinutes(settings.workStartMinutes)}`}
          onStep={(delta) =>
            change({ ...settings, workStartMinutes: clamp(settings.workStartMinutes + delta, 0, 1440 - HALF_HOUR) })
          }
        />
        <HoursRow
          theme={theme}
          idPrefix="work-end"
          label={`${tr.workEnd}: ${formatMinutes(settings.workEndMinutes)}`}
          onStep={(delta) =>
            change({ ...settings, workEndMinutes: clamp(settings.workEndMinutes + delta, HALF_HOUR, 1440) })
          }
        />
        {invalidHours ? <Text style={[styles.error, { color: theme.danger }]}>{tr.workHoursInvalid}</Text> : null}
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.workHoursHint}</Text>

        <Text style={[styles.label, { color: theme.text }]}>{tr.slotLength}</Text>
        <View style={styles.row}>
          {SLOTS.map((minutes) => {
            const selected = settings.slotMinutes === minutes;
            return (
              <Pressable
                key={minutes}
                testID={`slot-${minutes}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.button,
                  { borderColor: selected ? theme.accent : theme.border },
                  selected && { backgroundColor: theme.accent },
                ]}
                onPress={() => change({ ...settings, slotMinutes: minutes })}>
                <Text style={[styles.buttonText, { color: selected ? theme.accentText : theme.text }]}>
                  {formatDuration(minutes)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.slotLengthHint}</Text>

        <Text style={[styles.section, { color: theme.text, borderColor: theme.border }]}>{tr.backup}</Text>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.backupHint}</Text>
        <Pressable
          testID="backup-export"
          accessibilityRole="button"
          style={[styles.button, styles.wide, { backgroundColor: theme.accent, borderColor: theme.accent }]}
          onPress={exportBackup}>
          <Text style={[styles.buttonText, { color: theme.accentText }]}>{tr.backupExport}</Text>
        </Pressable>
        <Pressable
          testID="backup-import"
          accessibilityRole="button"
          style={[styles.button, styles.wide, { borderColor: theme.border }]}
          onPress={importBackup}>
          <Text style={[styles.buttonText, { color: theme.text }]}>{tr.backupImport}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function HoursRow(props: { theme: Theme; idPrefix: string; label: string; onStep(delta: number): void }) {
  const { theme } = props;
  return (
    <>
      <Text style={[styles.label, { color: theme.text }]}>{props.label}</Text>
      <View style={styles.row}>
        <Pressable
          testID={`${props.idPrefix}-minus`}
          accessibilityRole="button"
          style={[styles.button, { borderColor: theme.border, backgroundColor: theme.surface }]}
          onPress={() => props.onStep(-HALF_HOUR)}>
          <Text style={[styles.buttonText, { color: theme.text }]}>{tr.minusHalfHour}</Text>
        </Pressable>
        <Pressable
          testID={`${props.idPrefix}-plus`}
          accessibilityRole="button"
          style={[styles.button, { borderColor: theme.border, backgroundColor: theme.surface }]}
          onPress={() => props.onStep(HALF_HOUR)}>
          <Text style={[styles.buttonText, { color: theme.text }]}>{tr.plusHalfHour}</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: { minWidth: 80, minHeight: sizes.touch, paddingHorizontal: 8, justifyContent: 'center' },
  backText: { fontSize: 17, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  body: { padding: sizes.pad, paddingBottom: 48, gap: 8 },
  label: { fontSize: 16, fontWeight: '600', marginTop: 12 },
  section: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hint: { fontSize: 14, lineHeight: 20 },
  error: { fontSize: 15, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 8 },
  button: {
    flex: 1,
    minHeight: sizes.touch,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: { flex: 0, marginTop: 4 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
