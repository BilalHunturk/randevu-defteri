# Ziyaret Planlama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Randevu Defteri'ne firma listesi, dosyadan firma alma, saatsiz kayıt, aylık taslak hazırlama, bekleyenler paneli ve firma kartları için erteleme çubuğu eklemek.

**Architecture:** Yol C: kayıt ortak, kurallar ayrı. Randevu kaydı üç alan kazanır: `firmId`, `isDraft`, ve boş bırakılabilen `startMinutes`/`durationMinutes`. Firmalar ayrı bir tabloda durur. Hazırlık, bekleyenler, takvim ve dosya okuma kuralları `src/visits/` altında saf TypeScript olarak yazılır; bu klasör React'e, SQLite'a ve Expo'ya bağımlı olmaz (yalnızca `src/domain/` içindeki saf modülleri kullanabilir). Ekranlar mevcut desenleri izler: `AppData` bağlamı, `useMutations`, ekran kökündeki dokunma olaylarıyla sürükleme.

**Tech Stack:** Expo 58, expo-router, React Native 0.88, expo-sqlite (testte sql.js), Jest (jest-expo), @testing-library/react-native, SheetJS (xlsx, Apache-2.0).

**Spec:** `docs/superpowers/specs/2026-12-21-ziyaret-planlama-design.md`. Bölüm numaraları (4.3 gibi) bu belgeye aittir.

## Global Constraints

