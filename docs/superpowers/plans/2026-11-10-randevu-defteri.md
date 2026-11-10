# Randevu Defteri (ilk sürüm) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kâğıt randevu defterinin yerini alan, sunucusuz, tek telefonda çalışan bir randevu uygulaması.

**Architecture:** Üç katman. `src/domain` saf TypeScript'tir (saat, çakışma, gün satırları, giriş taslağı, yedek); React ve veritabanı bilmez, tamamı birim testlidir. `src/data` küçük bir `SqlDriver` arayüzü üzerinden SQLite'a yazar; testlerde aynı arayüzün sql.js uygulaması kullanılır, telefonda expo-sqlite uygulaması. Ekranlar (`app/`, `src/ui`) ince tutulur: veriyi `src/state` üzerinden okur, kararları `src/domain` fonksiyonlarına bırakır.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript (strict), expo-router, expo-sqlite, Jest (jest-expo), @testing-library/react-native, sql.js (yalnızca test).

**Spec:** `docs/superpowers/specs/2026-11-10-randevu-defteri-design.md`

## Global Constraints

- Zorunlu alan yalnızca saat ve tek satır yazıdır; başka hiçbir alan zorunlu olamaz.
- Hızlı giriş: boş dilime dokun, yaz, kaydet. Araya ekran, seçim ya da onay girmez.
- İlk açılışta kurulum, hesap ya da tanıtım ekranı yoktur; doğrudan bugünün sayfası açılır.
- Hiçbir işlem internet gerektirmez. Ağ isteği yapan kod yoktur.
- Varsayılanlar: çalışma saatleri 09:00–19:00, dilim 30 dk; dilim seçenekleri 15/30/60.
- Süre düğmeleri: 15 dk, 30 dk, 45 dk, 1 sa, 1,5 sa, 2 sa ve "diğer". Saat ve süre 5 dakikalık adımlarla ayarlanır.
- Durumlar: tamamlandı, gelmedi, iptal. İptal edilen silinmez, üstü çizili görünür; çakışmaya ve doluluk sayısına girmez.
- Çakışma uyarır, engellemez.
- Arayüz Türkçedir; kullanıcıya görünen her metin `src/strings/tr.ts` içindedir, ekranlarda sabit metin yazılmaz.
- Her kayıtta UUID kimlik, `createdAt`, `updatedAt` bulunur; silme `deletedAt` ile işaretlenir.
- Saat, saat dilimi bilgisi olmadan saklanır: gün `'YYYY-MM-DD'`, başlangıç gece yarısından dakika. Böylece yedekten dönüşte ya da sunucuya taşımada kaymaz.
- Açık/koyu tema telefonun ayarını izler. Dokunma hedefleri en az 48×48.
- Proje kökü kısa bir yolda olmalıdır (Windows yol uzunluğu sınırı); oturumun geçici klasöründe kurulmaz.
- Expo paketleri `npx expo install` ile kurulur. Bu plan Expo modüllerinin fonksiyon adlarını vermez; kullanmadan önce kurulu sürümün belgesine bakılır (docs.expo.dev).
- Rota klasörü şablonun kullandığı yerdir (`app/` ya da `src/app/`); planda `app/` diye geçer.

## Review Focus

1. Türkçe harfler: "ilhan" yazınca "İLHAN", "isik" yazınca "Işık" bulunmalı (arama ve öneri). → Task 3, Task 5
2. Gün sonuna taşan randevu: 23:30'da 2 saatlik randevu ertesi güne taşmamalı; süre gün sonuna kırpılmalı. → Task 2, Task 4
3. Aramada `%`, `_`, `'` karakterleri: düz metin sayılmalı; çökmemeli, her şeyi eşleştirmemeli. → Task 5
4. Bozuk ya da başka uygulamaya ait yedek dosyası: anlaşılır hata, mevcut veri değişmemeli. → Task 6
5. Eski bir yedeği yüklemek: telefondaki daha yeni düzenlemeler ezilmemeli; aynı yedeği iki kez yüklemek bir şey değiştirmemeli. → Task 6

---

## Dosya yapısı

```
app/_layout.tsx              kök: veritabanını açar, AppDataProvider'ı kurar
app/index.tsx                gün ekranı (ana ekran)
app/appointment/[id].tsx     randevu ayrıntısı / düzenleme (id = 'new' olabilir)
app/search.tsx               arama
app/settings.tsx             ayarlar ve yedekleme
src/domain/types.ts          Appointment, Settings, Suggestion, hatalar
src/domain/time.ts           gün anahtarı ve dakika hesapları
src/domain/textFold.ts       Türkçe duyarsız yazı sadeleştirme
src/domain/links.ts          tel / WhatsApp / harita adresleri
src/domain/price.ts          ücret okuma ve yazma
src/domain/overlap.ts        çakışma bulma
src/domain/dayRows.ts        gün sayfasının satırları
src/domain/entryDraft.ts     giriş taslağı ve adımları
src/domain/backup.ts         yedek dosyası ve geri yükleme planı
src/data/driver.ts           SqlDriver arayüzü
src/data/schema.ts           tablo kurulumu
src/data/appointmentsRepo.ts randevu deposu
src/data/settingsRepo.ts     ayar deposu
src/data/expoDriver.ts       SqlDriver'ın expo-sqlite uygulaması
src/state/AppData.tsx        sağlayıcı ve hook'lar
src/ui/theme.ts              açık/koyu renkler, ölçüler
src/ui/WeekStrip.tsx  DayPage.tsx  EntryBar.tsx  Stepper.tsx
src/strings/tr.ts            tüm arayüz metinleri
test/sqljsDriver.ts          SqlDriver'ın sql.js uygulaması (test)
```

Testler kaynak dosyanın yanında durur: `src/domain/time.test.ts` gibi.

---

### Task 1: İskelet ve test altyapısı

**Files:**
- Create: Expo proje dosyaları, `src/strings/tr.ts`, `src/domain/types.ts`, `src/domain/types.test.ts`
- Modify: `package.json` (test betiği), `tsconfig.json` (`strict: true`)

**Interfaces:**
- Produces (`src/domain/types.ts`):

```ts
export type AppointmentStatus = 'planned' | 'done' | 'noShow' | 'cancelled';
export interface Appointment {
  id: string;               // UUID v4
  date: string;             // 'YYYY-MM-DD', yerel gün
  startMinutes: number;     // 0..1435, 5'in katı
  durationMinutes: number;  // 5..1440, 5'in katı, startMinutes + durationMinutes <= 1440
  text: string;             // kırpılmış, boş olamaz
  phone: string | null;
  address: string | null;
  price: number | null;
  status: AppointmentStatus;
  createdAt: string;        // ISO 8601, UTC
  updatedAt: string;        // ISO 8601, UTC
  deletedAt: string | null;
}
export interface Settings { workStartMinutes: number; workEndMinutes: number; slotMinutes: 15 | 30 | 60; }
export const DEFAULT_SETTINGS: Settings = { workStartMinutes: 540, workEndMinutes: 1140, slotMinutes: 30 };
export interface Suggestion { text: string; phone: string | null; address: string | null; durationMinutes: number; }
export class ValidationError extends Error { constructor(public field: string) { super(field); } }
```

