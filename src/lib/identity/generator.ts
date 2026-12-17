import { ADJECTIVES, ANIMALS, ANIME, FAMOUS_NUMBERS, FOOTBALL } from './names';

export type NameTheme = 'football' | 'anime' | 'classic';
export const NAME_THEMES: readonly NameTheme[] = ['football', 'anime', 'classic'];

/** Built-in avatars per theme: ids football_01 … football_24 etc. */
export const AVATARS_PER_THEME = 24;

export type Identity = { theme: NameTheme; username: string; avatarId: string };

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const int = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

/** Random username for a theme (PDF 13.1), e.g. Messi_10, Gojo_2048, BraveFalcon_42. */
export function randomUsername(theme: NameTheme): string {
  if (theme === 'football') {
    const name = pick(FOOTBALL);
    const famous = FAMOUS_NUMBERS[name];
    return `${name}_${famous && Math.random() < 0.5 ? famous : int(1, 99)}`;
  }
  if (theme === 'anime') return `${pick(ANIME)}_${int(10, 9999)}`;
  return `${pick(ADJECTIVES)}${pick(ANIMALS)}_${int(10, 99)}`;
}

export const avatarIdFor = (theme: NameTheme, index: number) => `${theme}_${String(index).padStart(2, '0')}`;

export function randomAvatarId(theme: NameTheme): string {
  return avatarIdFor(theme, int(1, AVATARS_PER_THEME));
}

/** Parses 'anime_07' → { theme: 'anime', index: 7 }. Falls back to classic_01 for anything unknown. */
export function parseAvatarId(id: string | null | undefined): { theme: NameTheme; index: number } {
  const m = /^(football|anime|classic)_(\d{2})$/.exec(id ?? '');
  if (!m) return { theme: 'classic', index: 1 };
  const index = Math.min(Math.max(Number(m[2]), 1), AVATARS_PER_THEME);
  return { theme: m[1] as NameTheme, index };
}

/** A complete random identity. Theme is random unless given. */
export function randomIdentity(theme: NameTheme = pick(NAME_THEMES)): Identity {
  return { theme, username: randomUsername(theme), avatarId: randomAvatarId(theme) };
}

/** On sync, if the username is taken, add new digits (Messi_10 → Messi_1083). Used in Step 15. */
export function withNewDigits(username: string): string {
  const base = username.replace(/_\d+$/, '');
  return `${base}_${int(100, 9999)}`;
}
