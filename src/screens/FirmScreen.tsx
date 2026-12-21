import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { FirmPatch } from '@/data/firmsRepo';
import { formatMinutes } from '@/domain/time';
import { ValidationError } from '@/domain/types';
import { useFirms, useFirmVisits, useMutations } from '@/state/AppData';
import { formatDayTitle } from '@/strings/format';
import { tr } from '@/strings/tr';
import { confirmAction, notify } from '@/ui/dialogs';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { sizes, useTheme } from '@/ui/theme';

type Field = 'name' | 'phone' | 'address' | 'note';
type Fields = Record<Field, string>;

const EMPTY: Fields = { name: '', phone: '', address: '', note: '' };

function errorText(e: unknown): string {
  if (e instanceof ValidationError) return e.field === 'duplicateName' ? tr.duplicateFirm : tr.firmNameRequired;
  return tr.backupFailed;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/firms');
}

/**
 * Firma ekranı. `id === 'new'` yeni firmadır ve Kaydet ile yazılır; var olan firmada her alan
 * alandan çıkınca, anahtarlar dokununca kaydedilir.
 */
export function FirmScreen({ id, today }: { id: string; today: string }) {
  const theme = useTheme();
  const isNew = id === 'new';
  const firms = useFirms();
  const firm = isNew ? null : (firms.find((f) => f.id === id) ?? null);
  const visits = useFirmVisits(isNew ? '' : id);
  const { createFirm, updateFirm, removeFirm } = useMutations();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [monthly, setMonthly] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Var olan firmanın alanları firma yüklenince (ve her kayıttan sonra) yeniden doldurulur.
  useEffect(() => {
    if (!firm) return;
    setFields({ name: firm.name, phone: firm.phone ?? '', address: firm.address ?? '', note: firm.note ?? '' });
    setMonthly(firm.monthly);
  }, [firm]);

  async function saveNew() {
    if (saving) return;
    setSaving(true);
    try {
      await createFirm({
        name: fields.name,
        phone: fields.phone.trim() || null,
        address: fields.address.trim() || null,
        note: fields.note.trim() || null,
        monthly,
      });
      goBack();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  async function patch(p: FirmPatch) {
    if (!firm) return;
    try {
      await updateFirm(firm.id, p);
      setError(null);
    } catch (e) {
      setError(errorText(e));
      // Kaydedilmeyen değer geri alınır.
      setFields({ name: firm.name, phone: firm.phone ?? '', address: firm.address ?? '', note: firm.note ?? '' });
    }
  }

  function commit(field: Field) {
    if (!firm) return;
    const value = fields[field].trim();
    const before = field === 'name' ? firm.name : (firm[field] ?? '');
    if (value === before) return;
    void patch({ [field]: field === 'name' ? value : value || null });
  }

  const inputs: { field: Field; label: string; icon: ComponentProps<typeof Ionicons>['name']; keyboard?: KeyboardTypeOptions }[] = [
    { field: 'name', label: tr.firmName, icon: 'business-outline' },
    { field: 'phone', label: tr.phone, icon: 'call-outline', keyboard: 'phone-pad' },
    { field: 'address', label: tr.address, icon: 'location-outline' },
    { field: 'note', label: tr.note, icon: 'document-text-outline' },
  ];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <ScreenHeader
        title={isNew ? tr.newFirm : tr.firm}
        action={
          isNew
            ? { testID: 'firm-save', label: tr.save, disabled: fields.name.trim() === '' || saving, onPress: () => void saveNew() }
            : undefined
        }
      />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          {inputs.map((input, i) => (
            <View key={input.field}>
              {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
              <View style={styles.row}>
                <Ionicons name={input.icon} size={22} color={theme.textMuted} />
                <TextInput
                  testID={`firm-${input.field}`}
                  accessibilityLabel={input.label}
                  value={fields[input.field]}
                  autoFocus={isNew && input.field === 'name'}
                  placeholder={input.label}
                  placeholderTextColor={theme.textFaint}
                  keyboardType={input.keyboard}
                  multiline={input.field === 'note'}
                  style={[styles.input, { color: theme.text }]}
                  onChangeText={(t) => setFields((f) => ({ ...f, [input.field]: t }))}
                  onBlur={isNew ? undefined : () => commit(input.field)}
                />
              </View>
            </View>
          ))}
        </View>
        {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

        <View style={[styles.card, styles.gap, { backgroundColor: theme.card }]}>
          <View style={styles.row}>
            <Ionicons name="repeat-outline" size={22} color={theme.textMuted} />
            <Text style={[styles.rowText, { color: theme.text }]}>{tr.monthly}</Text>
            <Switch
              testID="monthly-switch"
              accessibilityLabel={tr.monthly}
              value={monthly}
              onValueChange={(v) => {
                setMonthly(v);
                if (!isNew) void patch({ monthly: v });
              }}
            />
          </View>
        </View>
        <Text style={[styles.hint, { color: theme.textMuted }]}>{tr.monthlyHint}</Text>

        {firm ? (
          <View style={[styles.card, styles.gap, { backgroundColor: theme.card }]}>
            <Pressable
              testID="firm-waiting"
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
              onPress={() => void patch({ waitingSince: firm.waitingSince ? null : today })}>
              <Ionicons name="hourglass-outline" size={22} color={theme.accent} />
              <Text style={[styles.rowText, { color: theme.accent }]}>
                {firm.waitingSince ? tr.removeFromWaiting : tr.addToWaiting}
              </Text>
            </Pressable>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Pressable
              testID="firm-delete"
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
              onPress={() =>
                confirmAction(
                  tr.deleteFirmConfirm,
                  tr.delete,
                  () => {
                    removeFirm(firm.id).then(goBack, () => notify(tr.backupFailed));
                  },
                  true,
                )
              }>
              <Ionicons name="trash-outline" size={22} color={theme.danger} />
              <Text style={[styles.rowText, { color: theme.danger }]}>{tr.delete}</Text>
            </Pressable>
          </View>
        ) : null}

        {firm ? (
          <>
            <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
              {tr.recentVisits.toLocaleUpperCase('tr')}
            </Text>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              {visits.length === 0 ? (
                <Text style={[styles.empty, { color: theme.textMuted }]}>{tr.noVisits}</Text>
              ) : (
                visits.map((v, i) => (
                  <View key={v.id}>
                    {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
                    <Pressable
                      testID={`visit-${v.id}`}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
                      onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: v.id } })}>
                      <View style={[styles.statusDot, { backgroundColor: theme.status[v.status].strong }]} />
                      <Text style={[styles.rowText, { color: theme.text }]}>
                        {`${formatDayTitle(v.date, true)} · ${v.startMinutes === null ? tr.untimed : formatMinutes(v.startMinutes)}`}
                      </Text>
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingHorizontal: sizes.pad, paddingBottom: 48, paddingTop: 4 },
  card: { borderRadius: sizes.radiusLarge, overflow: 'hidden' },
  gap: { marginTop: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingHorizontal: sizes.pad },
  rowText: { flex: 1, fontSize: 16, fontWeight: '600' },
  input: { flex: 1, fontSize: 17, minHeight: 48 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 50 },
  error: { fontSize: 15, fontWeight: '600', marginTop: 8, marginHorizontal: 4 },
  hint: { fontSize: 13, lineHeight: 19, marginTop: 8, marginHorizontal: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  empty: { fontSize: 15, padding: sizes.pad },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
});