- Produces (`src/strings/tr.ts`): `export const tr = { ... } as const;` Sonraki görevler kendi metinlerini buraya ekler.

- [ ] **Step 1:** Proje kökünde `npx create-expo-app@latest .` çalıştır (varsayılan şablon, expo-router dahil). Mevcut `docs/` yüzünden reddederse yan klasöre kur ve içeriğini köke taşı.
- [ ] **Step 2:** Şablonun örnek ekranlarını ve bileşenlerini sil; geriye yalnızca `app/_layout.tsx` (tek `Stack`) ve `tr.today` metnini gösteren `app/index.tsx` kalsın.
- [ ] **Step 3:** Kur: `npx expo install expo-sqlite expo-crypto expo-sharing expo-document-picker expo-file-system @react-native-community/datetimepicker react-native-gesture-handler` ve `npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev`, ardından `npm i -D sql.js @types/sql.js`. `package.json`: `"test": "jest"`, `"jest": { "preset": "jest-expo" }`.
- [ ] **Step 4:** `src/domain/types.ts` dosyasını yukarıdaki gibi yaz. Testi yaz:

```ts
test('varsayılan ayarlar 09:00–19:00, 30 dk', () => {
  expect(DEFAULT_SETTINGS).toEqual({ workStartMinutes: 540, workEndMinutes: 1140, slotMinutes: 30 });
});
```

- [ ] **Step 5:** Run: `npx jest` → PASS (1 test). Run: `npx tsc --noEmit` → hata yok.
- [ ] **Step 6:** `git init`, `.gitignore` şablondan; Commit: `chore: Expo iskeleti ve test altyapısı` (`docs/` dahil).

### Task 2: Zaman yardımcıları

**Files:** Create `src/domain/time.ts`, `src/domain/time.test.ts`

**Interfaces — Produces:**

```ts
export function formatMinutes(m: number): string;            // 990 -> '16:30'
export function toDateKey(d: Date): string;                  // yerel güne göre 'YYYY-MM-DD'
export function fromDateKey(key: string): Date;              // o günün yerel 12:00'si
export function addDays(key: string, n: number): string;
export function weekOf(key: string): string[];               // Pazartesi..Pazar, 7 anahtar
export function clampStart(m: number): number;               // 5'e yuvarla, 0..1435
export function clampDuration(start: number, d: number): number; // 5'e yuvarla, 5..(1440 - start)
```

- [ ] **Step 1: Testleri yaz**

```ts
test('formatMinutes', () => { expect(formatMinutes(990)).toBe('16:30'); expect(formatMinutes(5)).toBe('00:05'); });
test('addDays ay ve yıl sınırını geçer', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // Avrupa'da yaz saati geçişi
});
test('weekOf Pazartesi ile başlar', () => {
  const w = ['2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13','2026-11-14','2026-11-15'];
  expect(weekOf('2026-11-10')).toEqual(w);
  expect(weekOf('2026-11-15')).toEqual(w); // Pazar aynı haftadadır
});
test('toDateKey ve fromDateKey birbirinin tersidir', () => {
  expect(toDateKey(fromDateKey('2026-11-10'))).toBe('2026-11-10');
});
test('clampStart', () => { expect(clampStart(992)).toBe(990); expect(clampStart(-10)).toBe(0); expect(clampStart(1439)).toBe(1435); });
test('clampDuration gün sonuna kırpar', () => {
  expect(clampDuration(1410, 120)).toBe(30);  // 23:30 + 2 sa -> 24:00'te biter
  expect(clampDuration(600, 0)).toBe(5);
  expect(clampDuration(600, 47)).toBe(45);
});
```

- [ ] **Step 2:** Run: `npx jest src/domain/time.test.ts` → FAIL (modül yok).
- [ ] **Step 3:** `time.ts` içindeki fonksiyonları yaz. Gün hesapları yerel öğlen üzerinden yapılır ki yaz saati geçişinde gün atlamasın.
- [ ] **Step 4:** Run: aynı komut → PASS.
- [ ] **Step 5:** Commit: `feat: zaman yardımcıları`.

### Task 3: Yazı, bağlantı ve ücret yardımcıları

**Files:** Create `src/domain/textFold.ts`, `links.ts`, `price.ts` ve her birinin `.test.ts` dosyası

**Interfaces — Produces:**

```ts
export function foldText(s: string): string;            // küçük harf, Türkçe harfler sade, boşluklar tek
export function digitsOnly(s: string): string;
export function telUrl(phone: string): string | null;   // 7'den az rakam varsa null
export function whatsappUrl(phone: string): string | null;
export function mapsUrl(address: string): string;
export function parsePrice(input: string): number | null;
export function formatPrice(n: number): string;          // 1500 -> '1.500 TL', 1500.5 -> '1.500,50 TL'
```

- [ ] **Step 1: Testleri yaz**

```ts
test('foldText Türkçe harfleri sadeleştirir', () => {
  expect(foldText('İLHAN Abi')).toBe('ilhan abi');
  expect(foldText('Işık')).toBe('isik');
  expect(foldText('  Çağrı   ÖZGÜŞ ')).toBe('cagri ozgus');
});
test('telUrl', () => { expect(telUrl('0532 123 45 67')).toBe('tel:05321234567'); expect(telUrl('yok')).toBeNull(); });
test('whatsappUrl Türkiye numarasını uluslararası yapar', () => {
  const u = 'https://wa.me/905321234567';
  expect(whatsappUrl('0532 123 45 67')).toBe(u);
  expect(whatsappUrl('532 123 45 67')).toBe(u);
  expect(whatsappUrl('+90 532 123 45 67')).toBe(u);
  expect(whatsappUrl('+49 151 2345678')).toBe('https://wa.me/491512345678');
  expect(whatsappUrl('12')).toBeNull();
});
test('mapsUrl adresi kodlar', () => {
  expect(mapsUrl('Yılmaz Apt. D:5')).toBe('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Yılmaz Apt. D:5'));
});
test('parsePrice Türkçe yazımı okur', () => {
  expect(parsePrice('1500')).toBe(1500);
  expect(parsePrice('1.500')).toBe(1500);
  expect(parsePrice('1500,50')).toBe(1500.5);
  expect(parsePrice('')).toBeNull();
  expect(parsePrice('abc')).toBeNull();
  expect(parsePrice('-5')).toBeNull();
});
test('formatPrice', () => { expect(formatPrice(1500)).toBe('1.500 TL'); expect(formatPrice(1500.5)).toBe('1.500,50 TL'); });
```

