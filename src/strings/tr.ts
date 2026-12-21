/** Kullanıcıya görünen tüm metinler burada durur. Ekranlarda sabit metin yazılmaz. */
const MONTH_ACCUSATIVE = ["Ocak'ı", "Şubat'ı", "Mart'ı", "Nisan'ı", "Mayıs'ı", "Haziran'ı", "Temmuz'u", "Ağustos'u", "Eylül'ü", "Ekim'i", "Kasım'ı", "Aralık'ı"];
const MONTH_DATIVE = ["Ocak'a", "Şubat'a", "Mart'a", "Nisan'a", "Mayıs'a", "Haziran'a", "Temmuz'a", "Ağustos'a", "Eylül'e", "Ekim'e", "Kasım'a", "Aralık'a"];

export const tr = {
  today: 'Bugün',
  search: 'Ara',
  settings: 'Ayarlar',
  ok: 'Tamam',

  months: [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ],
  /** Pazartesi ile başlar. */
  weekdaysShort: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
  weekdaysLong: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'],
  appointmentCount: (n: number) => `${n} randevu`,
  prevWeek: 'Önceki hafta',
  nextWeek: 'Sonraki hafta',
  pickDate: 'Tarih seç',

  statusDone: 'Tamamlandı',
  statusNoShow: 'Gelmedi',
  statusCancelled: 'İptal',
  markDone: 'Tamamlandı işareti',
  addAt: (time: string) => `${time} için randevu ekle`,

  minutesShort: 'dk',
  hoursShort: 'sa',
  stepMinusHour: '−1 sa',
  stepMinusFive: '−5 dk',
  stepPlusFive: '+5 dk',
  stepPlusHour: '+1 sa',

  add: 'Ekle',
  save: 'Kaydet',
  cancel: 'Vazgeç',
  more: 'Ayrıntı',
  other: 'diğer',
  duration: 'Süre',
  startTime: 'Başlangıç',
  entryPlaceholder: 'İlhan abi, saç sakal',
  conflictWarning: 'Bu saatte başka randevu var',
  untimed: 'Saatsiz',
  addAsFirm: 'Firmalara ekle',
  tomorrow: 'Yarına',
  toWaiting: 'Bekleyene',
  pickDay: 'Gün seç',
  undoWaiting: 'Bekleyenlere alındı',
  draft: 'Taslak',
  /** Ay sırası (0 = Ocak): "Eylül'ü hazırla". Ekler ay başına tabloda. */
  prepareMonth: (month: number) => `${MONTH_ACCUSATIVE[month]} hazırla`,
  prepared: (n: number, month: number) => `${MONTH_DATIVE[month]} ${n} taslak yazıldı`,
  preparedNone: 'Hazırlanacak firma yok',
  confirmMonth: 'Ayı onayla',
  confirmed: (n: number) => `${n} taslak onaylandı`,
  /** Hafta günü (0 = Pazartesi) yönelme ekiyle: "Salı'ya taşındı". */
  movedTo: (weekday: number) =>
    `${["Pazartesi'ye", "Salı'ya", "Çarşamba'ya", "Perşembe'ye", "Cuma'ya", "Cumartesi'ye", "Pazar'a"][weekday]} taşındı`,
  addUntimed: 'Saatsiz kayıt ekle',

  back: 'Geri',
  appointment: 'Randevu',
  newAppointment: 'Yeni randevu',
  textLabel: 'Kim, ne?',
  when: 'Ne zaman',
  details: 'Bilgiler',
  date: 'Tarih',
  phone: 'Telefon',
  address: 'Adres',
  price: 'Ücret',
  status: 'Durum',
  call: 'Ara',
  whatsapp: 'WhatsApp',
  openMap: 'Haritada aç',
  delete: 'Sil',
  deleteConfirm: 'Bu randevu silinsin mi?',

  searchPlaceholder: 'Ad, telefon ya da adres',
  noResults: 'Sonuç yok',

  workStart: 'Çalışma başlangıcı',
  workEnd: 'Çalışma bitişi',
  workHoursInvalid: 'Bitiş saati başlangıçtan sonra olmalı',
  workHoursHint: 'Bu saatlerin dışına da randevu yazabilirsiniz; sayfa kendiliğinden uzar.',
  workHours: 'Çalışma saatleri',
  slotLength: 'Dilim uzunluğu',
  slotLengthHint: 'Yeni randevular bu süreyle gelir; her randevuda ayrıca değiştirebilirsiniz.',
  minusHalfHour: '−30 dk',
  plusHalfHour: '+30 dk',
  backup: 'Yedekleme',
  backupHint:
    'Randevular yalnızca bu telefonda durur. Telefon kaybolur ya da bozulursa geri getirmenin tek yolu yedektir. Ara sıra yedek alıp kendinize gönderin.',
  backupExport: 'Yedek al',
  backupImport: 'Yedekten yükle',
  backupConfirm: (added: number, updated: number, firms: number) =>
    `${added} randevu eklenecek, ${updated} randevu güncellenecek.` +
    (firms > 0 ? ` ${firms} firma eklenecek ya da güncellenecek.` : '') +
    ' Ayarlar yedekteki gibi olacak.',
  backupDone: 'Yedek yüklendi',
  backupNothing: 'Yedekteki her şey zaten telefonda',
  backupInvalid: 'Bu dosya bir Randevu Defteri yedeği değil ya da bozuk',
  backupFailed: 'İşlem tamamlanamadı. Yeniden deneyin.',

  undo: 'Geri al',
  undoDone: 'Tamamlandı olarak işaretlendi',
  undoNoShow: 'Gelmedi olarak işaretlendi',
  undoCancelled: 'İptal edildi',
  undoPlanned: 'Durum kaldırıldı',
  undoDeleted: 'Silindi',

  dbError: 'Randevular açılamadı. Uygulamayı kapatıp yeniden açın.',
} as const;