- Çalışma dalı: `feat/ziyaret-planlama` (`master`'dan açılır). Push yok; push etmeden önce kullanıcıya sorulur.
- Kod yazmadan önce Expo 58 belgelerine bakılır: https://docs.expo.dev/versions/v58.0.0/
- Firma listesi olmayan kullanıcı hiçbir değişiklik görmez: "Saatsiz" satırı, bekleyenler sekmesi ve hazırla/onayla düğmeleri en az bir firma yokken gizlidir (spec 2, 4.5, 4.7).
- İnternet hiçbir işlem için gerekmez. Firma ve müşteri bilgisi cihazdan hiçbir yere gönderilmez.
- Güncellemede eski veri olduğu gibi korunur (spec 5).
- Kullanıcıya görünen her metin `src/strings/tr.ts` içinde durur.
- Haftanın günleri her yerde `0 = Pazartesi … 6 = Pazar` (mevcut `tr.weekdaysShort` sırası).
- Çalışılmayan günlerin varsayılanı `[6]` (Pazar).
- Silme her zaman işaretle yapılır (`deletedAt`), her kayıtta `updatedAt` yazılır.
- `src/visits/` içindeki dosyalar `react`, `react-native`, `expo-*`, `@/data/*`, `@/state/*`, `@/ui/*` içe aktarmaz.
- Testler gerçek firma adı, VKN ya da tutar içermez; "Firma A" gibi uydurma adlar kullanılır.
- Uygulamayı denerken kullanıcının 8081 portundaki Metro süreci kapatılmaz; randevu defteri `npx expo start --port 8082` ile çalıştırılır.

## Review Focus

1. **Eski sürümden güncelleme:** Kasım sürümünü kullanan bir telefonda tabloların yeniden kurulması sırasında randevuların hiçbiri kaybolmamalı, saatleri değişmemeli. Test: Task 5.
2. **Türkçe Excel'den gelen CSV:** Noktalı virgül, başta BOM, tırnak içinde virgül ya da satır sonu, CRLF. UTF-8 olmayan dosya (Windows-1254) bozuk harflerle sessizce alınmamalı, "dosya UTF-8 değil" diye reddedilmeli. Test: Task 3.
3. **Hazırla düğmesine art arda iki kez basmak:** İkinci basış kopya taslak üretmemeli. Bu, iki çağrı aynı anda başladığında da geçerli. Test: Task 8.
4. **Ay ve yıl sınırları:** 31 Aralık'tan Şubat'a geçiş, artık yıl, Aralık'tan Ocak'a geçiş, ayın son gününe denk gelen Pazar, Cumartesi'den "Yarına". Test: Task 1.
5. **Büyük-küçük harf ve Türkçe karakter farkıyla aynı firma:** "İLAÇ A.Ş." ile "ilaç a.ş." aynı firmadır; dosyadan alma ikinci bir firma açmamalı, elle ekleme de reddetmeli. Test: Task 3 ve Task 6.

---

### Task 1: Takvim kuralları

**Files:**
- Create: `src/visits/calendar.ts`
- Test: `src/visits/calendar.test.ts`

**Interfaces:**
- Consumes: `addDays`, `fromDateKey`, `toDateKey` (`@/domain/time`).
- Produces:
  - `monthOf(date: string): string`: `'2026-12-21' → '2026-12'`
  - `addMonths(month: string, n: number): string`
  - `firstDayOf(month: string): string`, `daysInMonth(month: string): number`
  - `weekdayIndex(date: string): number` (0 = Pazartesi)
  - `isWorkDay(date: string, offDays: readonly number[]): boolean`
  - `sameDayInMonth(date: string, month: string): string`
  - `nearestWorkDay(date: string, offDays: readonly number[]): string`
  - `nextWorkDay(date: string, offDays: readonly number[]): string`

- [ ] **Step 1: Başarısız testleri yaz**

```ts
test('ayın aynı günü; kısa ayda son güne düşer', () => {
  expect(sameDayInMonth('2026-12-12', '2027-01')).toBe('2027-01-12');
  expect(sameDayInMonth('2026-12-31', '2027-02')).toBe('2027-02-28');
  expect(sameDayInMonth('2027-12-31', '2028-02')).toBe('2028-02-29');
});
test('ay aritmetiği yıl sınırını geçer', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect(monthOf('2026-12-21')).toBe('2026-12');
});
test('en yakın iş günü: eşitlikte sonraki, sonraki ay dışındaysa önceki', () => {
  expect(nearestWorkDay('2027-01-17', [6])).toBe('2027-01-18'); // Pazar → Pazartesi
  expect(nearestWorkDay('2027-01-31', [6])).toBe('2027-01-30'); // ayın son Pazarı
  expect(nearestWorkDay('2027-01-16', [5, 6])).toBe('2027-01-15'); // Cmt: Cuma daha yakın
  expect(nearestWorkDay('2027-01-12', [6])).toBe('2027-01-12');
});
test('sonraki iş günü çalışılmayanı atlar, ay ve yıl geçer', () => {
  expect(nextWorkDay('2027-01-16', [6])).toBe('2027-01-18');
  expect(nextWorkDay('2027-01-30', [6])).toBe('2027-02-01');
  expect(nextWorkDay('2026-12-31', [6])).toBe('2027-01-01');
});
test('bütün günler kapalıysa gün değişmez / ertesi gün', () => {
  expect(nearestWorkDay('2027-01-17', [0, 1, 2, 3, 4, 5, 6])).toBe('2027-01-17');
  expect(nextWorkDay('2027-01-17', [0, 1, 2, 3, 4, 5, 6])).toBe('2027-01-18');
});
```

- [ ] **Step 2: Testin başarısız olduğunu gör**

Run: `npx jest src/visits/calendar.test.ts`
Expected: FAIL, "Cannot find module './calendar'".

- [ ] **Step 3: Fonksiyonları `src/visits/calendar.ts` içinde yaz**

`nearestWorkDay`, uzaklık `d = 1, 2, …` için önce `date + d` (ay içindeyse), sonra `date - d` (ay içindeyse) adayına bakar ve ilk iş gününü döndürür. Böylece eşitlikte sonraki gün seçilir, ay dışına çıkılmaz. Ay içinde iş günü yoksa `date` döner.

- [ ] **Step 4: Testlerin geçtiğini gör**

Run: `npx jest src/visits/calendar.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git checkout -b feat/ziyaret-planlama
git add src/visits/calendar.ts src/visits/calendar.test.ts
git commit -m "feat(visits): takvim kuralları"
```

### Task 2: Firma tipi, son gidiş, hazırlık, bekleyenler, ay düğmesi

**Files:**
- Create: `src/visits/types.ts`, `src/visits/lastVisit.ts`, `src/visits/prepare.ts`, `src/visits/waiting.ts`, `src/visits/monthAction.ts`
- Modify: `src/domain/types.ts`. Yalnızca tip: `Appointment` alanlarını Task 5'teki gibi genişlet, çünkü bu kurallar yeni alanları okur. Repo ve şema değişikliği Task 5'tedir.
- Modify: `test/factories.ts` (`ap()` yeni alanlar: `firmId: null`, `isDraft: false`; yeni `firm()` üreticisi)
- Test: `src/visits/prepare.test.ts`, `src/visits/waiting.test.ts`, `src/visits/monthAction.test.ts`

**Interfaces:**
- Consumes: Task 1'in hepsi; `foldText` (`@/domain/textFold`).
- Produces:

```ts
// src/visits/types.ts
export interface Firm {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  monthly: boolean;
  /** 'YYYY-MM-DD'; dosyadan gelen son gidiş ipucu */
  lastVisitHint: string | null;
  /** 'YYYY-MM-DD'; elle ya da "Bekleyene" ile beklemeye alındığı gün */
  waitingSince: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
export interface PlannedVisit { firmId: string; date: string; text: string; phone: string | null; address: string | null; }
export interface WaitingItem { firm: Firm; lastVisit: string | null; reason: 'manual' | 'monthly'; }
export type MonthAction = { kind: 'prepare'; month: string } | { kind: 'confirm'; month: string } | null;
```

  - `lastVisitByFirm(firms: Firm[], visits: Appointment[]): Map<string, string | null>`
  - `planMonth(input: { month: string; firms: Firm[]; visits: Appointment[]; offDays: readonly number[] }): PlannedVisit[]` (tarih, sonra ad sırasıyla)
  - `waitingList(input: { today: string; firms: Firm[]; visits: Appointment[] }): WaitingItem[]`
  - `monthAction(input: { today: string; selected: string; hasMonthlyFirm: boolean; draftsInSelectedMonth: number }): MonthAction`
  - `test/factories.ts`: `firm(over?: Partial<Firm>): Firm` (varsayılan `{ id: 'f1', name: 'Firma A', monthly: true, … null }`)

Kurallar spec 4.3 ve 4.5'teki gibidir. Kısaca:
- **Son gidiş:** silinmemiş, `status === 'done'` ve `firmId` eşleşen kayıtların en yeni tarihi ile `lastVisitHint`'in büyüğü.
- **Hazırlık:** H ayına yalnızca şu firmalar girer: silinmemiş, `monthly`, son gidişi `addMonths(H, -1)` ayında, ve H'de silinmemiş kaydı olmayan. Tarih `nearestWorkDay(sameDayInMonth(son gidiş, H), offDays)`.
- **Bekleyenler:**
  - `manual`: `waitingSince !== null`.
  - `monthly`: `monthly`, son gidiş var ve `firstDayOf(monthOf(today))`'den önce, ve tarihi `>= today` olan silinmemiş `planned` kaydı yok.
  - Bir firma bir kez listelenir; ikisi birden tutarsa `manual` kalır. Silinmiş firma girmez.
  - Sıra: son gidişi `null` olanlar önce, sonra eskiden yeniye; eşitlikte `foldText(name)`.
- **Ay düğmesi:** `draftsInSelectedMonth > 0` ise `confirm` (seçili günün ayı). Değilse, `hasMonthlyFirm` doğru ve `today` ayın son 7 gününde ise `prepare` (`addMonths(monthOf(today), 1)`). Aksi halde `null`.

- [ ] **Step 1: Başarısız testleri yaz**

`prepare.test.ts` (`ap`, `firm` üreticileriyle):
- `'Aralık 12'de yapılan aylık firma Ocak 12'ye taslak alır'`: `planMonth({month:'2027-01', firms:[firm()], visits:[ap({firmId:'f1', date:'2026-12-12', status:'done'})], offDays:[6]})` sonucu `[{ firmId:'f1', date:'2027-01-12', text:'Firma A', phone:null, address:null }]` olmalı.
- `'Pazar'a düşen taslak Pazartesi'ye kayar'`: son gidiş `'2026-12-17'` → `'2027-01-18'`.
- `'aylık kapalı, silinmiş ya da Kasım'da gidilmiş firma taslak almaz'`: üç durum da `[]`.
- `'H ayında silinmemiş kaydı olan firma ikinci taslak almaz; silinmiş kayıt engellemez'`.
- `'planlanmış kayıt son gidiş sayılmaz; ipucu daha yeniyse ipucu kullanılır'`: done `'2026-11-20'`, hint `'2026-12-05'` → `'2027-01-05'`.

`waiting.test.ts` (`today = '2026-12-21'`):
- `'Kasım'da gidilmiş, ileride kaydı olmayan aylık firma düşer'`: `reason:'monthly'`, `lastVisit:'2026-11-14'`.
- `'ileride planlanmış kaydı olan düşmez; geçmişte kalan planlanmış kayıt engellemez'`.
- `'hiç gidilmemiş ve ipucu olmayan aylık firma düşmez'`.
- `'elle beklemeye alınan aylık olmasa da düşer, iki sebep varsa bir kez ve manual'`.
- `'sıra: hiç gidilmemiş önce, sonra en eski son gidiş'`.

`monthAction.test.ts`:
- `monthAction({today:'2026-12-25', selected:'2026-12-25', hasMonthlyFirm:true, draftsInSelectedMonth:0})` sonucu `{kind:'prepare', month:'2027-01'}` olmalı.
- `today:'2026-12-24'` için `null`; `hasMonthlyFirm:false` için `null`.
- `selected:'2027-01-05', draftsInSelectedMonth:3` için `{kind:'confirm', month:'2027-01'}`.

- [ ] **Step 2: Testlerin başarısız olduğunu gör**

Run: `npx jest src/visits`
Expected: Yeni üç dosya FAIL (modül yok). `calendar` PASS.

- [ ] **Step 3: Tipleri ve dört modülü yaz.** `Appointment`'a `startMinutes: number | null; durationMinutes: number | null; firmId: string | null; isDraft: boolean;` ekle. `ap()` varsayılanına `firmId: null, isDraft: false` ekle. Bu anda `tsc` başka dosyalarda hata verebilir; onlar Task 5'te kapanır.

- [ ] **Step 4: Testlerin geçtiğini gör**

Run: `npx jest src/visits`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/visits src/domain/types.ts test/factories.ts
git commit -m "feat(visits): son gidiş, aylık hazırlık ve bekleyenler kuralları"
```

### Task 3: Dosyadan firma alma kuralları (CSV, JSON, birleştirme)

**Files:**
- Create: `src/visits/importRows.ts`, `src/visits/fileFormats.ts`
- Test: `src/visits/importRows.test.ts`, `src/visits/fileFormats.test.ts`

**Interfaces:**
- Consumes: `Firm` (Task 2), `foldText`.
- Produces:

```ts
export interface ImportedFirm { name: string; phone: string | null; address: string | null; note: string | null; monthly: boolean; lastVisitHint: string | null; }
export interface BadRow { line: number; reason: 'noName' | 'badDate' | 'badMonthly'; }
export function rowsToFirms(rows: Record<string, unknown>[]): { firms: ImportedFirm[]; bad: BadRow[] };
export interface ImportPlan { toInsert: Firm[]; toUpdate: { before: Firm; after: Firm }[]; unchanged: number; }
export function planImport(existing: Firm[], incoming: ImportedFirm[], deps: { newId: () => string; now: () => Date }): ImportPlan;

export class ImportFileError extends Error { constructor(public reason: 'encoding' | 'format' | 'empty'); }
export function parseCsv(text: string): Record<string, string>[];
export function parseJsonRows(text: string): Record<string, unknown>[];
/** Uzantıya göre: .csv/.txt → CSV, .json → JSON, .xlsx → Task 4. Bilinmeyen uzantıda '[' ile başlıyorsa JSON, değilse CSV. */
export function readImportRows(fileName: string, bytes: Uint8Array): Record<string, unknown>[];
```

Kurallar:
- **Başlıklar:** Spec 4.2'deki tablodan, `foldText` ile ve `_` boşluk sayılarak eşlenir. Tanınmayan sütun yok sayılır. `line`, veri satırının 1'den başlayan sırasıdır.
- **Tarih:** `YYYY-AA-GG` ya da `G.A.YYYY` / `GG.AA.YYYY`; çıktı her zaman `YYYY-AA-GG`.
- **Her ay:** `evet/hayır/e/h/1/0/true/false`; boşsa `true`.
- **Aynı dosyada aynı ad:** İlk satır kalır, sonrakiler yalnızca onun boş alanlarını doldurur.
- **`planImport`:** Silinmemiş mevcut firmalarla `foldText(name)` üzerinden eşleşir. Dolu alanın üstüne yazmaz, yalnızca boş `phone/address/note` alanını doldurur. `lastVisitHint` iki tarihin yenisi olur. `monthly` mevcut firmada değişmez. Değişiklik yoksa `unchanged` sayılır.
- **CSV:** Baştaki BOM atılır. Ayırıcı, başlık satırında `;` sayısı `,` sayısından fazlaysa `;` olur. Tırnaklı alan, `""` kaçışı ve tırnak içinde satır sonu desteklenir. CRLF desteklenir. Tamamen boş satır atlanır. Metinde `\uFFFD` varsa `ImportFileError('encoding')` atılır. Başlıktan başka satır yoksa `ImportFileError('empty')` atılır.
- **`readImportRows` (CSV ve JSON):** Baytları `new TextDecoder('utf-8')` ile çözer. `fatal` verilmez, bozuk bayt `\uFFFD` olur ve yukarıdaki kural yakalar.

- [ ] **Step 1: Başarısız testleri yaz**

`fileFormats.test.ts`:
- `'Türkçe Excel CSV: BOM, noktalı virgül, tırnak içinde ; ve satır sonu, CRLF'`: girdi `'\uFEFFAd;Telefon;Adres\r\n"Firma A; Şube";0555;"Atakum\r\nSamsun"\r\n'` → `[{ Ad: 'Firma A; Şube', Telefon: '0555', Adres: 'Atakum\r\nSamsun' }]`.
- `'virgüllü CSV ve "" kaçışı'`.
- `'UTF-8 olmayan bayt reddedilir'`: `readImportRows('a.csv', new Uint8Array([0x41,0x64,0x0a,0xDD,0x0a]))` → `ImportFileError` ve `reason === 'encoding'`.
- `'JSON dizi değilse format hatası'`.

`importRows.test.ts`:
- `'başlıklar Türkçe ve büyük harf farkıyla tanınır'`: `{ 'FİRMA': 'Firma A', 'Son Ziyaret': '05.12.2026', 'Aylık': 'hayır' }` → `{ name:'Firma A', lastVisitHint:'2026-12-05', monthly:false, … }`.
- `'adsız ve tarihi bozuk satır, satır numarasıyla bad listesine'`: `bad` = `[{line:2, reason:'noName'}, {line:3, reason:'badDate'}]`.
- `'büyük-küçük ve Türkçe harf farkıyla aynı firma güncellenir, yeni açılmaz'`: mevcut `'İLAÇ A.Ş.'`, gelen `'ilaç a.ş.'` → `toInsert.length === 0`, `toUpdate.length === 1`.
- `'dolu alanın üstüne yazılmaz, boş alan dolar, ipucu yenisi olur, aylık değişmez'`.
- `'hiçbir şey değişmiyorsa unchanged sayılır'`.

- [ ] **Step 2: Testlerin başarısız olduğunu gör**

Run: `npx jest src/visits/importRows.test.ts src/visits/fileFormats.test.ts`
Expected: FAIL (modül yok)

- [ ] **Step 3: İki modülü yaz.** `readImportRows` içinde `.xlsx` dalını şimdilik `throw new ImportFileError('format')` bırak; Task 4 bağlayacak.

- [ ] **Step 4: Testlerin geçtiğini gör**

Run: `npx jest src/visits`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/visits/importRows.ts src/visits/importRows.test.ts src/visits/fileFormats.ts src/visits/fileFormats.test.ts
git commit -m "feat(visits): CSV ve JSON'dan firma okuma, mevcut firmalarla birleştirme"
```

### Task 4: Excel (.xlsx) okuma

**Files:**
- Modify: `package.json`, `package-lock.json` (SheetJS)
- Create: `src/visits/xlsxRows.ts`
- Modify: `src/visits/fileFormats.ts` (`.xlsx` dalı)
- Test: `src/visits/xlsxRows.test.ts`

**Interfaces:**
- Produces: `readXlsxRows(bytes: Uint8Array): Record<string, unknown>[]`: ilk sayfa, başlık ilk satırda. Tarih hücreleri `YYYY-AA-GG` metni olarak döner.

- [ ] **Step 1: SheetJS'i kur.** Güncel sürüm https://cdn.sheetjs.com/ adresinden kontrol edilir; npm'deki `xlsx` eskidir, kullanılmaz.

Run: `npm install --save https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (sürüm daha yeniyse o)
Expected: `package.json` içinde `"xlsx": "https://cdn.sheetjs.com/…"`.

- [ ] **Step 2: Başarısız testi yaz**

`'ilk sayfayı başlıklarla okur, tarih hücresi YYYY-AA-GG olur'`. Test, girdiyi kendisi üretir:

```ts
const ws = XLSX.utils.aoa_to_sheet([['Ad', 'Son ziyaret'], ['Firma A', new Date(2026, 11, 5)]]);
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'S1');
const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
expect(readXlsxRows(bytes)).toEqual([{ Ad: 'Firma A', 'Son ziyaret': '2026-12-05' }]);
```

Ayrıca: `'readImportRows .xlsx uzantısını Excel olarak okur'`.

- [ ] **Step 3: Testin başarısız olduğunu gör**

Run: `npx jest src/visits/xlsxRows.test.ts`
Expected: FAIL

- [ ] **Step 4: `readXlsxRows` fonksiyonunu yaz ve `fileFormats`'a bağla.** `XLSX.read(bytes, { type: 'array', cellDates: true })` ve `sheet_to_json(ws, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' })` kullanılır. Bozuk dosya `ImportFileError('format')` verir.

- [ ] **Step 5: Testlerin geçtiğini gör**

Run: `npx jest src/visits`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/visits/xlsxRows.ts src/visits/xlsxRows.test.ts src/visits/fileFormats.ts
git commit -m "feat(visits): Excel dosyasından firma okuma"
```

### Task 5: Veritabanı 2. sürüm, randevu deposu, çalışılmayan günler ayarı

**Files:**
- Modify: `src/data/schema.ts`, `src/data/appointmentsRepo.ts`, `src/data/settingsRepo.ts`, `src/domain/types.ts`, `src/domain/settingsRules.ts`, `src/domain/entryDraft.ts`, `test/dbSetup.ts`
- Test: `src/data/schema.test.ts` (yeni), `src/data/appointmentsRepo.test.ts`, `src/data/settingsRepo.test.ts`, `src/domain/entryDraft.test.ts`

**Interfaces:**
- Consumes: Task 2'deki `Appointment` alanları.
- Produces:
  - `migrate(db: SqlDriver, target?: number): Promise<void>`: `target` yalnızca testler içindir, varsayılanı en son sürümdür (2).
  - **Şema V2:**
    - `appointments` tablosu yeniden kurulur: `start_minutes INTEGER NULL`, `duration_minutes INTEGER NULL`, `firm_id TEXT NULL`, `is_draft INTEGER NOT NULL DEFAULT 0`, `idx_appointments_firm(firm_id)`.
    - `firms` tablosu eklenir: `id, name, search_text, phone, address, note, monthly INTEGER NOT NULL DEFAULT 1, last_visit_hint, waiting_since, created_at, updated_at, deleted_at`.
    - Sonunda `PRAGMA user_version = 2`. Geçiş tek işlemde yapılır.
  - `Settings.offDays: number[]`, `DEFAULT_SETTINGS.offDays = [6]`. Ayar deposunda `'offDays'` anahtarı virgülle ayrılmış metindir (`'6'`; boş liste için `''`). `validateSettings`: tamsayı, 0–6 arası, tekrarsız, en çok 6 eleman; değilse `ValidationError('offDays')`.
  - `EntryDraft`: `startMinutes: number | null; durationMinutes: number | null; firmId: string | null`. `newDraft` yeni alanda `firmId: null` verir.
  - `setUntimed(d: EntryDraft, untimed: boolean, settings: Settings): EntryDraft`. Saatsize geçerken iki alan da `null` olur. Saate dönerken `startMinutes = settings.workStartMinutes`, `durationMinutes = settings.slotMinutes` olur.
  - `stepStart` ve `stepDuration` saatsiz taslağı değiştirmeden döndürür.
  - `AppointmentPatch` artık `firmId` ve `isDraft` alanlarını da içerir.
  - `AppointmentsRepo` eklemeleri:

```ts
listWithFirm(): Promise<Appointment[]>;                        // silinmemiş, firm_id dolu
listByFirm(firmId: string, limit: number): Promise<Appointment[]>; // tarih azalan
createMany(drafts: EntryDraft[], opts: { isDraft: boolean }): Promise<Appointment[]>; // tek işlem
removeMany(ids: string[]): Promise<void>;
setDraft(ids: string[], isDraft: boolean): Promise<void>;
draftIdsInMonth(month: string): Promise<string[]>;
draftCountsByDate(dates: string[]): Promise<Record<string, number>>; // silinmemiş, iptal olmayan taslaklar
```

  - `normalize`: `startMinutes` ya da `durationMinutes` biri `null` ise ikisi de `null`.
  - `update`: Patch `date`, `startMinutes`, `durationMinutes`, `text` ya da `status` içeriyor ve `isDraft` içermiyorsa sonuç `isDraft: false` olur (spec 4.4).
  - `listByDate` sırası: saatsizler önce (`start_minutes IS NULL` önce), sonra saat, sonra `created_at`.

`countsByDate` değişmez; saatsiz kayıtları zaten sayar (taslaklar dahil).

- [ ] **Step 1: Başarısız testleri yaz**

`schema.test.ts`, `'1. sürüm veritabanındaki randevular 2. sürüme kayıpsız geçer'`:
- `migrate(db, 1)` çalıştır.
- SQL ile bir V1 satırı ekle: `('x','2026-11-10',990,30,'İlhan abi','ilhan abi',NULL,NULL,NULL,'done',…)`.
- `migrate(db)` çalıştır.
- `createAppointmentsRepo(db, deps).get('x')` sonucu: `startMinutes: 990`, `durationMinutes: 30`, `status: 'done'`, `firmId: null`, `isDraft: false`.
- `PRAGMA user_version` 2 olmalı.
- İkinci `migrate(db)` hiçbir şey değiştirmemeli.

`appointmentsRepo.test.ts` eklemeleri:
- `'saatsiz kayıt: başlangıç ve süre birlikte null kalır, gün listesinde önce gelir'`.
- `'createMany taslakları tek işlemde yazar, draftIdsInMonth bulur, setDraft kaldırır'`.
- `'taslakta tarih ya da durum değişince taslak işareti kalkar; yalnızca telefon değişince kalmaz'`.
- `'countsByDate saatsizleri sayar; draftCountsByDate yalnızca taslakları, iptal ve silinen hariç'`.
- `'listWithFirm yalnızca firmalı ve silinmemiş kayıtları verir'`.

`settingsRepo.test.ts`: `'çalışılmayan günler saklanır, kayıt yoksa [6] gelir, 7 gün kapalı reddedilir'`.

`entryDraft.test.ts`: `'setUntimed saatsize geçer ve ayardaki saatle geri döner'`.

- [ ] **Step 2: Testlerin başarısız olduğunu gör**

Run: `npx jest src/data src/domain`
Expected: Yeni testler FAIL.

- [ ] **Step 3: Şemayı, depoları, kuralları ve `test/dbSetup.ts`'i değiştir.** Tablo yeniden kurma sırası: `CREATE TABLE appointments_v2 …`, `INSERT INTO appointments_v2 SELECT …, NULL, 0 FROM appointments`, `DROP TABLE appointments`, `ALTER TABLE appointments_v2 RENAME TO appointments`, indeksler.

- [ ] **Step 4: Bütün testleri ve tip kontrolünü çalıştır**

Run: `npx jest && npx tsc --noEmit`
Expected: Jest PASS. `tsc`, null'a açılan saat alanları yüzünden yalnızca `src/ui`, `src/app` ve `src/domain/dayRows.ts` / `overlap.ts` içinde hata verebilir. Bunlar Task 9'da kapanır; listeyi not et. Depo ve şema dosyalarında hata kalmamalı.

- [ ] **Step 5: Commit**

```bash
git add src/data src/domain test/dbSetup.ts
git commit -m "feat(data): veritabanı 2. sürüm: saatsiz kayıt, firma bağlantısı, taslak, çalışılmayan günler"
```

### Task 6: Firma deposu

**Files:**
- Create: `src/data/firmsRepo.ts`
- Test: `src/data/firmsRepo.test.ts`

**Interfaces:**
- Consumes: `Firm` (Task 2), `firms` tablosu (Task 5), `foldText`, `ValidationError`.
- Produces:

```ts
export interface FirmDraft { name: string; phone: string | null; address: string | null; note: string | null; monthly: boolean; lastVisitHint?: string | null; }
export type FirmPatch = Partial<Pick<Firm, 'name' | 'phone' | 'address' | 'note' | 'monthly' | 'lastVisitHint' | 'waitingSince'>>;
export interface FirmsRepo {
  create(d: FirmDraft): Promise<Firm>;
  update(id: string, patch: FirmPatch): Promise<Firm>;
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  get(id: string): Promise<Firm | null>;
  list(): Promise<Firm[]>;                       // silinmemiş, foldText(name) sırasıyla
  suggest(query: string, limit?: number): Promise<Firm[]>; // en az 2 harf, varsayılan 5
  exportAll(): Promise<Firm[]>;                  // silinmişler dahil
  upsertMany(items: Firm[]): Promise<void>;      // tek işlem
}
export function createFirmsRepo(db: SqlDriver, deps: { newId: () => string; now: () => Date }): FirmsRepo;
```

Ad kırpılır. Boş ad `ValidationError('name')` atar. Başka bir silinmemiş firmayla `foldText` eşitse `ValidationError('duplicateName')` atar. Boş metin alanları `null` olur. `search_text` ad, telefon ve adresin `foldText`'idir.

- [ ] **Step 1: Başarısız testleri yaz**
  - `'firma eklenir, düzenlenir, silinir ve geri gelir'`
  - `'aynı ad büyük-küçük ve Türkçe harf farkıyla reddedilir; silinmiş firmanın adı yeniden kullanılabilir'` (`'İLAÇ A.Ş.'` ile `'ilaç a.ş.'`)
  - `'suggest ad başından ya da içinden bulur, silineni vermez'`
  - `'upsertMany ekler ve üstüne yazar'`

- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/data/firmsRepo.test.ts`. Expected: FAIL.
- [ ] **Step 3: `createFirmsRepo` fonksiyonunu yaz.** Desen `appointmentsRepo` ile aynıdır.
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest src/data`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/data/firmsRepo.ts src/data/firmsRepo.test.ts
git commit -m "feat(data): firma deposu"
```

### Task 7: Yedek 2. sürüm

**Files:**
- Modify: `src/domain/backup.ts`, `src/strings/tr.ts` (`backupConfirm`)
- Test: `src/domain/backup.test.ts`

**Interfaces:**
- Consumes: `Firm`, yeni `Appointment` ve `Settings` alanları.
- Produces:
  - `BackupFile { format: 'randevu-defteri'; version: 2; exportedAt; settings; appointments; firms: Firm[] }`
  - `serializeBackup(appointments, firms, settings, now)`
  - `parseBackup(json)` hem 1. hem 2. sürümü kabul eder:
    - 1. sürümde `firms: []` olur, kayıtlara `firmId: null` ve `isDraft: false` verilir.
    - 1. sürümde `offDays` yoksa `[6]` olur.
    - Dönüş her zaman `version: 2` biçimindedir.
  - `planRestore<T extends { id: string; updatedAt: string }>(existing: T[], incoming: T[]): RestorePlan<T>`. Davranış değişmez, yalnızca tip genelleşir.
  - `tr.backupConfirm(added: number, updated: number, firms: number)`

- [ ] **Step 1: Başarısız testleri yaz**
  - `'2. sürüm yedek firmalar ve saatsiz kayıtla gidip gelir'`
  - `'1. sürüm yedek okunur: firmalar boş, kayıtlar firmasız ve taslaksız, offDays [6]'`
  - `'başlangıç null ama süre dolu kayıt yedeği reddettirir'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/domain/backup.test.ts`. Expected: FAIL.
- [ ] **Step 3: `backup.ts`'i değiştir.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest src/domain`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/domain/backup.ts src/domain/backup.test.ts src/strings/tr.ts
git commit -m "feat(backup): yedek 2. sürüm: firmalar ve yeni kayıt alanları"
```

### Task 8: Uygulama verisi: firma hook'ları ve geri alınabilir işlemler

**Files:**
- Modify: `src/state/AppData.tsx`, `test/renderWithData.tsx` (dönen depolara `firms` eklenir)
- Test: `src/state/AppData.test.tsx`

**Interfaces:**
- Consumes: Task 2, 3, 5, 6, 7.
- Produces. Her işlem bir geri alma fonksiyonu döndürür. Geri alma da `bump()` yapar ve `updatedAt` yazar.

```ts
type Undo = () => Promise<void>;
useRepos(): { appointments: AppointmentsRepo; settings: SettingsRepo; firms: FirmsRepo };
useFirms(): Firm[];
useWaiting(today: string): WaitingItem[];          // waitingList(firms.list(), appointments.listWithFirm())
useWeekDraftCounts(dates: string[]): Record<string, number>;
useDraftCount(month: string): number;
useFirmVisits(firmId: string): Appointment[];       // listByFirm(firmId, 12)
useMutations() eklemeleri:
  createFirm(d: FirmDraft): Promise<Firm>;
  updateFirm(id: string, patch: FirmPatch): Promise<Firm>;
  removeFirm(id: string): Promise<Undo>;
  importFirms(plan: ImportPlan): Promise<Undo>;     // geri al: eklenenleri siler, güncellenenleri `before` haline getirir
  prepareMonth(month: string): Promise<{ count: number; undo: Undo }>;
  confirmMonth(month: string): Promise<{ count: number; undo: Undo }>;
  sendToWaiting(a: Appointment, today: string): Promise<Undo>;
  dropFirm(firmId: string, date: string, startMinutes: number | null): Promise<Undo>;
  restore(file: BackupFile)                         // firmaları da birleştirir
```

- `prepareMonth`: Verileri işlemin içinde taze okur, `planMonth` çalıştırır ve `createMany(…, { isDraft: true })` ile yazar. Aynı anda gelen çağrılar `useMutations` içindeki tek bir söz zinciriyle (promise chain) sıraya girer. İkinci çağrı birincinin yazdığını görür.
- `dropFirm`: Firmadan normal bir kayıt oluşturur. Kaydın yazısı ad olur, telefon ve adres firmadan gelir, süre saatliyse `settings.slotMinutes`, saatsizse `null` olur. Ardından `waitingSince` `null` yapılır. Geri alma kaydı siler ve `waitingSince`'i eski değerine döndürür.
- `sendToWaiting`: Kaydı siler ve `waitingSince = today` yapar. Geri alma ikisini de eski haline döndürür.
- `removeFirm` yalnızca firmayı siler; kayıtlar kalır (spec 4.1).

- [ ] **Step 1: Başarısız testleri yaz** (`renderWithData` ve küçük bir test bileşeniyle, ya da `@testing-library/react-native` `renderHook` ile)
  - `'prepareMonth iki kez aynı anda çağrılınca kopya taslak oluşmaz'`: Bir aylık firma ve `2026-12-12` tarihli yapılmış bir kayıt olsun. `Promise.all([prepareMonth('2027-01'), prepareMonth('2027-01')])` çalıştırılınca toplam `count` 1 olmalı ve `listWithFirm()` içinde Ocak'ta tek kayıt bulunmalı.
  - `'prepareMonth geri alınınca taslaklar silinir'`
  - `'confirmMonth taslakları onaylar, geri alma eski hale getirir'`
  - `'sendToWaiting ve geri alması: kayıt ve bekleme işareti eski haline döner'`
  - `'dropFirm saatsiz kayıt açar, bekleme işaretini kaldırır, geri alınır'`
  - `'importFirms geri alınınca eklenen firma silinir, güncellenen eski haline döner'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/state`. Expected: FAIL.
- [ ] **Step 3: `AppData.tsx`'i değiştir.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest src/state src/data src/visits src/domain`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/state test/renderWithData.tsx
git commit -m "feat(state): firmalar, hazırlık, bekleyenler ve geri alınabilir işlemler"
```

### Task 9: Saatsiz kayıt ekranda

**Files:**
- Modify: `src/domain/dayRows.ts`, `src/domain/overlap.ts`, `src/ui/DayPage.tsx`, `src/ui/EntryBar.tsx`, `src/ui/AppointmentForm.tsx`, `src/app/appointment/[id].tsx`, `src/app/index.tsx`, `src/screens/SearchScreen.tsx`, `src/strings/tr.ts`
- Test: `src/domain/dayRows.test.ts`, `src/domain/overlap.test.ts`, `src/ui/DayPage.test.tsx`, `src/ui/EntryBar.test.tsx`

**Interfaces:**
- Consumes: `setUntimed` (Task 5), `useFirms` (Task 8).
- Produces:
  - `buildDayRows` saatsiz kayıtları satırlara koymaz ve sayfanın uzunluğunu hesaplarken onları yok sayar.
  - `untimedOf(appointments: Appointment[]): Appointment[]`: silinmemiş ve saatsiz olanlar, oluşturulma sırasıyla.
  - `findOverlaps`: Aday saatsizse `[]` döner; saatsiz diğer kayıtlar sayılmaz.
  - `DayPage` yeni prop'lar: `untimed: Appointment[]`, `showUntimed: boolean`, `onAddUntimed(): void`. Satırın `testID`'si `'untimed-row'`.
  - `EntryBar` ve `AppointmentForm`: Saat seçiminin yanında bir "Saatsiz" düğmesi olur (`testID='untimed-toggle'`). Saatsiz taslakta saat ve süre seçimi gizlenir.
  - `index.tsx`: `showUntimed = firms.length > 0 || untimed.length > 0` (spec 4.7).
  - Arama sonucunda saatsiz kayıt saat yerine `tr.untimed` gösterir.
  - `tr.untimed = 'Saatsiz'`.

- [ ] **Step 1: Başarısız testleri yaz**
  - `dayRows.test.ts`: `'saatsiz kayıt satırlara girmez, sayfayı uzatmaz; untimedOf sırayla verir'`
  - `overlap.test.ts`: `'saatsiz kayıt çakışmaya girmez'`
  - `DayPage.test.tsx`: `'showUntimed doğruyken Saatsiz satırı kartlarla görünür; yanlışken hiç yoktur'`
  - `EntryBar.test.tsx`: `'Saatsiz düğmesi taslağı saatsiz yapar, saat seçimi gizlenir'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/domain src/ui`. Expected: FAIL.
- [ ] **Step 3: Değişiklikleri yap.** Task 5'te notu alınan bütün `tsc` hataları burada kapanır.
- [ ] **Step 4: Bütün testleri ve tip kontrolünü çalıştır.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS, tip hatası yok.
- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat(ui): saatsiz kayıt ve gün sayfasında Saatsiz satırı"
```

### Task 10: Firmalardan öneri ve "Firmalara ekle"

**Files:**
- Modify: `src/domain/types.ts` (`Suggestion`), `src/domain/entryDraft.ts` (`applySuggestion`), `src/data/appointmentsRepo.ts` (`suggest` çıktısı), `src/ui/EntryBar.tsx`, `src/ui/AppointmentForm.tsx`, `src/app/index.tsx`, `src/app/appointment/[id].tsx`, `src/strings/tr.ts`
- Test: `src/domain/entryDraft.test.ts`, `src/ui/EntryBar.test.tsx`

**Interfaces:**
- Produces:
  - `Suggestion { text; phone; address; durationMinutes: number | null; firmId: string | null }`.
  - Firma önerisinde `durationMinutes: null` ve `firmId: firm.id` olur. Geçmiş randevu önerisinde `firmId` kaydın `firmId`'sidir.
  - `applySuggestion`: `firmId`'yi taslağa alır. `durationMinutes` `null` ise taslağın saatini ve süresini korur.
  - **Öneri sırası:** `index.tsx` önce `firms.suggest(query)` sonuçlarını, sonra `appointments.suggest(query)` sonuçlarını gösterir. Aynı yazıyı taşıyan ikinci öneri atılır (`foldText` ile). Toplam en çok 5 öneri.
  - **"Firmalara ekle" düğmesi:** `testID='add-as-firm'`, `tr.addAsFirm = 'Firmalara ekle'`. Görünme koşulu: taslağın `firmId`'si `null`, yazı boş değil ve `firms` içinde `foldText` ile aynı adlı firma yok. Seçili kaydedilince önce `createFirm({ name: text, phone, address, note: null, monthly: true })` çalışır, sonra kayıt `firmId` ile oluşturulur.

- [ ] **Step 1: Başarısız testleri yaz**
  - `entryDraft.test.ts`: `'firma önerisi firmId ve iletişim bilgilerini alır, saati değiştirmez'`
  - `EntryBar.test.tsx`: `'listede olmayan adda Firmalara ekle görünür, listede olan adda görünmez'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/domain/entryDraft.test.ts src/ui/EntryBar.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Değişiklikleri yap.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat(ui): kayıt girerken firmalardan öneri ve Firmalara ekle"
```

### Task 11: Firma kartları için erteleme çubuğu

**Files:**
- Modify: `src/ui/reactionGeometry.ts`, `src/ui/ReactionBar.tsx`, `src/app/index.tsx`, `src/strings/tr.ts`
- Test: `src/ui/reactionGeometry.test.ts`, `src/ui/ReactionBar.test.tsx`

**Interfaces:**
- Consumes: `nextWorkDay` (Task 1), `sendToWaiting` (Task 8), `DatePick`.
- Produces:
  - `type Reaction = 'noShow' | 'done' | 'cancelled' | 'delete' | 'tomorrow' | 'waiting' | 'pickDay'`
  - `reactionsFor(isFirmCard: boolean): readonly Reaction[]`. `index.tsx`, `isFirmCard` değerini `a.firmId !== null && firms.some(f => f.id === a.firmId)` olarak verir; silinmiş firmanın kaydı düz randevu gibi davranır (spec 4.1):
    - firma kartı: `['done', 'tomorrow', 'waiting', 'pickDay', 'delete']`
    - düz randevu: bugünkü `['noShow', 'done', 'cancelled', 'delete']`
  - `hoveredIndex(g, x, y, count: number)`: Seçenek sayısını parametre olarak alır; `REACTIONS.length` sabiti kalkar.
  - `ReactionBar` prop'u `reactions: readonly Reaction[]`.
  - `index.tsx` seçimleri:
    - `tomorrow`: `update(id, { date: nextWorkDay(a.date, settings.offDays) })`. Geri al mesajı `tr.movedTo(gününAdı)` olur, örneğin `'Pazartesi'ye taşındı'`.
    - `waiting`: `sendToWaiting(a, today)`, mesaj `tr.undoWaiting = 'Bekleyenlere alındı'`.
    - `pickDay`: `DatePick` açılır, seçilen gün `update(id, { date })` ile yazılır.
  - Etiketler: `tr.tomorrow = 'Yarına'`, `tr.toWaiting = 'Bekleyene'`, `tr.pickDay = 'Gün seç'`.

- [ ] **Step 1: Başarısız testleri yaz**
  - `reactionGeometry.test.ts`: `'firma kartında beş seçenek, düz randevuda dört'` ve `'beş seçenekte parmağın altındaki seçenek doğru bulunur'`.
  - `ReactionBar.test.tsx`: `'firma kartında Gelmedi ve İptal yok, Yarına ve Bekleyene var'`.
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/ui/reactionGeometry.test.ts src/ui/ReactionBar.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Değişiklikleri yap.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat(ui): firma kartlarında Yarına, Bekleyene ve Gün seç"
```

### Task 12: Taslak görünümü, hafta şeridi, hazırla ve onayla düğmeleri

**Files:**
- Modify: `src/ui/DayPage.tsx` (taslak kart soluk), `src/ui/WeekStrip.tsx`, `src/app/index.tsx`, `src/strings/tr.ts`
- Test: `src/ui/WeekStrip.test.tsx`, `src/ui/DayPage.test.tsx`

**Interfaces:**
- Consumes: `useWeekDraftCounts`, `useDraftCount`, `prepareMonth`, `confirmMonth`, `monthAction`.
- Produces:
  - `WeekStrip` yeni prop'ları: `draftCounts: Record<string, number>` (`counts` taslakları da içerir), `action?: { label: string; onPress(): void } | null` (başlıkta, `testID='month-action'`).
  - Noktalar: taslak olmayanlar dolu, taslaklar soluk çizilir; toplam en çok 3 nokta.
  - Taslak kartın `testID`'si `draft-${id}`.
  - Metinler: `tr.prepareMonth(ay) = '${ay}'ı hazırla'` (ay adı `tr.months`'tan), `tr.confirmMonth = 'Ayı onayla'`, `tr.prepared(n, ay) = '${ay}'a ${n} taslak yazıldı'`, `tr.confirmed(n) = '${n} taslak onaylandı'`.
  - Türkçe ek, ayın son harfine göre doğru seçilmeli (Ocak'ı, Eylül'ü, Nisan'ı…). Ay adı ve ek, `tr.ts` içinde ay başına tablo olarak tutulur.
  - `index.tsx`:
    - `monthAction({ today, selected: date, hasMonthlyFirm: firms.some(f => f.monthly), draftsInSelectedMonth: useDraftCount(monthOf(date)) })` sonucunu `WeekStrip.action`'a çevirir.
    - Hazırlık sonrası `UndoBar` `tr.prepared` mesajını ve geri almayı gösterir. Sıfır taslakta mesaj `tr.preparedNone = 'Hazırlanacak firma yok'` olur ve geri alma çıkmaz.

- [ ] **Step 1: Başarısız testleri yaz**
  - `WeekStrip.test.tsx`: `'taslaklar soluk nokta, toplam en çok üç'` ve `'action verilince başlıkta düğme görünür ve basılır'`.
  - `DayPage.test.tsx`: `'taslak kart draft- testID'si ve soluk görünümle çizilir'`.
  - `tr` için küçük bir test: `'ay ekleri: Ocak'ı, Şubat'ı, Eylül'ü, Ağustos'u'` (`tr.prepareMonth(0)` …).
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/ui`. Expected: FAIL.
- [ ] **Step 3: Değişiklikleri yap.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat(ui): taslak görünümü, ayı hazırla ve ayı onayla"
```

### Task 13: Firmalar ekranları, dosyadan alma, ayarlar

**Files:**
- Create: `src/app/firms/index.tsx`, `src/app/firms/[id].tsx`, `src/app/firms/import.tsx`, `src/screens/FirmsScreen.tsx`, `src/screens/FirmScreen.tsx`, `src/screens/FirmImportScreen.tsx`, `src/data/importFiles.ts`
- Modify: `src/screens/SettingsScreen.tsx`, `src/strings/tr.ts`
- Test: `src/screens/FirmsScreen.test.tsx`, `src/screens/FirmScreen.test.tsx`, `src/screens/FirmImportScreen.test.tsx`, `src/screens/SettingsScreen.test.tsx`

**Interfaces:**
- Consumes: Task 3 ve 4 (`readImportRows`, `rowsToFirms`, `planImport`), Task 8 hook'ları ve işlemleri.
- Produces:
  - **`src/data/importFiles.ts`:** `pickImportFile(): Promise<{ name: string; bytes: Uint8Array } | null>`. `File.pickFileAsync()` kullanılır (yedekteki gibi), içerik `picked.result.bytes()` ile okunur.
  - **FirmsScreen** (`/firms`):
    - arama kutusu,
    - liste satırı: ad, "son gidiş: 12 Kas" ya da "hiç gidilmedi", aylıksa küçük "aylık" etiketi,
    - düğmeler: "Dosyadan al" (`/firms/import`) ve "Yeni firma" (`/firms/new`),
    - en altta "Ayı hazırla" bölümü: ay seçici (bu ay ve sonraki 2 ay) ve düğme. Düğme `prepareMonth` çağırır, sonuç bir uyarı penceresiyle gösterilir (`tr.prepared` / `tr.preparedNone`).
  - **FirmScreen** (`/firms/[id]`, `id === 'new'` yeni firma):
    - alanlar: ad, telefon, adres, not,
    - "Her ay" anahtarı (`testID='monthly-switch'`),
    - "Bekleyenlere ekle" ya da "Bekleyenlerden çıkar" (`updateFirm(id, { waitingSince })`),
    - "Sil" (`confirmAction` ile),
    - altta son 12 ziyaret (`useFirmVisits`).
    - Aynı ad girilirse `tr.duplicateFirm` hatası gösterilir.
  - **FirmImportScreen** (`/firms/import`):
    - Açılınca dosya seçtirir. Vazgeçilirse geri döner.
    - Önizleme metni: `tr.importSummary(total, newCount, updated, bad)` → `'221 firma bulundu: 198 yeni, 23 mevcut. 3 satır okunamadı'`.
    - Okunamayan satırlar `tr.importBadLine(line, reason)` ile listelenir.
    - "Ekle" → `importFirms(plan)`, sonra geri dönülür ve Firmalar ekranında geri alma sunulur.
    - `ImportFileError` → `tr.importInvalid` (`'encoding'` için `tr.importNotUtf8`).
  - **SettingsScreen:**
    - "Çalışılmayan günler" bölümü: 7 düğme (`testID='offday-0'…'offday-6'`), `saveSettings` ile kaydedilir.
    - "Firmalar" satırı `/firms`'e gider.

- [ ] **Step 1: Başarısız testleri yaz**
  - `FirmsScreen.test.tsx`: `'firmalar son gidişle listelenir, arama süzer'`
  - `FirmScreen.test.tsx`:
    - `'yeni firma kaydedilir, Her ay varsayılan açık'`
    - `'aynı adla ikinci firma uyarı verir'`
    - `'Bekleyenlere ekle bekleme işaretini koyar'`
  - `FirmImportScreen.test.tsx`: `pickImportFile` sahte (mock) bir CSV döndürür.
    - `'önizleme sayıları doğru; Ekle firmaları yazar'`
    - `'UTF-8 olmayan dosyada uyarı'`
  - `SettingsScreen.test.tsx`: `'Cumartesi seçilince offDays [5,6] kaydedilir'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/screens`. Expected: FAIL.
- [ ] **Step 3: Ekranları yaz.** Biçim mevcut `SettingsScreen` ve `AppointmentForm` gruplu listesini izler (`theme.bgGrouped`).
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src
git commit -m "feat(firms): firmalar ekranı, dosyadan alma ve çalışılmayan günler ayarı"
```

### Task 14: Bekleyenler paneli ve sürükle-bırak

**Files:**
- Create: `src/ui/WaitingPanel.tsx`, `src/ui/dropTarget.ts`
- Modify: `src/ui/DayPage.tsx` (satır ve Saatsiz satırı konumlarını bildirir; dışarıdan kaydırma), `src/ui/WeekStrip.tsx` (gün kutularının konumunu bildirir), `src/app/index.tsx`, `src/strings/tr.ts`
- Test: `src/ui/dropTarget.test.ts`, `src/ui/WaitingPanel.test.tsx`

**Interfaces:**
- Consumes: `useWaiting`, `dropFirm` (Task 8).
- Produces:

```ts
// src/ui/dropTarget.ts
export interface Rect { x: number; y: number; width: number; height: number; } // ekran koordinatı
export interface DropZones { days: { date: string; rect: Rect }[]; untimed: Rect | null; rows: { startMinutes: number; rect: Rect }[]; }
export type DropTarget = { date: string | null; startMinutes: number | null }; // date null: o an açık gün
export function dropTargetAt(zones: DropZones, x: number, y: number): DropTarget | null;
export function autoScrollDelta(y: number, page: Rect): number; // kenara 48 px'ten yakınsa ±, değilse 0
```

- **`WaitingPanel` prop'ları:** `items: WaitingItem[]`, `open: boolean`, `onToggle(): void`, `onOpenFirm(id: string): void`, `onStartDrag(firm: Firm, pageX: number, pageY: number): void`.
  - Sekme sağ kenarda durur ve sayıyı gösterir (`testID='waiting-tab'`).
  - Satır `testID`'si `waiting-${firmId}`. Kısa dokunuş `onOpenFirm`, uzun basış (`delayLongPress={400}`) `onStartDrag` çağırır.
  - Satırda ad ve `tr.lastVisit(tarih)` ya da `tr.neverVisited` yazar. `reason === 'monthly'` ise `tr.monthlyTag` etiketi görünür.
  - Panel, `items.length === 0 && firms.length === 0` iken hiç çizilmez.
- **`index.tsx` sürükleme:** Mevcut `onTouchMove` ve `onTouchEnd` olaylarına bir `drag` durumu eklenir. Çubuk sürüklemesinden ayrı tutulur. Sürükleme sırasında:
  - panel kapanır,
  - parmağın altında firmanın adıyla küçük bir kart çizilir,
  - sayfa `autoScrollDelta` ile kayar.
  - Bırakınca `dropTargetAt` bir hedef verirse `dropFirm(firm.id, target.date ?? date, target.startMinutes)` çağrılır ve geri alma sunulur. Hedef yoksa hiçbir şey olmaz.
- **Konumlar:** `measureInWindow` ile, sürükleme başlarken bir kez alınır. Sayfa kaydıkça satır konumları kaydırma miktarıyla düzeltilir.

- [ ] **Step 1: Başarısız testleri yaz**
  - `dropTarget.test.ts`:
    - `'hafta şeridindeki gün saatsiz hedef verir'`
    - `'Saatsiz satırı o güne saatsiz'`
    - `'saat satırı o saati verir'`
    - `'boş yer null'`
    - `'kenara yakınken kaydırma işaretli, ortada 0'`
  - `WaitingPanel.test.tsx`:
    - `'sekme sayıyı gösterir, açılınca satırlar son gidişle görünür'`
    - `'kısa dokunuş firmayı açar, uzun basış sürüklemeyi başlatır'`
- [ ] **Step 2: Testlerin başarısız olduğunu gör.** Run: `npx jest src/ui/dropTarget.test.ts src/ui/WaitingPanel.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Paneli, hedef hesabını ve `index.tsx` bağlantısını yaz.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Emülatörde dene**

Run: `npx expo start --port 8082 --android` (8081'e dokunma)
Expected:
- Bir firma beklemeye alınır, sekmede sayı görünür.
- Firma 10:00 satırına bırakılınca o saatte kart açılır.
- Hafta şeridinde Perşembe'ye bırakılınca o günün Saatsiz satırına düşer.
- Ekranın altına sürükleyince sayfa kayar.
- Geri al çalışır.
- Ekran görüntüsü al.

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(ui): bekleyenler paneli ve sürükleyip güne bırakma"
```

### Task 15: Kartı hafta şeridine sürükleyip taşımak (koşullu, spec 4.6)

**Files:**
- Modify: `src/app/index.tsx`, `src/ui/reactionGeometry.ts`
- Test: `src/ui/reactionGeometry.test.ts`

**Interfaces:**
- Consumes: `dropTargetAt` (yalnızca `days`), çubuk durumu (`menu.dragging`).
- Produces: `leavesBarTowardStrip(g: BarGeometry, stripBottom: number, x: number, y: number): boolean`. Parmak çubuğun dikey payının (`TOLERANCE`) dışına çıkıp hafta şeridinin alt kenarının üstüne geçtiğinde doğru döner.
  - Doğru olunca çubuk kapanır ve kart sürüklenir.
  - Bırakılan güne `update(id, { date })` yazılır; saat korunur, geri alma sunulur.

- [ ] **Step 1: Başarısız testi yaz**
  - `'çubuğun üstünde kalan parmak şeride gitmiş sayılmaz'`
  - `'şeridin içine giren parmak sayılır'`
  - `'çubuk parmağın altına açıldığında da yanlış tetiklenmez'`
- [ ] **Step 2: Testin başarısız olduğunu gör.** Run: `npx jest src/ui/reactionGeometry.test.ts`. Expected: FAIL.
- [ ] **Step 3: Yaz ve bağla.**
- [ ] **Step 4: Testlerin geçtiğini gör.** Run: `npx jest && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Emülatörde karar ver.** Ekranın üst yarısındaki, orta yerindeki ve alt yarısındaki üç kartta on kez çubuktan seçim yap, on kez de şeride sürükle.
  - **Yanlış eylem çıkmadıysa:** commit et.
  - **Çıktıysa:** Bu görevdeki değişiklikleri geri al (`git restore src/app/index.tsx src/ui/reactionGeometry.ts src/ui/reactionGeometry.test.ts`). Sonuç raporuna "kart sürükleme kaldırıldı, taşıma Gün seç ile" yazılır (spec 4.6).

```bash
git add src/app/index.tsx src/ui/reactionGeometry.ts src/ui/reactionGeometry.test.ts
git commit -m "feat(ui): kartı hafta şeridine sürükleyip taşıma"
```

### Task 16: Son kontrol

**Files:** değişiklik yok (bulunan hata ilgili görevin dosyasında düzeltilir)

- [ ] **Step 1: Bütün testler, tip kontrolü ve lint**

Run: `npx jest && npx tsc --noEmit && npx expo lint`
Expected: Hepsi temiz. Mevcut 128 test ve yenileri PASS.

- [ ] **Step 2: Eski veriyle güncelleme denemesi.**
  - `master` dalındaki uygulamayı emülatörde aç ve üç randevu gir (biri "yapıldı").
  - Bu dala geç ve uygulamayı yeniden yükle.
  - Beklenen: üç randevu yerinde ve saatleri aynı.
- [ ] **Step 3: Firmasız kullanıcı denemesi.** Firma yokken gün sayfasında şunlar görünmemeli: Saatsiz satırı, bekleyenler sekmesi, hazırla ya da onayla düğmesi.
- [ ] **Step 4: Uçtan uca senaryo** (uydurma firma adlarıyla)
  - 20 satırlık noktalı virgüllü bir CSV dosyadan alınır.
  - Aralık'ta 5 firma "yapıldı" yapılır.
  - 25 Aralık'ta (emülatör tarihi) "Ocak'ı hazırla" düğmesine basılır.
  - Ocak'ta 5 soluk taslak görülür; biri sürüklenir, biri "Yarına" ile taşınır.
  - "Ayı onayla" düğmesine basılır.
  - Kasım'da gidilmiş bir firmanın bekleyenlerde olduğu görülür.
- [ ] **Step 5: Yedek denemesi.** Yedek alınır, uygulama verisi silinir, yedekten yüklenir. Beklenen: firmalar, taslaklar ve saatsiz kayıtlar geri gelir.
- [ ] **Step 6: Kullanıcıya rapor ver.** Ekran görüntüleri ve Task 15'in sonucu rapora eklenir. Push yapılmaz, kullanıcıya sorulur.
