import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pickImportFile } from '@/data/importFiles';
import { useMutations, type Undo } from '@/state/AppData';
import { tr } from '@/strings/tr';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { sizes, useTheme } from '@/ui/theme';
import { readImportRows } from '@/visits/fileFormats';
import { ImportFileError } from '@/visits/importError';
import { rowsToFirms, type BadRow, type ImportPlan } from '@/visits/importRows';

type Step =
  | { kind: 'picking' }
  | { kind: 'error'; message: string }
  | { kind: 'preview'; plan: ImportPlan; total: number; bad: BadRow[]; lineOffset: number }
  | { kind: 'done'; added: number; updated: number; undo: Undo | null };

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/firms');
}

/** Dosyadan firma alma: açılınca dosya seçtirir, önizleme gösterir, "Ekle" ile yazar. */
export function FirmImportScreen() {
  const theme = useTheme();
  const { planFirmImport, importFirms } = useMutations();
  const [step, setStep] = useState<Step>({ kind: 'picking' });

  async function pick() {
    setStep({ kind: 'picking' });
    try {
      const file = await pickImportFile();
      if (file === null) return goBack();
      const { firms, bad } = rowsToFirms(readImportRows(file.name, file.bytes));
      const plan = await planFirmImport(firms);
      // CSV ve Excel'de ilk satır başlıktır; kullanıcı dosyadaki satır numarasını görsün.
      const lineOffset = file.name.toLowerCase().endsWith('.json') ? 0 : 1;
      setStep({ kind: 'preview', plan, total: firms.length, bad, lineOffset });
    } catch (e) {
      if (!(e instanceof ImportFileError)) console.warn('Firma dosyası okunamadı', e);
      const message =
        e instanceof ImportFileError ? (e.reason === 'encoding' ? tr.importNotUtf8 : tr.importInvalid) : tr.backupFailed;
      setStep({ kind: 'error', message });
    }
  }

  // Dosya seçici yalnızca ekran açılınca bir kez açılır; yazmadan sonra yenilenen işlemler onu yeniden açmasın.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void pick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add(plan: ImportPlan) {
    const undo = await importFirms(plan);
    setStep({ kind: 'done', added: plan.toInsert.length, updated: plan.toUpdate.length, undo });
  }

  const nothingToAdd = step.kind === 'preview' && step.plan.toInsert.length + step.plan.toUpdate.length === 0;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <ScreenHeader title={tr.importTitle} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.importHint}</Text>

        {step.kind === 'error' ? (
          <>
            <Text style={[styles.message, { color: theme.danger }]}>{step.message}</Text>
            <Button testID="import-again" label={tr.importPickAgain} onPress={() => void pick()} />
          </>
        ) : null}

        {step.kind === 'preview' ? (
          <>
            <Text style={[styles.message, { color: theme.text }]}>
              {tr.importSummary(
                step.total,
                step.plan.toInsert.length,
                step.plan.toUpdate.length + step.plan.unchanged,
                step.bad.length,
              )}
            </Text>
            {step.bad.length > 0 ? (
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                {step.bad.map((b) => (
                  <Text key={b.line} style={[styles.bad, { color: theme.textMuted }]}>
                    {tr.importBadLine(b.line + step.lineOffset, b.reason)}
                  </Text>
                ))}
              </View>
            ) : null}
            {nothingToAdd ? (
              <Text style={[styles.message, { color: theme.textMuted }]}>{tr.importNothing}</Text>
            ) : (
              <Button testID="import-add" label={tr.add} primary onPress={() => void add(step.plan)} />
            )}
          </>
        ) : null}

        {step.kind === 'done' ? (
          <>
            <Text style={[styles.message, { color: theme.text }]}>{tr.importDone(step.added, step.updated)}</Text>
            {step.undo ? (
              <Button
                testID="import-undo"
                label={tr.undo}
                onPress={() => {
                  const undo = step.undo;
                  setStep({ ...step, undo: null });
                  void undo?.().then(goBack);
                }}
              />
            ) : null}
            <Button testID="import-close" label={tr.ok} primary onPress={goBack} />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Button(props: { testID: string; label: string; primary?: boolean; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: props.primary ? theme.accent : theme.card }]}
      onPress={props.onPress}>
      <Text style={[styles.buttonText, { color: props.primary ? theme.accentText : theme.accent }]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingHorizontal: sizes.pad, paddingBottom: 48, paddingTop: 4, gap: 12 },
  hint: { fontSize: 13, lineHeight: 19, marginHorizontal: 4 },
  message: { fontSize: 17, fontWeight: '600', lineHeight: 24, marginHorizontal: 4 },
  card: { borderRadius: sizes.radiusLarge, overflow: 'hidden', paddingVertical: 8 },
  bad: { fontSize: 14, paddingHorizontal: sizes.pad, paddingVertical: 4 },
  button: { minHeight: sizes.touch, borderRadius: sizes.radius, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
