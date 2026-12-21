import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import type { AppointmentPatch } from '@/data/appointmentsRepo';
import { DURATION_PRESETS, stepDuration, stepStart, type EntryDraft } from '@/domain/entryDraft';
import { mapsUrl, telUrl, whatsappUrl } from '@/domain/links';
import { formatPrice, parsePrice } from '@/domain/price';
import { formatMinutes } from '@/domain/time';
import type { Appointment, AppointmentStatus } from '@/domain/types';
import { formatDayTitle, formatDuration } from '@/strings/format';
import { tr } from '@/strings/tr';

import { Stepper } from './Stepper';
import { sizes, useTheme, type Theme } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type FormValue = EntryDraft & { status: AppointmentStatus };

interface Props {
  value: FormValue;
  /** Yeni randevuda her tuş taslağı günceller ve tek bir kaydet düğmesi vardır. */
  isNew: boolean;
  conflicts: Appointment[];
  onPatch(patch: AppointmentPatch): void;
  onSave(): void;
  onDelete(): void;
  onClose(): void;
  onPickDate(): void;
  onOpenUrl(url: string): void;
  /** Saatsiz ile saatli arasında geçiş. */
  onToggleUntimed?(): void;
  /** Verilirse "Firmalara ekle" satırı görünür. */
  addAsFirm?: { selected: boolean; onToggle(): void };
}

const STATUS_BUTTONS: { status: AppointmentStatus; label: string }[] = [
  { status: 'done', label: tr.statusDone },
  { status: 'noShow', label: tr.statusNoShow },
  { status: 'cancelled', label: tr.statusCancelled },
];

/** Kaynağı değişince kendini sıfırlayan yazı alanı durumu. */
function useField(source: string): [string, (text: string) => void] {
  const [state, setState] = useState({ source, text: source });
  if (state.source !== source) {
    setState({ source, text: source });
    return [source, (text) => setState({ source, text })];
  }
  return [state.text, (text) => setState({ source, text })];
}

function priceToInput(price: number | null): string {
  return price === null ? '' : String(price).replace('.', ',');
}