- [ ] **Step 2:** Run: `npx jest src/domain/textFold.test.ts src/domain/links.test.ts src/domain/price.test.ts` → FAIL.
- [ ] **Step 3:** Fonksiyonları yaz. `foldText` harf eşlemesini elle yapar (`İ`,`I`,`ı`→`i`; `ş`→`s`; `ğ`→`g`; `ü`→`u`; `ö`→`o`; `ç`→`c`); `toLocaleLowerCase('tr')` kullanılmaz, çünkü telefonun JS motorunda yerel ayar desteği garanti değildir. `formatPrice` de aynı nedenle `Intl` kullanmaz. `whatsappUrl`: `+` ile başlıyorsa rakamları olduğu gibi alır; `0` ile başlayan 11 haneyi ve `5` ile başlayan 10 haneyi `90…` yapar.
- [ ] **Step 4:** Run: aynı komut → PASS.
- [ ] **Step 5:** Commit: `feat: yazı, bağlantı ve ücret yardımcıları`.

### Task 4: Çakışma, gün satırları, giriş taslağı

**Files:** Create `src/domain/overlap.ts`, `dayRows.ts`, `entryDraft.ts` ve `.test.ts` dosyaları

**Interfaces:**
- Consumes: `clampStart`, `clampDuration` (Task 2); türler (Task 1).
- Produces:

```ts
// overlap.ts
export function findOverlaps(
  candidate: { id?: string; date: string; startMinutes: number; durationMinutes: number },
  others: Appointment[],
): Appointment[];   // aynı id, başka gün, iptal ve silinmiş olanlar hariç; uç uca değen çakışmaz

// dayRows.ts
export interface DayRow { startMinutes: number; starting: Appointment[]; continuing: Appointment[]; }
export function buildDayRows(settings: Settings, appointments: Appointment[]): DayRow[];

// entryDraft.ts
export interface EntryDraft {
  date: string; startMinutes: number; durationMinutes: number; text: string;
  phone: string | null; address: string | null; price: number | null;
}
export const DURATION_PRESETS = [15, 30, 45, 60, 90, 120] as const;
export function newDraft(date: string, startMinutes: number, settings: Settings): EntryDraft; // süre = settings.slotMinutes
export function stepStart(d: EntryDraft, delta: number): EntryDraft;
export function setDuration(d: EntryDraft, minutes: number): EntryDraft;
export function stepDuration(d: EntryDraft, delta: number): EntryDraft;
export function applySuggestion(d: EntryDraft, s: Suggestion): EntryDraft; // yazı, telefon, adres, süre
export function canSave(d: EntryDraft): boolean;                            // yazı kırpılınca boş değilse
export function defaultStartForAdd(date: string, now: Date, settings: Settings): number;
```

`buildDayRows` kuralları: satırlar `slotMinutes` adımıyla ilerler; aralık çalışma saatleridir, o gün daha erken başlayan ya da daha geç biten randevu varsa onu kapsayacak kadar dilim sınırına genişler. `starting`: o dilimde başlayanlar (iptaller dahil), başlangıca sonra `createdAt`'e göre sıralı. `continuing`: daha önce başlayıp bu dilimde hâlâ süren, iptal olmayanlar. Silinmişler hiç girmez.

`defaultStartForAdd`: `date` bugünse şu andan sonraki ilk dilim sınırı (en çok 1435); başka günse `workStartMinutes`.

- [ ] **Step 1: Testleri yaz** (`ap(over)` test içinde tanımlı, tam alanlı `Appointment` üreten yardımcıdır; varsayılanı `2026-11-10`, 16:30, 30 dk, `planned`)

```ts
// overlap.test.ts
test('kesişen randevuyu bulur, uç uca değeni bulmaz', () => {
  const a = ap({ id: 'a', startMinutes: 990, durationMinutes: 30 });
  expect(findOverlaps({ date: a.date, startMinutes: 1005, durationMinutes: 30 }, [a])).toEqual([a]);
  expect(findOverlaps({ date: a.date, startMinutes: 1020, durationMinutes: 30 }, [a])).toEqual([]);
});
test('iptal, silinmiş, başka gün ve kendisi sayılmaz', () => {
  const base = { date: '2026-11-10', startMinutes: 990, durationMinutes: 30 };
  expect(findOverlaps(base, [ap({ status: 'cancelled' })])).toEqual([]);
  expect(findOverlaps(base, [ap({ deletedAt: '2026-11-01T00:00:00.000Z' })])).toEqual([]);
  expect(findOverlaps(base, [ap({ date: '2026-11-11' })])).toEqual([]);
  expect(findOverlaps({ ...base, id: 'a' }, [ap({ id: 'a' })])).toEqual([]);
});

// dayRows.test.ts
test('boş gün: 09:00–19:00 arası 20 satır', () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, []);
  expect(rows).toHaveLength(20);
  expect(rows[0].startMinutes).toBe(540);
  expect(rows[19].startMinutes).toBe(1110);
});
test('16:45 başlayan 30 dk randevu 16:30 satırında başlar, 17:00 satırında sürer', () => {
  const a = ap({ startMinutes: 1005, durationMinutes: 30 });
  const rows = buildDayRows(DEFAULT_SETTINGS, [a]);
  expect(rows.find(r => r.startMinutes === 990)!.starting).toEqual([a]);
  expect(rows.find(r => r.startMinutes === 1020)!.continuing).toEqual([a]);
  expect(rows.find(r => r.startMinutes === 1050)!.continuing).toEqual([]);
});
test('çalışma saatleri dışındaki randevu için sayfa uzar', () => {
  const rows = buildDayRows(DEFAULT_SETTINGS, [ap({ startMinutes: 430 }), ap({ id: 'b', startMinutes: 1110, durationMinutes: 120 })]);
  expect(rows[0].startMinutes).toBe(420);
  expect(rows[rows.length - 1].startMinutes).toBe(1200);
});
test('iptal başladığı satırda görünür ama sonraki satırı doldurmaz; silinmiş hiç görünmez', () => {
  const c = ap({ status: 'cancelled', startMinutes: 600, durationMinutes: 60 });
  const d = ap({ id: 'd', startMinutes: 660, deletedAt: '2026-11-01T00:00:00.000Z' });
  const rows = buildDayRows(DEFAULT_SETTINGS, [c, d]);
  expect(rows.find(r => r.startMinutes === 600)!.starting).toEqual([c]);
  expect(rows.find(r => r.startMinutes === 630)!.continuing).toEqual([]);
  expect(rows.find(r => r.startMinutes === 660)!.starting).toEqual([]);
});

// entryDraft.test.ts
const s = DEFAULT_SETTINGS;
test('yeni taslak varsayılan süreyle gelir ve boşken kaydedilemez', () => {
  const d = newDraft('2026-11-10', 990, s);
  expect(d.durationMinutes).toBe(30);
  expect(canSave(d)).toBe(false);
  expect(canSave({ ...d, text: '   ' })).toBe(false);
  expect(canSave({ ...d, text: 'İlhan abi' })).toBe(true);
});
test('saat adımı süreyi gün sonuna kırpar', () => {
  const d = setDuration(newDraft('2026-11-10', 1320, s), 120);   // 22:00, 2 sa
  expect(stepStart(d, 60)).toMatchObject({ startMinutes: 1380, durationMinutes: 60 });
  expect(stepStart(newDraft('2026-11-10', 0, s), -5).startMinutes).toBe(0);
});
test('süre adımı 5 dakikanın altına inmez', () => {
  expect(stepDuration(setDuration(newDraft('2026-11-10', 600, s), 5), -5).durationMinutes).toBe(5);
});
test('öneri yazıyı, telefonu, adresi ve süreyi getirir', () => {
  const d = applySuggestion(newDraft('2026-11-10', 780, s), { text: 'Selin Hanım boya', phone: '0532 123 45 67', address: null, durationMinutes: 120 });
  expect(d).toMatchObject({ text: 'Selin Hanım boya', phone: '0532 123 45 67', durationMinutes: 120, startMinutes: 780 });
});
test('ekle düğmesinin varsayılan saati', () => {
  expect(defaultStartForAdd('2026-11-10', new Date(2026, 10, 10, 14, 10), s)).toBe(870);  // 14:30
  expect(defaultStartForAdd('2026-11-12', new Date(2026, 10, 10, 14, 10), s)).toBe(540);
  expect(defaultStartForAdd('2026-11-10', new Date(2026, 10, 10, 23, 58), s)).toBe(1435);
});
```

