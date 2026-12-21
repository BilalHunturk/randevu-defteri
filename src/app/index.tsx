import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildDayRows, untimedOf } from '@/domain/dayRows';
import { canSave, defaultStartForAdd, newDraft, setUntimed, stepStart, type EntryDraft } from '@/domain/entryDraft';
import { findOverlaps } from '@/domain/overlap';
import { addDays, fromDateKey, toDateKey, weekOf } from '@/domain/time';
import type { Appointment, AppointmentStatus, Suggestion } from '@/domain/types';
import {
  useDayAppointments,
  useDraftCount,
  useFirms,
  useMutations,
  useRepos,
  useSettings,
  useWeekCounts,
  useWaiting,
  useWeekDraftCounts,
} from '@/state/AppData';
import { tr } from '@/strings/tr';
import { DatePick } from '@/ui/DatePick';
import { DayPage, type DayPageHandle } from '@/ui/DayPage';
import { autoScrollDelta, dropTargetAt, type Rect } from '@/ui/dropTarget';
import { ReactionBar } from '@/ui/ReactionBar';
import {
  barGeometry,
  hoveredIndex,
  leavesBarTowardStrip,
  placeBar,
  placeFirmBar,
  reactionsFor,
  type Reaction,
} from '@/ui/reactionGeometry';
import { EntryBar } from '@/ui/EntryBar';
import { sizes, useTheme } from '@/ui/theme';
import { monthOf, nextWorkDay, weekdayIndex } from '@/visits/calendar';
import { canAddAsFirm, mergeSuggestions } from '@/visits/firmMatch';
import { monthAction } from '@/visits/monthAction';
import type { Firm } from '@/visits/types';
import { UndoBar } from '@/ui/UndoBar';
import { useHorizontalSwipe } from '@/ui/useHorizontalSwipe';
import { useKeyboardVisible } from '@/ui/useKeyboardVisible';
import { WaitingPanel } from '@/ui/WaitingPanel';
import { WeekStrip, type WeekStripHandle } from '@/ui/WeekStrip';

const UNDO_MS = 5000;

/** "2026-09" → 8 (Eylül). */
function monthIndex(month: string): number {
  return Number(month.slice(5, 7)) - 1;
}

const UNDO_MESSAGE: Record<AppointmentStatus, string> = {
  done: tr.undoDone,
  noShow: tr.undoNoShow,
  cancelled: tr.undoCancelled,
  planned: tr.undoPlanned,
};

