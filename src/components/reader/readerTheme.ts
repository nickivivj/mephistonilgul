export type PaperTheme = 'white' | 'cream' | 'night';
export type FontSizeKey = 'sm' | 'md' | 'lg';
export type FontFamilyKey = 'serif' | 'sans';

export interface ReaderSettings {
  theme: PaperTheme;
  fontSize: FontSizeKey;
  fontFamily: FontFamilyKey;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: 'cream',
  fontSize: 'md',
  fontFamily: 'serif',
};

const STORAGE_KEY = 'mephistonilgul_reader_settings';

export function loadReaderSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_READER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ReaderSettings>;
    return {
      theme:
        parsed.theme === 'white' ||
        parsed.theme === 'cream' ||
        parsed.theme === 'night'
          ? parsed.theme
          : DEFAULT_READER_SETTINGS.theme,
      fontSize:
        parsed.fontSize === 'sm' ||
        parsed.fontSize === 'md' ||
        parsed.fontSize === 'lg'
          ? parsed.fontSize
          : DEFAULT_READER_SETTINGS.fontSize,
      fontFamily:
        parsed.fontFamily === 'serif' || parsed.fontFamily === 'sans'
          ? parsed.fontFamily
          : DEFAULT_READER_SETTINGS.fontFamily,
    };
  } catch {
    return DEFAULT_READER_SETTINGS;
  }
}

export function saveReaderSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ThemePalette {
  label: string;
  swatchBg: string;
  swatchText: string;
  outerBg: string;
  chromeBg: string;
  paperBg: string;
  paperText: string;
  mutedText: string;
  borderColor: string;
  gutterShadowLeft: string;
  gutterShadowRight: string;
  footnoteBg: string;
  footnoteBorder: string;
  footnoteText: string;
  popoverBg: string;
  popoverBorder: string;
}

export const READER_THEMES: Record<PaperTheme, ThemePalette> = {
  white: {
    label: 'Trắng tinh',
    swatchBg: '#ffffff',
    swatchText: '#18181b',
    outerBg: '#eceef2',
    chromeBg: 'rgba(255, 255, 255, 0.86)',
    paperBg: '#ffffff',
    paperText: '#1c1d21',
    mutedText: '#6b7280',
    borderColor: '#e2e5ec',
    gutterShadowLeft:
      'inset -18px 0 24px -16px rgba(15, 23, 42, 0.14)',
    gutterShadowRight:
      'inset 18px 0 24px -16px rgba(15, 23, 42, 0.14)',
    footnoteBg: '#eff6ff',
    footnoteBorder: '#bfdbfe',
    footnoteText: '#1d4ed8',
    popoverBg: '#ffffff',
    popoverBorder: '#dbe2ec',
  },
  cream: {
    label: 'Vàng kem E-ink',
    swatchBg: '#f6efe0',
    swatchText: '#33281d',
    outerBg: '#e4dac9',
    chromeBg: 'rgba(246, 239, 224, 0.88)',
    paperBg: '#faf4e8',
    paperText: '#2c2218',
    mutedText: '#7c6b56',
    borderColor: '#dfd3be',
    gutterShadowLeft:
      'inset -20px 0 26px -16px rgba(68, 47, 24, 0.18)',
    gutterShadowRight:
      'inset 20px 0 26px -16px rgba(68, 47, 24, 0.18)',
    footnoteBg: '#f2e4c9',
    footnoteBorder: '#d8be92',
    footnoteText: '#7c4a12',
    popoverBg: '#fdf9f1',
    popoverBorder: '#dfd1b8',
  },
  night: {
    label: 'Tối ban đêm',
    swatchBg: '#171a20',
    swatchText: '#e4e7ee',
    outerBg: '#0b0d10',
    chromeBg: 'rgba(20, 23, 29, 0.88)',
    paperBg: '#171a20',
    paperText: '#dde2ec',
    mutedText: '#8c96a8',
    borderColor: '#282e38',
    gutterShadowLeft:
      'inset -22px 0 28px -14px rgba(0, 0, 0, 0.55)',
    gutterShadowRight:
      'inset 22px 0 28px -14px rgba(0, 0, 0, 0.55)',
    footnoteBg: '#232b3a',
    footnoteBorder: '#3a4a66',
    footnoteText: '#93c5fd',
    popoverBg: '#1e222b',
    popoverBorder: '#323947',
  },
};

export const FONT_SIZE_CONFIG: Record<
  FontSizeKey,
  { label: string; px: number; lineHeight: number }
> = {
  sm: { label: 'Nhỏ', px: 16, lineHeight: 1.75 },
  md: { label: 'Vừa', px: 18, lineHeight: 1.82 },
  lg: { label: 'Lớn', px: 21, lineHeight: 1.85 },
};

export const FONT_FAMILY_CONFIG: Record<
  FontFamilyKey,
  { label: string; css: string }
> = {
  serif: {
    label: 'Serif cổ điển',
    css: "'Newsreader', Georgia, Cambria, serif",
  },
  sans: {
    label: 'Sans-serif hiện đại',
    css: "'Inter', system-ui, -apple-system, sans-serif",
  },
};