- [ ] **Step 2:** Run: `npx jest src/domain/overlap.test.ts src/domain/dayRows.test.ts src/domain/entryDraft.test.ts` → FAIL.
- [ ] **Step 3:** Üç dosyayı yaz. Hiçbir fonksiyon girdisini değiştirmez; yeni nesne döndürür.
- [ ] **Step 4:** Run: aynı komut → PASS.
- [ ] **Step 5:** Commit: `feat: çakışma, gün satırları ve giriş taslağı`.

### Task 5: Veritabanı, randevu ve ayar depoları

**Files:** Create `src/data/driver.ts`, `schema.ts`, `appointmentsRepo.ts`, `settingsRepo.ts`, `test/sqljsDriver.ts`, `src/data/appointmentsRepo.test.ts`, `src/data/settingsRepo.test.ts`

**Interfaces:**
- Consumes: `foldText`, `digitsOnly` (Task 3); `clampStart`, `clampDuration` (Task 2); `EntryDraft` (Task 4).
- Produces:

```ts
// driver.ts
export type SqlParam = string | number | null;
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  transaction(fn: () => Promise<void>): Promise<void>;
}
// schema.ts
export function migrate(db: SqlDriver): Promise<void>;   // PRAGMA user_version ile; iki kez çağrılabilir
// appointmentsRepo.ts
export type AppointmentPatch = Partial<Pick<Appointment,
  'date' | 'startMinutes' | 'durationMinutes' | 'text' | 'phone' | 'address' | 'price' | 'status'>>;
export interface AppointmentsRepo {
  create(draft: EntryDraft): Promise<Appointment>;
  update(id: string, patch: AppointmentPatch): Promise<Appointment>;
  remove(id: string): Promise<void>;                               // deletedAt yazar
  get(id: string): Promise<Appointment | null>;                    // silinmişse null
  listByDate(date: string): Promise<Appointment[]>;                // silinmemişler, başlangıca göre
  countsByDate(dates: string[]): Promise<Record<string, number>>;  // iptal ve silinmiş hariç; her anahtar döner
  search(query: string, limit?: number): Promise<Appointment[]>;   // tarih ve saat azalan; varsayılan 100
  suggest(query: string, limit?: number): Promise<Suggestion[]>;   // en yeniden; yazıya göre tekil; varsayılan 5
  exportAll(): Promise<Appointment[]>;                             // silinmişler dahil
  upsertMany(items: Appointment[]): Promise<void>;                 // tek işlemde (transaction)
}
export function createAppointmentsRepo(db: SqlDriver, deps: { newId: () => string; now: () => Date }): AppointmentsRepo;
// settingsRepo.ts
export interface SettingsRepo { get(): Promise<Settings>; save(s: Settings): Promise<void>; }
export function createSettingsRepo(db: SqlDriver): SettingsRepo;
// test/sqljsDriver.ts
export function createTestDriver(): Promise<SqlDriver>;   // bellekte, her çağrıda boş veritabanı
```

Şema (sürüm 1):

```sql
CREATE TABLE appointments (
  id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL,
  start_minutes INTEGER NOT NULL, duration_minutes INTEGER NOT NULL,
  text TEXT NOT NULL, search_text TEXT NOT NULL,
  phone TEXT, address TEXT, price REAL,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE INDEX idx_appointments_date ON appointments(date);
CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
```

`search_text` = `foldText(text + ' ' + phone + ' ' + digitsOnly(phone) + ' ' + address)`; her `create`, `update` ve `upsertMany` yeniden hesaplar. `search` ve `suggest` sorguyu `foldText` ile sadeleştirir, `LIKE ... ESCAPE` ile "içinde geçer" arar. `suggest` 2 karakterden kısa sorguda boş döner. `create` ve `update`: yazı kırpılır, boşsa `ValidationError('text')`; saat ve süre `clampStart` / `clampDuration` ile düzeltilir; boş metinli telefon ve adres `null` olur. `remove`, `deletedAt` ile birlikte `updatedAt` değerini de yazar; böylece eski bir yedek silinmiş kaydı geri getirmez. `settingsRepo.save`: `workEndMinutes <= workStartMinutes` ise `ValidationError('workHours')`, dilim 15/30/60 dışındaysa `ValidationError('slotMinutes')`.

- [ ] **Step 1: Testleri yaz** (`setup()` her testte `createTestDriver` + `migrate` ile `{ repo, settings, db, clock }` kurar; `newId` sayaçlıdır, `now` yalnızca `clock.advance(ms)` ile ilerleyen sabit bir saattir; `draft(over)` `newDraft('2026-11-10', 990, DEFAULT_SETTINGS)` üzerine yazar)

