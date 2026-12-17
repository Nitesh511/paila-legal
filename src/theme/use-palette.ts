import { useColorScheme } from 'react-native';

import { palette, type Palette } from './tokens';

/** Raw colour values for the current light/dark mode. */
export function usePalette(): Palette {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
