import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { AppointmentPatch } from '@/data/appointmentsRepo';
import { newDraft, setDuration, setUntimed, type EntryDraft } from '@/domain/entryDraft';
import { findOverlaps } from '@/domain/overlap';
import { toDateKey } from '@/domain/time';
import type { Appointment } from '@/domain/types';
import { useDataVersion, useDayAppointments, useFirms, useMutations, useRepos, useSettings } from '@/state/AppData';
import { canAddAsFirm } from '@/visits/firmMatch';
import { tr } from '@/strings/tr';
import { AppointmentForm } from '@/ui/AppointmentForm';
import { DatePick } from '@/ui/DatePick';
import { confirmAction } from '@/ui/dialogs';
import { useTheme } from '@/ui/theme';

type Params = {
  id: string;
  date?: string;
  start?: string;
  duration?: string;
  text?: string;
  phone?: string;
  address?: string;
  firmId?: string;
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function openUrl(url: string) {
  Linking.openURL(url).catch(() => {});
}

/** Randevu ayrıntısı. `id` 'new' ise hızlı girişten taşınan taslakla yeni kayıt açar. */
export default function AppointmentScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<Params>();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.bgGrouped }]}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        {params.id === 'new' ? <NewAppointment params={params} /> : <ExistingAppointment id={params.id} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function NewAppointment({ params }: { params: Params }) {
  const settings = useSettings();
  const { createEntry } = useMutations();
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<EntryDraft>(() => {
    const start = Number(params.start);
    const base = newDraft(
      params.date ?? toDateKey(new Date()),
      Number.isFinite(start) && params.start !== undefined ? start : settings.workStartMinutes,
      settings,
    );
    const duration = Number(params.duration);
    // Hızlı girişten saatsiz gelen taslakta başlangıç boş metindir.
    const timed = Number.isFinite(duration) && duration > 0 ? setDuration(base, duration) : base;
    return {
      ...(params.start === '' ? setUntimed(timed, true, settings) : timed),
      text: params.text ?? '',
      phone: params.phone || null,
      address: params.address || null,
      firmId: params.firmId || null,
    };
  });
  const firms = useFirms();
  const [addAsFirm, setAddAsFirm] = useState(false);
  const sameDay = useDayAppointments(draft.date);

  async function save() {
    if (saving || draft.text.trim() === '') return;
    setSaving(true);
    try {
      await createEntry(draft, { addAsFirm: addAsFirm && canAddAsFirm(draft.text, draft.firmId, firms) });
      goBack();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AppointmentForm
        value={{ ...draft, status: 'planned' }}
        isNew
        conflicts={findOverlaps(draft, sameDay)}
        onPatch={(patch) => setDraft((d) => ({ ...d, ...withoutStatus(patch) }))}
        onSave={save}
        onDelete={() => {}}
        onClose={goBack}
        onPickDate={() => setPicking(true)}
        onOpenUrl={openUrl}
        onToggleUntimed={() => setDraft((d) => setUntimed(d, d.startMinutes !== null, settings))}
        addAsFirm={
          canAddAsFirm(draft.text, draft.firmId, firms)
            ? { selected: addAsFirm, onToggle: () => setAddAsFirm((v) => !v) }
            : undefined
        }
      />
      {picking ? (
        <DatePick
          value={draft.date}
          onPick={(date) => setDraft((d) => ({ ...d, date }))}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

function withoutStatus(patch: AppointmentPatch): Partial<EntryDraft> {
  const { status: _status, ...rest } = patch;
  return rest;
}

function ExistingAppointment({ id }: { id: string }) {
  const repos = useRepos();
  const settings = useSettings();
  const version = useDataVersion();
  const { update, remove } = useMutations();
  const [picking, setPicking] = useState(false);
  // undefined: yükleniyor, null: yok ya da silinmiş
  const [found, setFound] = useState<Appointment | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    repos.appointments.get(id).then((a) => {
      if (alive) setFound(a);
    });
    return () => {
      alive = false;
    };
  }, [repos, id, version]);

  useEffect(() => {
    if (found === null) goBack();
  }, [found]);

  const sameDay = useDayAppointments(found?.date ?? '');
  if (!found) return null;

  const patch = (p: AppointmentPatch) => void update(id, p).catch(() => {});

  return (
    <>
      <AppointmentForm
        value={found}
        isNew={false}
        conflicts={findOverlaps(found, sameDay)}
        onPatch={patch}
        onSave={() => {}}
        onDelete={() => confirmAction(tr.deleteConfirm, tr.delete, () => void remove(id), true)}
        onClose={goBack}
        onPickDate={() => setPicking(true)}
        onOpenUrl={openUrl}
        onToggleUntimed={() => {
          const next = setUntimed(found, found.startMinutes !== null, settings);
          patch({ startMinutes: next.startMinutes, durationMinutes: next.durationMinutes });
        }}
      />
      {picking ? (
        <DatePick value={found.date} onPick={(date) => patch({ date })} onClose={() => setPicking(false)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