```ts
test('create kaydeder ve listByDate saat sırasıyla döndürür', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'Niyazi kesim', startMinutes: 1020 }));
  const a = await repo.create(draft({ text: '  İlhan abi ' }));
  expect(a).toMatchObject({ text: 'İlhan abi', status: 'planned', deletedAt: null, phone: null });
  expect((await repo.listByDate('2026-11-10')).map(x => x.text)).toEqual(['İlhan abi', 'Niyazi kesim']);
});
test('boş yazı reddedilir', async () => {
  const { repo } = await setup();
  await expect(repo.create(draft({ text: '  ' }))).rejects.toThrow(ValidationError);
});
test('gün sonuna taşan süre kırpılır', async () => {
  const { repo } = await setup();
  const a = await repo.create(draft({ text: 'gece', startMinutes: 1410, durationMinutes: 120 }));
  expect(a.durationMinutes).toBe(30);
});
test('update alanı ve updatedAt değerini değiştirir, createdAt aynı kalır', async () => {
  const { repo, clock } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  clock.advance(60_000);
  const b = await repo.update(a.id, { status: 'done', startMinutes: 1050 });
  expect(b).toMatchObject({ status: 'done', startMinutes: 1050, createdAt: a.createdAt });
  expect(b.updatedAt > a.updatedAt).toBe(true);
});
test('remove sonrası listede ve get içinde görünmez, exportAll içinde durur', async () => {
  const { repo, clock } = await setup();
  const a = await repo.create(draft({ text: 'İlhan abi' }));
  clock.advance(60_000);
  await repo.remove(a.id);
  expect(await repo.listByDate('2026-11-10')).toEqual([]);
  expect(await repo.get(a.id)).toBeNull();
  const kept = (await repo.exportAll())[0];
  expect(kept.deletedAt).not.toBeNull();
  expect(kept.updatedAt > a.updatedAt).toBe(true);
});
test('countsByDate iptal ve silinmişi saymaz, boş gün için 0 döner', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'a' }));
  const c = await repo.create(draft({ text: 'c' })); await repo.update(c.id, { status: 'cancelled' });
  const d = await repo.create(draft({ text: 'd' })); await repo.remove(d.id);
  expect(await repo.countsByDate(['2026-11-10', '2026-11-11'])).toEqual({ '2026-11-10': 1, '2026-11-11': 0 });
});
test('arama Türkçe harfe ve büyük-küçük harfe duyarsızdır; telefon ve adreste de arar', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'İLHAN abi' }));
  await repo.create(draft({ text: 'Işık Apt. ilaçlama', phone: '0532 123 45 67', address: 'Çınar Sok. 5' }));
  expect((await repo.search('ilhan')).map(x => x.text)).toEqual(['İLHAN abi']);
  expect(await repo.search('isik')).toHaveLength(1);
  expect(await repo.search('05321234567')).toHaveLength(1);
  expect(await repo.search('cinar')).toHaveLength(1);
});
test('aramada %, _ ve tek tırnak düz metindir', async () => {
  const { repo } = await setup();
  await repo.create(draft({ text: 'İlhan abi' }));
  await repo.create(draft({ text: "Ali'nin yeri %50" }));
  expect(await repo.search('%')).toHaveLength(1);
  expect(await repo.search('_')).toHaveLength(0);
  expect(await repo.search("ali'nin")).toHaveLength(1);
});
test('öneri en yeni kaydın telefonunu ve süresini getirir, aynı yazıyı tekrarlamaz', async () => {
  const { repo, clock } = await setup();
  await repo.create(draft({ text: 'Selin Hanım boya', durationMinutes: 60 }));
  clock.advance(60_000);
  await repo.create(draft({ text: 'selin hanım boya', durationMinutes: 120, phone: '0532 123 45 67' }));
  expect(await repo.suggest('sel')).toEqual([{ text: 'selin hanım boya', phone: '0532 123 45 67', address: null, durationMinutes: 120 }]);
  expect(await repo.suggest('s')).toEqual([]);
});
// settingsRepo.test.ts
test('kayıt yokken varsayılanı verir, kaydedileni geri okur', async () => {
  const { settings } = await setup();
  expect(await settings.get()).toEqual(DEFAULT_SETTINGS);
  await settings.save({ workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15 });
  expect(await settings.get()).toEqual({ workStartMinutes: 480, workEndMinutes: 1260, slotMinutes: 15 });
});
test('bitişi başlangıçtan önce olan çalışma saati reddedilir', async () => {
  const { settings } = await setup();
  await expect(settings.save({ workStartMinutes: 600, workEndMinutes: 600, slotMinutes: 30 })).rejects.toThrow(ValidationError);
});
test('migrate iki kez çağrılınca veriyi bozmaz', async () => {
  const { repo, db } = await setup();
  await repo.create(draft({ text: 'İlhan abi' }));
  await migrate(db);
  expect(await repo.listByDate('2026-11-10')).toHaveLength(1);
});
```

- [ ] **Step 2:** Run: `npx jest src/data` → FAIL.
- [ ] **Step 3:** `test/sqljsDriver.ts`, `schema.ts` ve iki depoyu yaz. Tüm SQL parametrelidir; kullanıcı metni SQL'e birleştirilmez.
- [ ] **Step 4:** Run: `npx jest src/data` → PASS.
- [ ] **Step 5:** Commit: `feat: veritabanı şeması ve depolar`.

### Task 6: Yedek dosyası ve geri yükleme planı

**Files:** Create `src/domain/backup.ts`, `src/domain/backup.test.ts`

**Interfaces — Produces:**

```ts
export interface BackupFile {
  format: 'randevu-defteri'; version: 1; exportedAt: string;
  settings: Settings; appointments: Appointment[];
}
export class BackupError extends Error {}
export function serializeBackup(appointments: Appointment[], settings: Settings, now: Date): string;
export function parseBackup(json: string): BackupFile;   // geçersizse BackupError
export interface RestorePlan { toInsert: Appointment[]; toUpdate: Appointment[]; unchanged: number; }
export function planRestore(existing: Appointment[], incoming: Appointment[]): RestorePlan;
```

`planRestore`: kimliğe göre eşleştirir. Telefonda olmayan kayıt `toInsert`'e, telefondakinden daha yeni `updatedAt` taşıyan kayıt `toUpdate`'e girer; gerisi `unchanged` sayılır. Telefonda olup yedekte olmayan kayda dokunulmaz.

- [ ] **Step 1: Testleri yaz**

```ts
test('serialize + parse aynı veriyi geri verir', () => {
  const list = [ap({ id: 'a' }), ap({ id: 'b', deletedAt: '2026-11-01T00:00:00.000Z' })];
  const file = parseBackup(serializeBackup(list, DEFAULT_SETTINGS, new Date('2026-11-10T10:00:00.000Z')));
  expect(file).toEqual({ format: 'randevu-defteri', version: 1, exportedAt: '2026-11-10T10:00:00.000Z', settings: DEFAULT_SETTINGS, appointments: list });
});
test.each([
  ['JSON değil', 'merhaba'],
  ['başka uygulama', '{"format":"baska","version":1}'],
  ['bilinmeyen sürüm', '{"format":"randevu-defteri","version":2,"appointments":[],"settings":{}}'],
  ['eksik alanlı randevu', JSON.stringify({ format: 'randevu-defteri', version: 1, exportedAt: 'x', settings: DEFAULT_SETTINGS, appointments: [{ id: 'a' }] })],
  ['boş dosya', ''],
])('geçersiz yedek reddedilir: %s', (_ad, json) => {
  expect(() => parseBackup(json)).toThrow(BackupError);
});
test('eski yedek telefondaki yeni düzenlemeyi ezmez', () => {
  const local = ap({ id: 'a', text: 'yeni', updatedAt: '2026-11-10T12:00:00.000Z' });
  const old = ap({ id: 'a', text: 'eski', updatedAt: '2026-11-09T12:00:00.000Z' });
  expect(planRestore([local], [old])).toEqual({ toInsert: [], toUpdate: [], unchanged: 1 });
});
test('yeni kayıt eklenir, daha yeni olan güncellenir, yedekte olmayana dokunulmaz', () => {
  const local = [ap({ id: 'a', updatedAt: '2026-11-09T12:00:00.000Z' }), ap({ id: 'yerel' })];
  const newer = ap({ id: 'a', text: 'güncel', updatedAt: '2026-11-10T12:00:00.000Z' });
  const added = ap({ id: 'b' });
  expect(planRestore(local, [newer, added])).toEqual({ toInsert: [added], toUpdate: [newer], unchanged: 0 });
});
test('aynı yedeği ikinci kez yüklemek hiçbir şeyi değiştirmez', () => {
  const list = [ap({ id: 'a' }), ap({ id: 'b' })];
  expect(planRestore(list, list)).toEqual({ toInsert: [], toUpdate: [], unchanged: 2 });
});
```

