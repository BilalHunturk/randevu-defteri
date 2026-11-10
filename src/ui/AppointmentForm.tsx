import { useEffect, useRef, useState } from 'react';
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
  const canSaveNew = value.text.trim() !== '';

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={[styles.header, { borderColor: theme.border }]}>
        <Pressable testID="form-close" accessibilityRole="button" style={styles.headerButton} onPress={close}>
          <Text style={[styles.headerLink, { color: theme.accent }]}>{`‹ ${tr.back}`}</Text>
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
          <View style={styles.headerButton} />
        )}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <Field
          testID="form-text"
          label={tr.textLabel}
          theme={theme}
          value={text}
          autoFocus={isNew}
          onChangeText={(t) => {
            setText(t);
            if (isNew) onPatch({ text: t });
          }}
          onBlur={isNew ? undefined : commitText}
        />

        {firstConflict ? (
          <Text style={[styles.warning, { backgroundColor: theme.warningBg, color: theme.warningText }]}>
            {`${tr.conflictWarning}: ${formatMinutes(firstConflict.startMinutes)} ${firstConflict.text}`}
          </Text>
        ) : null}

        <Text style={[styles.label, { color: theme.textMuted }]}>{tr.date}</Text>
        <Pressable
          testID="form-date"
          accessibilityRole="button"
          style={[styles.box, { borderColor: theme.border }]}
          onPress={props.onPickDate}>
          <Text style={[styles.boxText, { color: theme.text }]}>{formatDayTitle(value.date)}</Text>
        </Pressable>

        <Text style={[styles.label, { color: theme.textMuted }]}>
          {`${tr.startTime}: ${formatMinutes(value.startMinutes)}`}
        </Text>
        <View style={styles.stepperRow}>
          <Stepper
            idPrefix="time-step"
            onStep={(delta) => {
              const next = stepStart(value, delta);
              onPatch({ startMinutes: next.startMinutes, durationMinutes: next.durationMinutes });
            }}
          />
        </View>

        <Text style={[styles.label, { color: theme.textMuted }]}>
          {`${tr.duration}: ${formatDuration(value.durationMinutes)}`}
        </Text>
        <View style={styles.wrapRow}>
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
                  { borderColor: selected ? theme.accent : theme.border },
                  selected && { backgroundColor: theme.accent },
                ]}
                onPress={() => onPatch({ durationMinutes: stepDuration(value, minutes - value.durationMinutes).durationMinutes })}>
                <Text style={[styles.chipText, { color: selected ? theme.accentText : theme.text }]}>
                  {formatDuration(minutes)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.stepperRow}>
          <Stepper
            idPrefix="duration-step"
            onStep={(delta) => onPatch({ durationMinutes: stepDuration(value, delta).durationMinutes })}
          />
        </View>

        <Field
          testID="form-phone"
          label={tr.phone}
          theme={theme}
          value={phone}
          keyboardType="phone-pad"
          onChangeText={(t) => {
            setPhone(t);
            if (isNew) onPatch({ phone: blankToNull(t) });
          }}
          onBlur={isNew ? undefined : commitPhone}
        />
        {call || whatsapp ? (
          <View style={styles.wrapRow}>
            {call ? (
              <Action testID="action-call" label={tr.call} theme={theme} onPress={() => props.onOpenUrl(call)} />
            ) : null}
            {whatsapp ? (
              <Action
                testID="action-whatsapp"
                label={tr.whatsapp}
                theme={theme}
                onPress={() => props.onOpenUrl(whatsapp)}
              />
            ) : null}
          </View>
        ) : null}

        <Field
          testID="form-address"
          label={tr.address}
          theme={theme}
          value={address}
          onChangeText={(t) => {
            setAddress(t);
            if (isNew) onPatch({ address: blankToNull(t) });
          }}
          onBlur={isNew ? undefined : commitAddress}
        />
        {value.address ? (
          <View style={styles.wrapRow}>
            <Action
              testID="action-map"
              label={tr.openMap}
              theme={theme}
              onPress={() => props.onOpenUrl(mapsUrl(value.address ?? ''))}
            />
          </View>
        ) : null}

        <Field
          testID="form-price"
          label={tr.price}
          theme={theme}
          value={price}
          keyboardType="decimal-pad"
          onChangeText={(t) => {
            setPrice(t);
            if (isNew) onPatch({ price: parsePrice(t) });
          }}
          onBlur={isNew ? undefined : commitPrice}
        />
        {value.price !== null ? (
          <Text style={[styles.hint, { color: theme.textMuted }]}>{formatPrice(value.price)}</Text>
        ) : null}

        {isNew ? null : (
          <>
            <Text style={[styles.label, { color: theme.textMuted }]}>{tr.status}</Text>
            <View style={styles.wrapRow}>
              {STATUS_BUTTONS.map(({ status, label }) => {
                const selected = value.status === status;
                return (
                  <Pressable
                    key={status}
                    testID={`status-${status}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.statusButton,
                      { borderColor: selected ? theme.accent : theme.border },
                      selected && { backgroundColor: theme.accent },
                    ]}
                    onPress={() => onPatch({ status: selected ? 'planned' : status })}>
                    <Text style={[styles.chipText, { color: selected ? theme.accentText : theme.text }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              testID="form-delete"
              accessibilityRole="button"
              style={[styles.delete, { borderColor: theme.danger }]}
              onPress={props.onDelete}>
              <Text style={[styles.chipText, { color: theme.danger }]}>{tr.delete}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Field(props: {
  testID: string;
  label: string;
  theme: Theme;
  value: string;
  keyboardType?: KeyboardTypeOptions;
  autoFocus?: boolean;
  onChangeText(text: string): void;
  onBlur?: () => void;
}) {
  const { theme } = props;
  return (
    <>
      <Text style={[styles.label, { color: theme.textMuted }]}>{props.label}</Text>
      <TextInput
        testID={props.testID}
        accessibilityLabel={props.label}
        value={props.value}
        autoFocus={props.autoFocus}
        keyboardType={props.keyboardType}
        style={[styles.box, styles.boxText, { borderColor: theme.border, color: theme.text }]}
        onChangeText={props.onChangeText}
        onBlur={props.onBlur}
      />
    </>
  );
}

function Action(props: { testID: string; label: string; theme: Theme; onPress(): void }) {
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      style={[styles.chip, { borderColor: props.theme.accent }]}
      onPress={props.onPress}>
      <Text style={[styles.chipText, { color: props.theme.accent }]}>{props.label}</Text>
    </Pressable>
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
  headerButton: { minWidth: 80, minHeight: sizes.touch, paddingHorizontal: 8, justifyContent: 'center' },
  headerLink: { fontSize: 17, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  saveButton: {
    minWidth: 80,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: sizes.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 16, fontWeight: '700' },
  body: { padding: sizes.pad, paddingBottom: 48, gap: 6 },
  label: { fontSize: 14, marginTop: 10 },
  box: {
    minHeight: sizes.touch,
    borderWidth: 1,
    borderRadius: sizes.radius,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  boxText: { fontSize: 17 },
  hint: { fontSize: 14 },
  warning: { fontSize: 14, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, overflow: 'hidden' },
  stepperRow: { flexDirection: 'row' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 44,
    minWidth: sizes.touch,
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 15, fontWeight: '600' },
  statusButton: {
    flexGrow: 1,
    minHeight: sizes.touch,
    paddingHorizontal: 12,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: {
    marginTop: 24,
    minHeight: sizes.touch,
    borderRadius: sizes.radius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