/** Randevunun tüm alanları tek sayfada. Yalnızca yazı zorunludur. */
export function AppointmentForm(props: Props) {
  const { value, isNew, onPatch } = props;
  const theme = useTheme();
  const [text, setText] = useField(value.text);
  const [phone, setPhone] = useField(value.phone ?? '');
  const [address, setAddress] = useField(value.address ?? '');
  const [price, setPrice] = useField(priceToInput(value.price));

  const blankToNull = (s: string) => (s.trim() === '' ? null : s.trim());

  function commitText() {
    const next = text.trim();
    if (next === '') setText(value.text);
    else if (next !== value.text) onPatch({ text: next });
  }
  function commitPhone() {
    const next = blankToNull(phone);
    if (next !== value.phone) onPatch({ phone: next });
  }
  function commitAddress() {
    const next = blankToNull(address);
    if (next !== value.address) onPatch({ address: next });
  }
  function commitPrice() {
    if (price.trim() === '') {
      if (value.price !== null) onPatch({ price: null });
      return;
    }
    const next = parsePrice(price);
    if (next === null) setPrice(priceToInput(value.price));
    else if (next !== value.price) onPatch({ price: next });
  }

  // Alandan çıkılmadan ekran kapanırsa (Geri düğmesi, telefonun geri tuşu, kaydırarak
  // geri dönme) yarım kalan yazılar kaybolmasın diye kapanırken de yazılır.
  const closedByButton = useRef(false);
  const flushRef = useRef(() => {});
  useEffect(() => {
    flushRef.current = () => {
      if (isNew) return;
      commitText();
      commitPhone();
      commitAddress();
      commitPrice();
    };
  });
  useEffect(
    () => () => {
      // Geri düğmesi zaten yazdıysa aynı değişiklik ikinci kez yazılmaz.
      if (!closedByButton.current) flushRef.current();
    },
    [],
  );

  function close() {
    flushRef.current();
    closedByButton.current = true;
    props.onClose();
  }

  const call = value.phone ? telUrl(value.phone) : null;
  const whatsapp = value.phone ? whatsappUrl(value.phone) : null;
  const firstConflict = props.conflicts[0];
  const untimed = value.startMinutes === null || value.durationMinutes === null;
  const canSaveNew = value.text.trim() !== '';

  const status = theme.status;

  return (
    <View style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <View style={[styles.header, { backgroundColor: theme.bgGrouped }]}>
        <Pressable
          testID="form-close"
          accessibilityRole="button"
          accessibilityLabel={tr.back}
          style={styles.headerButton}
          onPress={close}>
          <Ionicons name="chevron-back" size={24} color={theme.accent} />
          <Text style={[styles.headerLink, { color: theme.accent }]}>{tr.back}</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: theme.text }]}>{isNew ? tr.newAppointment : tr.appointment}</Text>
        {isNew ? (
          <Pressable
            testID="form-save"
            accessibilityRole="button"
            disabled={!canSaveNew}
            style={[styles.saveButton, { backgroundColor: theme.accent, opacity: canSaveNew ? 1 : 0.4 }]}
            onPress={props.onSave}>
            <Text style={[styles.saveText, { color: theme.accentText }]}>{tr.save}</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <TextInput
            testID="form-text"
            accessibilityLabel={tr.textLabel}
            value={text}
            autoFocus={isNew}
            placeholder={tr.textLabel}
            placeholderTextColor={theme.textFaint}
            multiline
            style={[styles.titleInput, { color: theme.text }]}
            onChangeText={(t) => {
              setText(t);
              if (isNew) onPatch({ text: t });
            }}
            onBlur={isNew ? undefined : commitText}
          />
          {firstConflict ? (
            <View style={[styles.warning, { backgroundColor: theme.warningBg }]}>
              <Ionicons name="warning-outline" size={16} color={theme.warningText} />
              <Text style={[styles.warningText, { color: theme.warningText }]}>
                {`${tr.conflictWarning}: ${formatMinutes(firstConflict.startMinutes ?? 0)} ${firstConflict.text}`}
              </Text>
            </View>
          ) : null}
          {props.addAsFirm ? (
            <Pressable
              testID="add-as-firm"
              accessibilityRole="button"
              accessibilityState={{ selected: props.addAsFirm.selected }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
              onPress={props.addAsFirm.onToggle}>
              <Ionicons
                name={props.addAsFirm.selected ? 'checkbox' : 'square-outline'}
                size={22}
                color={props.addAsFirm.selected ? theme.accent : theme.textMuted}
              />
              <Text style={[styles.rowText, { color: theme.text }]}>{tr.addAsFirm}</Text>
            </Pressable>
          ) : null}
        </View>

        <SectionTitle theme={theme} label={tr.when} />
        <View style={[styles.card, styles.cardFlush, { backgroundColor: theme.card }]}>
          <Pressable
            testID="form-date"
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
            onPress={props.onPickDate}>
            <Ionicons name="calendar-outline" size={22} color={theme.textMuted} />
            <Text style={[styles.rowText, { color: theme.text }]}>{formatDayTitle(value.date)}</Text>
            <Ionicons name="chevron-forward" size={18} color={theme.textFaint} />
          </Pressable>
          <Divider theme={theme} />
          <Pressable
            testID="untimed-toggle"
            accessibilityRole="button"
            accessibilityState={{ selected: untimed }}
            disabled={!props.onToggleUntimed}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
            onPress={() => props.onToggleUntimed?.()}>
            <Ionicons name={untimed ? 'checkbox' : 'square-outline'} size={22} color={untimed ? theme.accent : theme.textMuted} />
            <Text style={[styles.rowText, { color: theme.text }]}>{tr.untimed}</Text>
          </Pressable>
          {value.startMinutes === null || value.durationMinutes === null ? null : (
            <>
            <Divider theme={theme} />
            <View style={styles.row}>
              <Ionicons name="time-outline" size={22} color={theme.textMuted} />
              <View style={styles.valueBlock}>
                <Text style={[styles.valueLabel, { color: theme.textMuted }]}>{tr.startTime}</Text>
                <Text style={[styles.value, { color: theme.text }]}>{formatMinutes(value.startMinutes)}</Text>
              </View>
              <Stepper
                compact
                idPrefix="time-step"
                onStep={(delta) => {
                  const next = stepStart(value, delta);
                  onPatch({ startMinutes: next.startMinutes, durationMinutes: next.durationMinutes });
                }}
              />
            </View>
            <Divider theme={theme} />
            <View style={styles.row}>
              <Ionicons name="hourglass-outline" size={22} color={theme.textMuted} />
              <View style={styles.valueBlock}>
                <Text style={[styles.valueLabel, { color: theme.textMuted }]}>{tr.duration}</Text>
                <Text style={[styles.value, { color: theme.text }]}>{formatDuration(value.durationMinutes)}</Text>
              </View>
              <Stepper
                compact
                idPrefix="duration-step"
                onStep={(delta) => onPatch({ durationMinutes: stepDuration(value, delta).durationMinutes })}
              />
            </View>
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}>
              {DURATION_PRESETS.map((minutes) => {
                const selected = value.durationMinutes === minutes;
                return (
                  <Pressable
                    key={minutes}
                    testID={`form-duration-${minutes}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? theme.accent : theme.surface },
                    ]}
                    onPress={() =>
                      onPatch({ durationMinutes: stepDuration(value, minutes - (value.durationMinutes ?? 0)).durationMinutes })
                    }>
                    <Text style={[styles.chipText, { color: selected ? theme.accentText : theme.text }]}>
                      {formatDuration(minutes)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            </>
          )}
        </View>

        <SectionTitle theme={theme} label={tr.details} />
        <View style={[styles.card, styles.cardFlush, { backgroundColor: theme.card }]}>
          <InputRow
            testID="form-phone"
            icon="call-outline"
            label={tr.phone}
            theme={theme}
            value={phone}
            keyboardType="phone-pad"
            onChangeText={(t) => {
              setPhone(t);
              if (isNew) onPatch({ phone: blankToNull(t) });
            }}
            onBlur={isNew ? undefined : commitPhone}>
            {call ? (
              <RoundAction testID="action-call" icon="call" label={tr.call} color={status.done.strong} theme={theme} onPress={() => props.onOpenUrl(call)} />
            ) : null}
            {whatsapp ? (
              <RoundAction
                testID="action-whatsapp"
                icon="logo-whatsapp"
                label={tr.whatsapp}
                color="#25D366"
                theme={theme}
                onPress={() => props.onOpenUrl(whatsapp)}
              />
            ) : null}
          </InputRow>
          <Divider theme={theme} />
          <InputRow
            testID="form-address"
            icon="location-outline"
            label={tr.address}
            theme={theme}
            value={address}
            onChangeText={(t) => {
              setAddress(t);
              if (isNew) onPatch({ address: blankToNull(t) });
            }}
            onBlur={isNew ? undefined : commitAddress}>
            {value.address ? (
              <RoundAction
                testID="action-map"
                icon="navigate"
                label={tr.openMap}
                color={theme.accent}
                theme={theme}
                onPress={() => props.onOpenUrl(mapsUrl(value.address ?? ''))}
              />
            ) : null}
          </InputRow>
          <Divider theme={theme} />
          <InputRow
            testID="form-price"
            icon="cash-outline"
            label={tr.price}
            theme={theme}
            value={price}
            keyboardType="decimal-pad"
            onChangeText={(t) => {
              setPrice(t);
              if (isNew) onPatch({ price: parsePrice(t) });
            }}
            onBlur={isNew ? undefined : commitPrice}>
            {value.price !== null ? (
              <Text style={[styles.priceHint, { color: theme.textMuted }]}>{formatPrice(value.price)}</Text>
            ) : null}
          </InputRow>
        </View>

        {isNew ? null : (
          <>
            <SectionTitle theme={theme} label={tr.status} />
            <View style={styles.statusRow}>
              {STATUS_BUTTONS.map(({ status: s, label }) => {
                const selected = value.status === s;
                return (
                  <Pressable
                    key={s}
                    testID={`status-${s}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.statusButton,
                      { backgroundColor: selected ? status[s].strong : theme.card },
                    ]}
                    onPress={() => onPatch({ status: selected ? 'planned' : s })}>
                    <Ionicons name={STATUS_ICONS[s]} size={20} color={selected ? '#FFFFFF' : status[s].strong} />
                    <Text style={[styles.statusText, { color: selected ? '#FFFFFF' : theme.text }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              testID="form-delete"
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.card,
                styles.deleteRow,
                { backgroundColor: pressed ? theme.dangerSoft : theme.card },
              ]}
              onPress={props.onDelete}>
              <Ionicons name="trash-outline" size={20} color={theme.danger} />
              <Text style={[styles.deleteText, { color: theme.danger }]}>{tr.delete}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const STATUS_ICONS: Record<AppointmentStatus, IconName> = {
  planned: 'ellipse-outline',
  done: 'checkmark-circle',
  noShow: 'close-circle',
  cancelled: 'ban-outline',
};

function SectionTitle({ theme, label }: { theme: Theme; label: string }) {
  return <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{label.toLocaleUpperCase('tr')}</Text>;
}

function Divider({ theme }: { theme: Theme }) {
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

function InputRow(props: {
  testID: string;
  icon: IconName;
  label: string;
  theme: Theme;
  value: string;
  keyboardType?: KeyboardTypeOptions;
  onChangeText(text: string): void;
  onBlur?: () => void;
  children?: ReactNode;
}) {
  const { theme } = props;
  return (
    <View style={styles.row}>
      <Ionicons name={props.icon} size={22} color={theme.textMuted} />
      <TextInput
        testID={props.testID}
        accessibilityLabel={props.label}
        value={props.value}
        placeholder={props.label}
        placeholderTextColor={theme.textFaint}
        keyboardType={props.keyboardType}
        style={[styles.input, { color: theme.text }]}
        onChangeText={props.onChangeText}
        onBlur={props.onBlur}
      />
      {props.children}
    </View>
  );
}

function RoundAction(props: {
  testID: string;
  icon: IconName;
  label: string;
  color: string;
  theme: Theme;
  onPress(): void;
}) {
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      style={({ pressed }) => [styles.round, { backgroundColor: props.theme.surface }, pressed && { opacity: 0.6 }]}
      onPress={props.onPress}>
      <Ionicons name={props.icon} size={20} color={props.color} />
    </Pressable>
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
  headerButton: { flexDirection: 'row', alignItems: 'center', minWidth: 88, minHeight: sizes.touch, paddingRight: 8 },
  headerSpacer: { minWidth: 88 },
  headerLink: { fontSize: 17, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  saveButton: {
    minWidth: 80,
    minHeight: 40,
    marginRight: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 16, fontWeight: '700' },
  body: { paddingHorizontal: sizes.pad, paddingBottom: 48, paddingTop: 4 },
  card: { borderRadius: sizes.radiusLarge, padding: sizes.pad },
  cardFlush: { paddingVertical: 4, paddingHorizontal: 0, overflow: 'hidden' },
  titleInput: { fontSize: 21, fontWeight: '700', minHeight: 44, padding: 0 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, padding: 10, borderRadius: 10 },
  warningText: { flex: 1, fontSize: 14 },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: sizes.pad, paddingVertical: 6 },
  rowText: { flex: 1, fontSize: 17 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 50 },
  valueBlock: { flex: 1 },
  valueLabel: { fontSize: 12 },
  value: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  chips: { gap: 6, paddingHorizontal: sizes.pad, paddingTop: 2, paddingBottom: 12 },
  chip: { minHeight: 40, minWidth: 52, paddingHorizontal: 14, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: '600' },
  input: { flex: 1, fontSize: 17, minHeight: 44, padding: 0 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  priceHint: { fontSize: 14 },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusButton: {
    flex: 1,
    minHeight: 64,
    borderRadius: sizes.radiusLarge,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statusText: { fontSize: 14, fontWeight: '700' },
  deleteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, minHeight: 52, paddingVertical: 0 },
  deleteText: { fontSize: 16, fontWeight: '700' },
});