- [ ] **Step 2:** Run: `npx jest src/domain/backup.test.ts` → FAIL.
- [ ] **Step 3:** `backup.ts` dosyasını yaz. `parseBackup` her randevunun tüm alanlarının türünü ve `status` değerini denetler; tek bozuk satır bütün dosyayı reddettirir.
- [ ] **Step 4:** Run: aynı komut → PASS.
- [ ] **Step 5:** Commit: `feat: yedek dosyası ve geri yükleme planı`.

### Task 7: Uygulama durumu ve gün ekranı (okuma)

**Files:**
- Create: `src/data/expoDriver.ts`, `src/state/AppData.tsx`, `src/ui/theme.ts`, `src/ui/WeekStrip.tsx`, `src/ui/DayPage.tsx`, `src/ui/DayPage.test.tsx`
- Modify: `app/_layout.tsx`, `app/index.tsx`, `src/strings/tr.ts`

**Interfaces:**
- Consumes: depolar (Task 5), `buildDayRows` (Task 4), `weekOf`, `addDays`, `toDateKey`, `formatMinutes` (Task 2), `BackupFile`, `planRestore` (Task 6).
- Produces:

```ts
// expoDriver.ts
export function createExpoDriver(dbName: string): Promise<SqlDriver>;   // dbName: 'randevu-defteri.db'
// AppData.tsx
export function AppDataProvider(props: { driver: SqlDriver; children: React.ReactNode }): React.JSX.Element;
export function useDayAppointments(date: string): Appointment[];
export function useWeekCounts(dates: string[]): Record<string, number>;
export function useSettings(): Settings;
export function useRepos(): { appointments: AppointmentsRepo; settings: SettingsRepo };
export function useMutations(): {
  create(d: EntryDraft): Promise<Appointment>;
  update(id: string, patch: AppointmentPatch): Promise<Appointment>;
  remove(id: string): Promise<void>;
  saveSettings(s: Settings): Promise<void>;
  restore(file: BackupFile): Promise<void>;   // planRestore + upsertMany + ayarlar
};
// WeekStrip.tsx
export function WeekStrip(props: {
  selected: string; today: string; counts: Record<string, number>;
  onSelect(date: string): void; onShiftWeek(delta: -1 | 1): void; onPickDate(): void;
}): React.JSX.Element;
// DayPage.tsx
export function DayPage(props: {
  rows: DayRow[];
  onAddAt(startMinutes: number): void; onOpen(id: string): void; onToggleDone(id: string): void;
}): React.JSX.Element;
```

Okuma hook'ları her `useMutations` yazmasından sonra yeniden sorgular. `DayPage` satırı: solda saat, ortada o dilimde başlayan randevular (her biri `testID="appt-<id>"`; iptal üstü çizili, tamamlanan soluk; sağında `testID="tick-<id>"` tik kutusu), kalan boşluk `testID="slot-<startMinutes>"` ile dokunulabilir. Süren randevusu olan satır hafif gölgelidir ama yine dokunulabilir. Randevuda yazının yanında başlangıç saati (dilim sınırında değilse) ve dilimden uzunsa bitiş saati görünür.

Gün ekranı: üstte başlık (solda `tr.today` düğmesi, sağda arama ve ayarlar düğmeleri), altında `WeekStrip`, altında `DayPage`. Sayfada sağa-sola kaydırma günü, şeritte kaydırma haftayı değiştirir. Şeritteki ay adına dokununca tarih seçici açılır. Uygulama her açılışta bugünü gösterir.

- [ ] **Step 1: Testi yaz** (render çağrıları kurulu @testing-library/react-native sürümünün biçimine göre)

```tsx
test('boş dilime dokununca o dilimin saati bildirilir', () => {
  const onAddAt = jest.fn();
  render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [])} onAddAt={onAddAt} onOpen={jest.fn()} onToggleDone={jest.fn()} />);
  fireEvent.press(screen.getByTestId('slot-990'));
  expect(onAddAt).toHaveBeenCalledWith(990);
});
test('randevu yazısı görünür; dokununca açılır, tik ayrı çalışır', () => {
  const a = ap({ id: 'a', text: 'İlhan abi' });
  const onOpen = jest.fn(); const onToggleDone = jest.fn();
  render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [a])} onAddAt={jest.fn()} onOpen={onOpen} onToggleDone={onToggleDone} />);
  expect(screen.getByText('İlhan abi')).toBeTruthy();
  fireEvent.press(screen.getByTestId('appt-a'));
  fireEvent.press(screen.getByTestId('tick-a'));
  expect(onOpen).toHaveBeenCalledWith('a');
  expect(onToggleDone).toHaveBeenCalledWith('a');
});
test('dolu dilimde de boş alana dokunarak ikinci randevu eklenebilir', () => {
  const onAddAt = jest.fn();
  render(<DayPage rows={buildDayRows(DEFAULT_SETTINGS, [ap({ id: 'a' })])} onAddAt={onAddAt} onOpen={jest.fn()} onToggleDone={jest.fn()} />);
  fireEvent.press(screen.getByTestId('slot-990'));
  expect(onAddAt).toHaveBeenCalledWith(990);
});
```

- [ ] **Step 2:** Run: `npx jest src/ui/DayPage.test.tsx` → FAIL.
- [ ] **Step 3:** `theme.ts` (açık ve koyu palet, `useTheme()`), `DayPage`, `WeekStrip`, `expoDriver`, `AppData` dosyalarını yaz; `_layout.tsx` sürücüyü açıp `migrate` çalıştırır ve sağlayıcıyı kurar; `index.tsx` gün ekranını birleştirir. Sağlayıcı depoları `newId` için expo-crypto'nun UUID üreticisi ve `now: () => new Date()` ile kurar. `onToggleDone`: `planned` → `done`, `done` → `planned`.
- [ ] **Step 4:** Run: `npx jest` → hepsi PASS. Run: `npx tsc --noEmit` → hata yok.
- [ ] **Step 5:** Elle doğrula (`npx expo start`, Expo Go): uygulama doğrudan bugünü açar; 09:00–19:00 arası 20 satır görünür; kaydırınca gün ve hafta değişir; `Bugün` geri getirir; koyu temada okunur.
- [ ] **Step 6:** Commit: `feat: gün ekranı ve hafta şeridi`.

### Task 8: Hızlı giriş çubuğu ve ekle düğmesi

**Files:**
- Create: `src/ui/EntryBar.tsx`, `src/ui/Stepper.tsx`, `src/ui/EntryBar.test.tsx`
- Modify: `app/index.tsx`, `src/strings/tr.ts`

**Interfaces:**
- Consumes: `entryDraft.ts` ve `findOverlaps` (Task 4), `useMutations`, `useRepos`, `useDayAppointments` (Task 7), `formatMinutes` (Task 2).
- Produces:

