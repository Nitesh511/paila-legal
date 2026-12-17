// Import each weight from its own subpath: the package root pulls in every weight (~6 MB).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import type { TextStyle } from 'react-native';

/** Font files loaded at start-up (root layout). One file per weight: Android needs this. */
export const fontFiles = {
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
};

/** Type scale from PDF section 14.2. */
export const typeScale = {
  statHero: { fontFamily: 'Outfit_800ExtraBold', fontSize: 56, lineHeight: 60 },
  display: { fontFamily: 'Outfit_700Bold', fontSize: 36, lineHeight: 42 },
  h1: { fontFamily: 'Outfit_700Bold', fontSize: 28, lineHeight: 34 },
  h2: { fontFamily: 'Outfit_600SemiBold', fontSize: 22, lineHeight: 28 },
  h3: { fontFamily: 'Inter_600SemiBold', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: 'Inter_600SemiBold', fontSize: 16, lineHeight: 24 },
  label: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
  button: { fontFamily: 'Outfit_600SemiBold', fontSize: 17, lineHeight: 22 },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typeScale;
