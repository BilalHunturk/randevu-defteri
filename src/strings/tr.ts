/** Kullanıcıya görünen tüm metinler burada durur. Ekranlarda sabit metin yazılmaz. */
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

  dbError: 'Randevular açılamadı. Uygulamayı kapatıp yeniden açın.',
} as const;
