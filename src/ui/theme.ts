import { useColorScheme } from 'react-native';

import type { AppointmentStatus } from '@/domain/types';

export interface Theme {
  /** Sayfa zemini. */
  bg: string;
  /** Gruplanmış bölümlerin zemini (ayarlar, ayrıntı). */
  bgGrouped: string;
  /** Gruplanmış bölümlerdeki kartların zemini. */
  card: string;
  /** Kart ve düğme zemini. */
  surface: string;
  text: string;
  textMuted: string;
  /** En sönük yazı: çeyrek saat etiketleri, ipuçları. */
  textFaint: string;
  border: string;
  /** Tam saat çizgisi. */
  line: string;
  /** Çeyrek / yarım saat çizgisi. */
  lineSoft: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  warningBg: string;
  warningText: string;
  /** Durum renkleri: şerit ve kart zemini. */
  status: Record<AppointmentStatus, { strong: string; soft: string }>;
}

const light: Theme = {
  bg: '#FFFFFF',
  bgGrouped: '#F2F3F7',
  card: '#FFFFFF',
  surface: '#F4F6F9',
  text: '#14171C',
  textMuted: '#5E6875',
  textFaint: '#9AA3AE',
  border: '#E3E6EB',
  line: '#D9DDE3',
  lineSoft: '#F0F2F5',
  accent: '#2563EB',
  accentSoft: '#E8F0FE',
  accentText: '#FFFFFF',
  danger: '#D93025',
  dangerSoft: '#FDECEA',
  warningBg: '#FFF4D6',
  warningText: '#7A4B00',
  status: {
    planned: { strong: '#2563EB', soft: '#EEF4FF' },
    done: { strong: '#1E9E5A', soft: '#EAF7EF' },
    noShow: { strong: '#E07B00', soft: '#FFF3E3' },
    cancelled: { strong: '#A0A7B1', soft: '#F3F4F6' },
  },
};

const dark: Theme = {
  bg: '#0E1114',
  bgGrouped: '#0E1114',
  card: '#171C21',
  surface: '#232A32',
  text: '#F1F3F6',
  textMuted: '#A0AAB6',
  textFaint: '#66707C',
  border: '#2A3139',
  line: '#2C333B',
  lineSoft: '#1A1F25',
  accent: '#6EA4FF',
  accentSoft: '#1A2A44',
  accentText: '#0E1114',
  danger: '#FF7B72',
  dangerSoft: '#3A1C1A',
  warningBg: '#3A2E0A',
  warningText: '#FFD78A',
  status: {
    planned: { strong: '#6EA4FF', soft: '#17233A' },
    done: { strong: '#4CC38A', soft: '#132A20' },
    noShow: { strong: '#F5A445', soft: '#33260F' },
    cancelled: { strong: '#6B7480', soft: '#1A1F25' },
  },
};

/** Telefonun açık/koyu ayarını izler. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const sizes = {
  /** En küçük dokunma hedefi. */
  touch: 48,
  rowMin: 56,
  pad: 16,
  radius: 12,
  radiusLarge: 16,
} as const;
