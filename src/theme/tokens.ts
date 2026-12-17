/**
 * Design tokens for places that need raw values (tab bar, Skia, Reanimated, maps).
 * Screens should normally use the Tailwind classes from src/global.css instead.
 * Keep the colours here in step with global.css (PDF section 14).
 */
export const palette = {
  light: {
    background: '#F6FAF8',
    surface: '#FFFFFF',
    surface2: '#EAF3F0',
    border: '#DCE6E2',
    text: '#0B2530',
    muted: '#5B6770',
    primary: '#0FA88F',
    primaryDeep: '#0F766E',
    onPrimary: '#FFFFFF',
    energy: '#FF6B35',
    water: '#2F8FF0',
    weight: '#7C5CF0',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
  },
  dark: {
    background: '#0B1416',
    surface: '#132024',
    surface2: '#1B2C31',
    border: '#24373C',
    text: '#E8F1EF',
    muted: '#9AB0AD',
    primary: '#2DD4BF',
    primaryDeep: '#5EEAD4',
    onPrimary: '#0B1416',
    energy: '#FF8A5B',
    water: '#60A5FA',
    weight: '#A78BFA',
    success: '#4ADE80',
    warning: '#FBBF24',
    danger: '#F87171',
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type Palette = (typeof palette)[ColorScheme];

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, screen: 20 } as const;

export const radius = { chip: 10, card: 20, sheet: 28, pill: 999 } as const;

export const motion = {
  fast: 150,
  normal: 250,
  slow: 350,
  countUp: 800,
  spring: { damping: 15, stiffness: 150 },
  rulerSpring: { damping: 20, stiffness: 220 },
  overshootSpring: { damping: 10, stiffness: 150 },
} as const;