```ts
export function EntryBar(props: {
  draft: EntryDraft; suggestions: Suggestion[]; conflicts: Appointment[];
  onChange(next: EntryDraft): void; onSave(): void; onMore(): void; onCancel(): void;
}): React.JSX.Element;
export function Stepper(props: { onStep(delta: number): void }): React.JSX.Element;  // −1 sa, −5 dk, +5 dk, +1 sa
```

Yerleşim: çubuk klavyenin hemen üstünde durur. İlk satır: saat (`testID="entry-time"`), yazı alanı (`testID="entry-text"`, otomatik odaklı, klavyenin onay tuşu kaydeder), `⋯` (`testID="entry-more"`), kaydet (`testID="entry-save"`). İkinci satır: süre düğmeleri (`testID="duration-15"` … `duration-120`, `duration-other`); seçili olan `accessibilityState.selected` taşır. Saate dokununca ikinci satır başlangıç saati için `Stepper`'a döner; "diğer"e dokununca süre için `Stepper`'a döner ve seçili süre yazıyla görünür. Öneriler çubuğun üstünde tek satırdır (`testID="suggestion-0"` …). `conflicts` doluysa `tr.conflictWarning` ve çakışan ilk randevunun saati ile yazısı görünür; kaydetme engellenmez. Hiçbir etkileşim klavyeyi kapatmaz (`keyboardShouldPersistTaps="always"`).

Gün ekranında: boş dilime dokununca `newDraft(date, startMinutes, settings)` ile çubuk açılır. Sağ altta her zaman görünen ekle düğmesi (`testID="add-button"`) `defaultStartForAdd` ile açar. Kaydedince çubuk kapanır ve sayfa yeni randevuyu gösterir. `⋯` taslağı `/appointment/new` ekranına taşır (Task 9). Öneriler yazı değiştikçe `appointments.suggest` ile, çakışmalar `findOverlaps(draft, günün randevuları)` ile hesaplanır.

- [ ] **Step 1: Testleri yaz**

