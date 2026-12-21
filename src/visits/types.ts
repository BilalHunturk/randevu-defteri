// Ziyaret planlamanın düz veri tipleri. Bu klasör React'e, veritabanına ve Expo'ya bağımlı değildir.

export interface Firm {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  note: string | null;
  /** "Her ay" anahtarı; yeni firmada açık. */
  monthly: boolean;
  /** 'YYYY-MM-DD'; dosyadan gelen son gidiş ipucu */
  lastVisitHint: string | null;
  /** 'YYYY-MM-DD'; elle ya da "Bekleyene" ile beklemeye alındığı gün */
  waitingSince: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Hazırlığın gelecek aya yazacağı taslak. */
export interface PlannedVisit {
  firmId: string;
  date: string;
  text: string;
  phone: string | null;
  address: string | null;
}

export interface WaitingItem {
  firm: Firm;
  lastVisit: string | null;
  /** manual: elle ya da "Bekleyene" ile; monthly: zamanı geçmiş aylık firma */
  reason: 'manual' | 'monthly';
}

export type MonthAction = { kind: 'prepare'; month: string } | { kind: 'confirm'; month: string } | null;
