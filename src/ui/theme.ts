import { useColorScheme } from 'react-native';

export interface Theme {
  bg: string;
  surface: string;
  /** Süren bir randevunun kapladığı dilim. */
  busy: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentText: string;
  danger: string;
  warningBg: string;
  warningText: string;
}

const light: Theme = {
  bg: '#FFFFFF',
  surface: '#F3F5F8',
  busy: '#E9EEF5',
  text: '#111418',
  textMuted: '#5F6B7A',
  border: '#E1E5EA',
  accent: '#1F6FEB',
  accentText: '#FFFFFF',
  danger: '#C62828',
  warningBg: '#FFF4D6',
  warningText: '#7A4B00',
};

const dark: Theme = {
  bg: '#0F1215',
  surface: '#1A1F24',
  busy: '#161C22',
  text: '#F2F4F7',
  textMuted: '#9AA5B4',
  border: '#2A3138',
  accent: '#6AA5FF',
  accentText: '#0F1215',
  danger: '#FF7B72',
  warningBg: '#3A2E0A',
  warningText: '#FFD78A',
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
  radius: 10,
} as const;