```tsx
const base = newDraft('2026-11-10', 990, DEFAULT_SETTINGS);
const noop = { onChange: jest.fn(), onSave: jest.fn(), onMore: jest.fn(), onCancel: jest.fn() };
test('varsayılan süre seçili gelir ve yazı boşken kaydet kapalıdır', () => {
  render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...noop} />);
  expect(screen.getByTestId('duration-30').props.accessibilityState.selected).toBe(true);
  expect(screen.getByTestId('entry-save').props.accessibilityState.disabled).toBe(true);
  expect(screen.getByText('16:30')).toBeTruthy();
});
test('yazı yazmak taslağı günceller', () => {
  const onChange = jest.fn();
  render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...noop} onChange={onChange} />);
  fireEvent.changeText(screen.getByTestId('entry-text'), 'İlhan abi');
  expect(onChange).toHaveBeenCalledWith({ ...base, text: 'İlhan abi' });
});
test('süre düğmesi tek dokunuşla süreyi değiştirir', () => {
  const onChange = jest.fn();
  render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...noop} onChange={onChange} />);
  fireEvent.press(screen.getByTestId('duration-60'));
  expect(onChange).toHaveBeenCalledWith({ ...base, durationMinutes: 60 });
});
test('saate dokununca adım düğmeleri çıkar ve saati 5 dk ilerletir', () => {
  const onChange = jest.fn();
  render(<EntryBar draft={base} suggestions={[]} conflicts={[]} {...noop} onChange={onChange} />);
  fireEvent.press(screen.getByTestId('entry-time'));
  fireEvent.press(screen.getByText('+5 dk'));
  expect(onChange).toHaveBeenCalledWith({ ...base, startMinutes: 995 });
});
test('öneri seçilince yazı ve süre birlikte gelir', () => {
  const onChange = jest.fn();
  const s = { text: 'Selin Hanım boya', phone: null, address: null, durationMinutes: 120 };
  render(<EntryBar draft={base} suggestions={[s]} conflicts={[]} {...noop} onChange={onChange} />);
  fireEvent.press(screen.getByTestId('suggestion-0'));
  expect(onChange).toHaveBeenCalledWith(applySuggestion(base, s));
});
test('çakışma uyarısı görünür ama kaydetmeyi engellemez', () => {
  const onSave = jest.fn();
  render(<EntryBar draft={{ ...base, text: 'x' }} suggestions={[]} conflicts={[ap({ text: 'Niyazi kesim' })]} {...noop} onSave={onSave} />);
  expect(screen.getByText(/Bu saatte başka randevu var/)).toBeTruthy();
  expect(screen.getByText(/Niyazi kesim/)).toBeTruthy();
  fireEvent.press(screen.getByTestId('entry-save'));
  expect(onSave).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2:** Run: `npx jest src/ui/EntryBar.test.tsx` → FAIL.
- [ ] **Step 3:** `Stepper` ve `EntryBar` bileşenlerini yaz; `app/index.tsx` içine bağla. `tr.ts`: `conflictWarning: 'Bu saatte başka randevu var'`, `entryPlaceholder: 'İlhan abi, saç sakal'`, `save: 'Kaydet'`, `add: 'Ekle'`, `other: 'diğer'`, süre etiketleri.
- [ ] **Step 4:** Run: `npx jest` → hepsi PASS.
- [ ] **Step 5:** Elle doğrula: 16:30 dilimine dokun, "İlhan abi" yaz, klavyeden onayla → randevu 16:30 satırında görünür (toplam: bir dokunuş, yazı, bir onay). Aynı dilime ikinci randevu girerken uyarı çıkar ve kaydedilir. "Selin Hanım boya"yı 2 sa ile gir; ertesi gün "sel" yazınca öneri gelir ve seçince 2 sa seçili olur. Süre ve saat ayarı sırasında klavye kapanmaz.
- [ ] **Step 6:** Commit: `feat: hızlı giriş çubuğu ve ekle düğmesi`.

### Task 9: Randevu ayrıntısı, durum ve hızlı eylemler

**Files:**
- Create: `app/appointment/[id].tsx`
- Modify: `app/index.tsx` (randevuya dokununca aç; `⋯` yönlendirmesi), `src/strings/tr.ts`

**Interfaces:**
- Consumes: `useRepos`, `useMutations` (Task 7); `telUrl`, `whatsappUrl`, `mapsUrl`, `parsePrice`, `formatPrice` (Task 3); `Stepper`, `DURATION_PRESETS` (Task 8, Task 4).
- Produces: `/appointment/<id>` rotası; `/appointment/new?date=&start=&duration=&text=` yeni kayıt için.

Ekran tek sayfadır, alt alta: yazı; tarih (dokununca tarih seçici); saat ve süre (Task 8'deki düğmeler ve `Stepper`); telefon; adres; ücret; durum düğmeleri (`tr.statusDone` "Tamamlandı", `tr.statusNoShow` "Gelmedi", `tr.statusCancelled` "İptal"); sil. Seçili duruma tekrar dokunmak `planned`'a döndürür. Telefon doluysa ara ve WhatsApp düğmeleri, adres doluysa haritada aç düğmesi görünür; adresi üretilemeyen (`null` dönen) düğme gösterilmez. Mevcut kayıtta her alan değişikliği ayrıca kaydet düğmesi istemeden yazılır (yazı alanları odak çıkınca); yeni kayıtta tek bir kaydet düğmesi vardır. Yazı boş bırakılırsa değişiklik yazılmaz ve alan eski değerine döner. Silme tek bir onay sorar, sonra gün ekranına döner. Tarih, saat ya da süre başka bir randevuyla kesişirse Task 8'deki çakışma uyarısı burada da görünür ve kaydı engellemez. Geçmiş günlerdeki randevular da aynı şekilde açılır ve düzenlenir.

- [ ] **Step 1:** Ekranı yaz ve bağla.
- [ ] **Step 2:** Run: `npx jest` → PASS. Run: `npx tsc --noEmit` → hata yok.
- [ ] **Step 3:** Elle doğrula: (a) randevuyu aç, tarihi yarına al → bugünden kaybolur, yarında görünür, hafta şeridindeki sayılar değişir; (b) İptal → gün sayfasında üstü çizili, şerit sayısı bir azalır, aynı saate yeni giriş çakışma uyarısı vermez; (c) gün sayfasındaki tik tek dokunuşla tamamlandı yapar, tekrar dokununca geri alır; (d) telefon `0532 123 45 67` girince Ara telefon uygulamasını, WhatsApp doğru sohbeti açar; adres girince harita açılır; (e) ücrete `1500,50` yaz → `1.500,50 TL` görünür; (f) sil → onaydan sonra kaybolur; (g) hızlı girişte `⋯` yazıyı ve saati bu ekrana taşır; (h) dünün bir randevusunu aç ve yazısını değiştir → kaydedilir; (i) saati dolu bir saate çek → uyarı çıkar, değişiklik yine de yazılır.
- [ ] **Step 4:** Commit: `feat: randevu ayrıntısı, durum ve hızlı eylemler`.

### Task 10: Arama

**Files:** Create `app/search.tsx`; Modify `src/strings/tr.ts`

**Interfaces — Consumes:** `useRepos().appointments.search` (Task 5), `formatMinutes`, `fromDateKey` (Task 2).

Ekran: otomatik odaklı arama alanı; sonuçlar en yeni tarihten eskiye, her satırda tarih, saat, yazı ve varsa telefon. Sonuca dokununca `/appointment/<id>` açılır. Sorgu boşken liste boştur; sonuç yoksa `tr.noResults` görünür. Sorgu her tuşta değil, yazma 200 ms durunca çalışır.

- [ ] **Step 1:** Ekranı yaz; gün ekranındaki arama düğmesine bağla.
- [ ] **Step 2:** Run: `npx jest` → PASS. Run: `npx tsc --noEmit` → hata yok.
- [ ] **Step 3:** Elle doğrula: "ilhan" yazınca "İlhan abi" çıkar; telefonun bir kısmıyla ve adresle de bulunur; `%` yazınca tüm kayıtlar gelmez; sonuca dokununca ayrıntı açılır.
- [ ] **Step 4:** Commit: `feat: arama`.

### Task 11: Ayarlar ve yedekleme

**Files:** Create `app/settings.tsx`, `src/data/backupFiles.ts`; Modify `src/strings/tr.ts`

**Interfaces:**
- Consumes: `useSettings`, `useMutations`, `useRepos` (Task 7); `serializeBackup`, `parseBackup`, `planRestore`, `BackupError` (Task 6); `ValidationError` (Task 1).
- Produces (`backupFiles.ts`):

```ts
export function shareBackup(json: string, now: Date): Promise<void>;   // 'randevu-defteri-YYYY-MM-DD.json' yazar, paylaşım menüsünü açar
export function pickBackupText(): Promise<string | null>;              // dosya seçtirir; vazgeçilirse null
```

Ekran: çalışma başlangıcı ve bitişi (30 dakikalık adımlarla), dilim uzunluğu (15 / 30 / 60), `tr.backupExport` "Yedek al", `tr.backupImport` "Yedekten yükle". Yedek al: `exportAll` + ayarlar → `serializeBackup` → `shareBackup`. Yedekten yükle: `pickBackupText` → `parseBackup` → `planRestore` → onay penceresi ("N randevu eklenecek, M randevu güncellenecek. Ayarlar yedekteki gibi olacak.") → `restore`. Eklenecek ve güncellenecek yoksa "Yedekteki her şey zaten telefonda" denir ve hiçbir şey yazılmaz. `BackupError` olursa `tr.backupInvalid` "Bu dosya bir Randevu Defteri yedeği değil ya da bozuk" gösterilir ve veri değişmez. Geçersiz çalışma saati kaydedilmez; alan önceki değerinde kalır ve `tr.workHoursInvalid` görünür.

- [ ] **Step 1:** `backupFiles.ts` ve ekranı yaz; gün ekranındaki ayarlar düğmesine bağla.
- [ ] **Step 2:** Run: `npx jest` → PASS. Run: `npx tsc --noEmit` → hata yok.
- [ ] **Step 3:** Elle doğrula: (a) dilimi 15 yap → gün sayfası 40 satır olur, yeni girişte 15 dk seçili gelir; (b) çalışma saatini 08:00–21:00 yap → sayfa buna uyar; (c) yedek al, dosyayı kendine gönder; iki randevu sil, bir randevu ekle; yedekten yükle → onayda doğru sayılar görünür, yüklemeden sonra silinenler silinmiş kalır (daha yeni oldukları için), eklenen randevu durur; (d) rastgele bir metin dosyası seç → hata mesajı çıkar, veri aynı kalır; (e) uygulamayı silip yeniden kur, yedekten yükle → tüm randevular ve ayarlar geri gelir.
- [ ] **Step 4:** Commit: `feat: ayarlar ve yedekleme`.

### Task 12: Tasarıma karşı uçtan uca kontrol

**Files:** Modify: yalnızca bulunan hatalar için.

- [ ] **Step 1:** Run: `npx jest` → tümü PASS. Run: `npx tsc --noEmit` → hata yok. Run: `npx expo-doctor` → sorun yok.
- [ ] **Step 2:** Uçak modunda (internetsiz) uygulamayı kapatıp aç ve Task 8–11'deki elle doğrulamaları tekrarla → hepsi çalışır.
- [ ] **Step 3:** Uygulamayı silip yeniden kur → ilk açılışta hiçbir kurulum ya da tanıtım ekranı olmadan bugünün sayfası gelir.
- [ ] **Step 4:** Tasarımın 3. bölümündeki ölçü: "16:30 İlhan abi" girişini kronometreyle ölç ve aynı satırı kâğıda yazmayla karşılaştır; sonucu not et.
- [ ] **Step 5:** Tasarımın 4.3 bölümündeki altı maddeyi tek tek dene; her biri için "geçti" ya da bulunan sorun yazılır. Sorun varsa düzelt, ilgili testi ekle, bu görevi baştan çalıştır.
- [ ] **Step 6:** Commit: `chore: ilk sürüm kontrolü`.