function minutesOfDay(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

/** Ana ekran: bugünün sayfası. */
export default function DayScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [today, setToday] = useState(() => toDateKey(new Date()));
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);
  // "Gün seç" ile başka güne taşınan kayıt.
  const [moving, setMoving] = useState<Appointment | null>(null);
  const [draftState, setDraft] = useState<EntryDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [addAsFirm, setAddAsFirm] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [nowMinutes, setNowMinutes] = useState(minutesOfDay);
  const [focus, setFocus] = useState<{ minutes: number; token: number } | null>(null);
  const window = useWindowDimensions();
  // Basılı tutunca açılan çubuk. dragging: parmak hâlâ ekranda, kaydırarak seçiliyor.
  // top: çubuğun ekrandaki yüksekliği (dokunma olaylarıyla aynı koordinat).
  const [menu, setMenu] = useState<{ id: string; top: number; dragging: boolean } | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  // Çubuğu çizen katmanın ekrandaki üst kenarı; ekran koordinatını katman koordinatına çevirir.
  const [overlayY, setOverlayY] = useState(0);
  const menuId = menu?.id ?? null;
  const overlayRef = useRef<ComponentRef<typeof View>>(null);
  // Bekleyenler paneli ve oradan bir firmayı sürükleyip güne ya da saate bırakmak.
  const [waitingOpen, setWaitingOpen] = useState(false);
  // Sürüklenen şey: bekleyenlerden bir firma ya da çubuğu açılmış bir firma kartı.
  const [drag, setDrag] = useState<
    ({ firm: Firm; card?: undefined } | { firm?: undefined; card: Appointment }) & { x: number; y: number } | null
  >(null);
  // Çubuk açıldığında ölçülen hafta şeridinin günleri; kart sürüklemesi buna bakar.
  const menuDays = useRef<{ date: string; rect: Rect }[] | null>(null);
  // Hafta şeridinin alt kenarı (sayfa koordinatı); firma kartının çubuğu bunun üstüne açılmaz.
  const stripBottom = useRef<number | null>(null);
  const [dragOverlayY, setDragOverlayY] = useState(0);
  const dragOverlayRef = useRef<ComponentRef<typeof View>>(null);
  const dragZones = useRef<{ page: Rect; days: { date: string; rect: Rect }[] } | null>(null);
  const lastFinger = useRef<{ x: number; y: number } | null>(null);
  const pageRef = useRef<DayPageHandle>(null);
  const stripRef = useRef<WeekStripHandle>(null);
  // run: null ise çubuk yalnızca bilgi verir.
  const [undo, setUndo] = useState<{ message: string; run: (() => Promise<unknown>) | null } | null>(null);

  /** Gün sayfasını verilen saatin satırına kaydırır. */
  const focusOn = useCallback(
    (minutes: number) => setFocus((f) => ({ minutes, token: (f?.token ?? 0) + 1 })),
    [],
  );

  // "Şimdi" çizgisi dakikayı izler.
  useEffect(() => {
    const timer = setInterval(() => setNowMinutes(minutesOfDay()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Bugünün sayfası açıldığında şu anki saate gelir.
  useEffect(() => {
    if (date === today) focusOn(minutesOfDay());
  }, [date, today, focusOn]);

  // "Geri al" çubuğu birkaç saniye sonra kendiliğinden kaybolur.
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  // Uygulama arka planda gece yarısını geçtiyse öne gelince yeni günü açar.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const now = toDateKey(new Date());
      setToday((prev) => {
        if (prev !== now) setDate(now);
        return now;
      });
    });
    return () => sub.remove();
  }, []);

  // Android'in geri tuşu, giriş açıkken uygulamadan çıkmak yerine önce girişi kapatır.
  const entryOpen = draftState !== null;
  useEffect(() => {
    if (!entryOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setDraft(null);
      return true;
    });
    return () => sub.remove();
  }, [entryOpen]);

  const settings = useSettings();
  const repos = useRepos();
  const appointments = useDayAppointments(date);
  const firms = useFirms();
  const waiting = useWaiting(today);
  const dragging = drag !== null;
  const untimed = untimedOf(appointments);
  // Firması olmayan kullanıcının sayfası değişmez.
  const showUntimed = firms.length > 0 || untimed.length > 0;
  const counts = useWeekCounts(weekOf(date));
  const draftCounts = useWeekDraftCounts(weekOf(date));
  const draftsInMonth = useDraftCount(monthOf(date));
  const { createEntry, update, remove, undoRemove, sendToWaiting, prepareMonth, confirmMonth, dropFirm } = useMutations();
  const action = monthAction({
    today,
    selected: date,
    hasMonthlyFirm: firms.some((f) => f.monthly && f.deletedAt === null),
    draftsInSelectedMonth: draftsInMonth,
  });

  // Klavye açılınca sayfa küçülür; yazılan randevunun satırı klavyenin arkasında kalmasın.
  const entryStart = draftState?.startMinutes ?? null;
  useEffect(() => {
    if (!keyboardVisible || entryStart === null) return;
    const timer = setTimeout(() => focusOn(entryStart), 80);
    return () => clearTimeout(timer);
  }, [keyboardVisible, entryStart, focusOn]);
  const swipe = useHorizontalSwipe((direction) => setDate((d) => addDays(d, direction)), menu === null && !dragging);

  // Sürüklerken parmak sayfanın üst ya da alt kenarında durursa sayfa kendiliğinden kayar.
  useEffect(() => {
    if (!dragging) return;
    const timer = setInterval(() => {
      const zones = dragZones.current;
      const finger = lastFinger.current;
      if (!zones || !finger) return;
      const dy = autoScrollDelta(finger.y, zones.page);
      if (dy !== 0) pageRef.current?.scrollBy(dy);
    }, 32);
    return () => clearInterval(timer);
  }, [dragging]);

  // Android'in geri tuşu çubuğu kapatır.
  const menuOpen = menu !== null;
  useEffect(() => {
    if (!menuOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMenu(null);
      return true;
    });
    return () => sub.remove();
  }, [menuOpen]);

  // Giriş açıkken gün değiştirilirse taslak bakılan güne taşınır.
  const draft = draftState && draftState.date !== date ? { ...draftState, date } : draftState;
  const query = draft?.text ?? '';

  useEffect(() => {
    let alive = true;
    Promise.all([repos.firms.suggest(query), repos.appointments.suggest(query)]).then(([fromFirms, past]) => {
      if (alive) setSuggestions(mergeSuggestions(fromFirms, past, query));
    });
    return () => {
      alive = false;
    };
  }, [repos, query]);

  const rows = buildDayRows(settings, appointments);
  const isToday = date === today;
  const day = fromDateKey(date);
  const weekday = tr.weekdaysLong[(day.getDay() + 6) % 7];
  const title = `${day.getDate()} ${tr.months[day.getMonth()]}`;

  function toggleDone(id: string) {
    const a = appointments.find((x) => x.id === id);
    if (a) void update(id, { status: a.status === 'done' ? 'planned' : 'done' });
  }

  const menuAppointment = menuId ? (appointments.find((a) => a.id === menuId) ?? null) : null;
  // Silinmiş firmanın kaydı düz randevu gibi davranır.
  const isFirmCard = menuAppointment?.firmId != null && firms.some((f) => f.id === menuAppointment.firmId);
  const menuReactions = reactionsFor(isFirmCard);

  function openMenu(id: string, pageY: number) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setHovered(null);
    const a = appointments.find((x) => x.id === id);
    const firmCard = a?.firmId != null && firms.some((f) => f.id === a.firmId);
    const top = firmCard
      ? placeFirmBar(pageY, window.height, insets.top, stripBottom.current)
      : placeBar(pageY, window.height, insets.top);
    setMenu({ id, top, dragging: true });
    menuDays.current = null;
    void stripRef.current?.measureDays().then((days) => {
      menuDays.current = days;
    });
  }

  function closeMenu() {
    setMenu(null);
    setHovered(null);
  }

  function pick(reaction: Reaction) {
    const a = menuAppointment;
    closeMenu();
    if (!a) return;
    if (reaction === 'delete') void removeFromMenu(a);
    else if (reaction === 'tomorrow') void moveTo(a, nextWorkDay(a.date, settings.offDays));
    else if (reaction === 'waiting') void toWaiting(a);
    else if (reaction === 'pickDay') setMoving(a);
    else void setStatusFromMenu(a, a.status === reaction ? 'planned' : reaction);
  }

  /** Kaydı başka güne taşır; geri alınca günü ve taslak durumu eski haline döner. */
  async function moveTo(a: Appointment, day: string) {
    if (day === a.date) return;
    await update(a.id, { date: day });
    setUndo({ message: tr.movedTo(weekdayIndex(day)), run: () => update(a.id, { date: a.date, isDraft: a.isDraft }) });
  }

  /** Ayın taslaklarını yazar; özet ve "Geri al" gösterir. */
  async function prepare(month: string) {
    const result = await prepareMonth(month);
    if (result.count === 0) {
      setUndo({ message: tr.preparedNone, run: null });
      return;
    }
    setUndo({ message: tr.prepared(result.count, monthIndex(month)), run: result.undo });
  }

  async function confirm(month: string) {
    const result = await confirmMonth(month);
    if (result.count > 0) setUndo({ message: tr.confirmed(result.count), run: result.undo });
  }

  async function toWaiting(a: Appointment) {
    const undoIt = await sendToWaiting(a, today);
    setUndo({ message: tr.undoWaiting, run: undoIt });
  }

  /** Bekleyenlerdeki bir firmaya basılı tutulunca: firma parmakla birlikte sürüklenir. */
  function startDrag(firm: Firm, x: number, y: number) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    lastFinger.current = { x, y };
    setDrag({ firm, x, y });
    dragZones.current = null;
    // Yerler sürükleme başlarken bir kez ölçülür; saat satırları kaydırmaya göre bırakırken hesaplanır.
    void Promise.all([pageRef.current?.measurePage(), stripRef.current?.measureDays()]).then(([page, days]) => {
      if (page) dragZones.current = { page, days: days ?? [] };
    });
  }

  /** Çubuk açıkken parmak hafta şeridine çıkınca: çubuk kapanır, kart parmağı izler. */
  function startCardDrag(card: Appointment, days: { date: string; rect: Rect }[], x: number, y: number) {
    closeMenu();
    void Haptics.selectionAsync().catch(() => {});
    lastFinger.current = null;
    // Kart yalnızca günlere bırakılır: sayfa alanı boş verilir, sayfa kendiliğinden kaymaz.
    dragZones.current = { page: { x: 0, y: 0, width: 0, height: 0 }, days };
    setDrag({ card, x, y });
  }

  async function finishDrag(x: number, y: number) {
    const current = drag;
    const zones = dragZones.current;
    setDrag(null);
    setWaitingOpen(false);
    dragZones.current = null;
    lastFinger.current = null;
    if (current?.card) {
      // Kart yalnızca hafta şeridindeki bir güne bırakılır; saati korunur.
      const target = zones ? dropTargetAt({ days: zones.days, untimed: null, rows: [] }, x, y) : null;
      if (target?.date) await moveTo(current.card, target.date);
      return;
    }
    if (!current || !zones || !pageRef.current) return;
    const target = dropTargetAt({ days: zones.days, ...pageRef.current.zonesIn(zones.page) }, x, y);
    if (!target) return;
    const undoIt = await dropFirm(current.firm.id, target.date ?? date, target.startMinutes);
    setUndo({ message: tr.dropped(current.firm.name), run: undoIt });
  }

  // Parmak kaldırılmadan kaydırılırken altındaki seçenek izlenir.
  function trackFinger(pageX: number, pageY: number) {
    if (drag) {
      lastFinger.current = { x: pageX, y: pageY };
      setDrag({ ...drag, x: pageX, y: pageY });
      return;
    }
    if (!menu?.dragging) return;
    const bar = barGeometry(window.width, menu.top);
    const days = menuDays.current;
    if (isFirmCard && menuAppointment && days && days.length > 0) {
      const stripBottom = Math.max(...days.map((d) => d.rect.y + d.rect.height));
      if (leavesBarTowardStrip(bar, stripBottom, pageX, pageY)) return startCardDrag(menuAppointment, days, pageX, pageY);
    }
    const index = hoveredIndex(bar, pageX, pageY, menuReactions.length);
    if (index === hovered) return;
    setHovered(index);
    if (index !== null) void Haptics.selectionAsync().catch(() => {});
  }

  // Parmak kalkınca: kalktığı yer bir seçeneğin üstündeyse o seçilir; değilse çubuk açık kalır,
  // dokunarak seçilir. Son hareketle kalkış arasında parmak kaymış olabilir, kalkış noktasına bakılır.
  function releaseFinger(pageX: number, pageY: number) {
    if (drag) return void finishDrag(pageX, pageY);
    if (!menu?.dragging) return;
    const index = hoveredIndex(barGeometry(window.width, menu.top), pageX, pageY, menuReactions.length);
    if (index !== null) pick(menuReactions[index]);
    else {
      setHovered(null);
      setMenu({ ...menu, dragging: false });
    }
  }

  /** Menüden durum değiştirir ve birkaç saniyeliğine geri almayı sunar. */
  async function setStatusFromMenu(a: Appointment, status: AppointmentStatus) {
    await update(a.id, { status });
    setUndo({ message: UNDO_MESSAGE[status], run: () => update(a.id, { status: a.status }) });
  }

  /** Menüden siler; onay sormaz, yerine geri almayı sunar. */
  async function removeFromMenu(a: Appointment) {
    await remove(a.id);
    setUndo({ message: tr.undoDeleted, run: () => undoRemove(a.id) });
  }

  function addAt(startMinutes: number) {
    // Giriş zaten açıksa yazılanı koruyup yalnızca saati taşır.
    if (!draft) setDraft(newDraft(date, startMinutes, settings));
    else {
      const timed = setUntimed(draft, false, settings);
      setDraft(stepStart(timed, startMinutes - (timed.startMinutes ?? startMinutes)));
    }
  }

  function addUntimed() {
    setDraft(draft ? setUntimed(draft, true, settings) : setUntimed(newDraft(date, settings.workStartMinutes, settings), true, settings));
  }

  /** Hızlı girişteki taslağı, telefon/adres/ücret eklenebilen tam forma taşır. */
  function openFullForm() {
    if (!draft) return;
    router.push({
      pathname: '/appointment/[id]',
      params: {
        id: 'new',
        date: draft.date,
        start: draft.startMinutes === null ? '' : String(draft.startMinutes),
        duration: String(draft.durationMinutes),
        text: draft.text,
        phone: draft.phone ?? '',
        address: draft.address ?? '',
        firmId: draft.firmId ?? '',
      },
    });
    setDraft(null);
  }

  async function save() {
    if (!draft || !canSave(draft) || saving) return;
    setSaving(true);
    try {
      await createEntry(draft, { addAsFirm: addAsFirm && canAddAsFirm(draft.text, draft.firmId, firms) });
      setDraft(null);
      setAddAsFirm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      edges={['top', 'left', 'right']}
      onTouchMove={(e) => trackFinger(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      onTouchEnd={(e) => releaseFinger(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      onTouchCancel={() => {
        // Sistem dokunmayı kestiyse sürüklenen firma hiçbir yere yazılmaz.
        if (!drag) return;
        setDrag(null);
        dragZones.current = null;
        lastFinger.current = null;
      }}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text numberOfLines={1} style={[styles.overline, { color: isToday ? theme.accent : theme.textMuted }]}>
              {isToday ? `${tr.today} · ${weekday}` : weekday}
            </Text>
            <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
              {title}
            </Text>
          </View>
          {isToday ? null : (
            <Pressable
              testID="today-button"
              accessibilityRole="button"
              style={({ pressed }) => [styles.todayPill, { backgroundColor: theme.accentSoft }, pressed && styles.pressed]}
              onPress={() => {
                setDate(today);
                focusOn(minutesOfDay());
              }}>
              <Text style={[styles.todayText, { color: theme.accent }]}>{tr.today}</Text>
            </Pressable>
          )}
          <Pressable
            testID="search-button"
            accessibilityRole="button"
            accessibilityLabel={tr.search}
            style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: theme.surface }]}
            onPress={() => router.push('/search')}>
            <Ionicons name="search" size={24} color={theme.text} />
          </Pressable>
          <Pressable
            testID="settings-button"
            accessibilityRole="button"
            accessibilityLabel={tr.settings}
            style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: theme.surface }]}
            onPress={() => router.push('/settings')}>
            <Ionicons name="settings-outline" size={24} color={theme.text} />
          </Pressable>
        </View>
        <WeekStrip
          handle={stripRef}
          selected={date}
          today={today}
          counts={counts}
          draftCounts={draftCounts}
          action={
            action === null
              ? null
              : action.kind === 'prepare'
                ? { label: tr.prepareMonth(monthIndex(action.month)), onPress: () => void prepare(action.month) }
                : { label: tr.confirmMonth, onPress: () => void confirm(action.month) }
          }
          onSelect={setDate}
          onShiftWeek={(delta) => setDate((d) => addDays(d, delta * 7))}
          onPickDate={() => setPicking(true)}
        />
        <View
          {...swipe}
          style={styles.screen}
          // Şeridin yüksekliği değişince (ay düğmesi) sayfa da yer değiştirir; şeridin alt kenarı yeniden ölçülür.
          onLayout={() =>
            void stripRef.current?.measureDays().then((days) => {
              if (days.length > 0) stripBottom.current = Math.max(...days.map((d) => d.rect.y + d.rect.height));
            })
          }>
          <DayPage
            handle={pageRef}
            rows={rows}
            onAddAt={addAt}
            onOpen={(id) => router.push({ pathname: '/appointment/[id]', params: { id } })}
            onToggleDone={toggleDone}
            onMenu={openMenu}
            scrollEnabled={menu === null && !dragging}
            nowMinutes={date === today ? nowMinutes : null}
            focus={focus}
            untimed={untimed}
            showUntimed={showUntimed}
            onAddUntimed={addUntimed}
          />
          {waiting.length > 0 || firms.length > 0 ? (
            <WaitingPanel
              items={waiting}
              open={waitingOpen}
              hidden={dragging}
              onToggle={() => setWaitingOpen((o) => !o)}
              onOpenFirm={(id) => router.push({ pathname: '/firms/[id]', params: { id } })}
              onStartDrag={startDrag}
            />
          ) : null}
          {undo ? (
            <View style={[styles.undo, { bottom: draft ? 8 : insets.bottom + 88 }]}>
              <UndoBar
                message={undo.message}
                onUndo={
                  undo.run
                    ? () => {
                        void undo.run?.();
                        setUndo(null);
                      }
                    : undefined
                }
              />
            </View>
          ) : null}
          {draft ? null : (
            <Pressable
              testID="add-button"
              accessibilityRole="button"
              accessibilityLabel={tr.add}
              style={[styles.fab, { backgroundColor: theme.accent, bottom: insets.bottom + 16 }]}
              onPress={() => setDraft(newDraft(date, defaultStartForAdd(date, new Date(), settings), settings))}>
              <Ionicons name="add" size={26} color={theme.accentText} />
              <Text style={[styles.fabText, { color: theme.accentText }]}>{tr.add}</Text>
            </Pressable>
          )}
        </View>
        {draft ? (
          // Klavye kapalıyken çubuk telefonun gezinme çubuğunun altında kalmasın.
          <View style={{ paddingBottom: keyboardVisible ? 0 : insets.bottom }}>
            <EntryBar
              draft={draft}
              suggestions={suggestions}
              conflicts={findOverlaps(draft, appointments)}
              onChange={setDraft}
              onSave={save}
              onMore={openFullForm}
              onCancel={() => setDraft(null)}
              onToggleUntimed={() => setDraft((d) => (d ? setUntimed(d, d.startMinutes !== null, settings) : d))}
              addAsFirm={
                canAddAsFirm(draft.text, draft.firmId, firms)
                  ? { selected: addAsFirm, onToggle: () => setAddAsFirm((v) => !v) }
                  : undefined
              }
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
      {picking ? <DatePick value={date} onPick={setDate} onClose={() => setPicking(false)} /> : null}
      {moving ? (
        <DatePick
          value={moving.date}
          onPick={(day) => void moveTo(moving, day)}
          onClose={() => setMoving(null)}
        />
      ) : null}
      {drag ? (
        // Parmağın altındaki küçük kart; dokunmaları kesmesin diye olayları geçirir.
        <View
          ref={dragOverlayRef}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          onLayout={() => dragOverlayRef.current?.measure((_x, _y, _w, _h, _pageX, pageY) => setDragOverlayY(pageY))}>
          <View
            testID="drag-ghost"
            style={[
              styles.ghost,
              { left: drag.x - 80, top: drag.y - dragOverlayY - 56, backgroundColor: theme.card, borderColor: theme.accent },
            ]}>
            <Text numberOfLines={1} style={[styles.ghostText, { color: theme.text }]}>
              {drag.card ? drag.card.text : drag.firm.name}
            </Text>
          </View>
        </View>
      ) : null}
      {menu && menuAppointment ? (
        // Modal kullanılmıyor: ayrı bir pencere, basılı tutan parmağın hareketini kesip alırdı.
        <View
          ref={overlayRef}
          style={StyleSheet.absoluteFill}
          // measure, dokunma olaylarıyla aynı koordinatı (pageY) verir; measureInWindow durum çubuğunu hesaba katmıyor.
          onLayout={() => overlayRef.current?.measure((_x, _y, _w, _h, _pageX, pageY) => setOverlayY(pageY))}>
          <ReactionBar
            appointment={menuAppointment}
            top={menu.top - overlayY}
            width={window.width}
            hovered={hovered}
            reactions={menuReactions}
            onPick={pick}
            onClose={closeMenu}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ghost: {
    position: 'absolute',
    width: 160,
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 2,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  ghostText: { fontSize: 15, fontWeight: '700' },
  screen: { flex: 1 },
  undo: { position: 'absolute', left: 16, right: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: sizes.pad + 4,
    paddingRight: 8,
    paddingTop: 6,
    paddingBottom: 2,
  },
  titleBlock: { flex: 1 },
  overline: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.3 },
  todayPill: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', marginRight: 4 },
  todayText: { fontSize: 14, fontWeight: '700' },
  iconButton: { width: sizes.touch, height: sizes.touch, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  fab: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    gap: 4,
    minHeight: 56,
    paddingLeft: 16,
    paddingRight: 22,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  fabText: { fontSize: 17, fontWeight: '700' },
});
