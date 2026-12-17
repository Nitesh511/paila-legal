import { Image } from 'expo-image';
import { View } from 'react-native';

import { parseAvatarId, type NameTheme } from '@/lib/identity/generator';

import { AnimeAvatar } from './anime-avatar';
import { ClassicAvatar } from './classic-avatar';
import { FootballAvatar } from './football-avatar';

/** Ring colour by name theme (PDF 14.1). */
export const RING: Record<NameTheme, string> = { football: '#22C55E', anime: '#F472B6', classic: '#0FA88F' };

type Props = {
  /** Built-in avatar id, e.g. 'anime_07'. */
  avatarId?: string | null;
  /** User's own photo (local file). Wins over avatarId. */
  photoUri?: string | null;
  size?: number;
  /** Draw the coloured ring for this theme. */
  ring?: NameTheme | null;
};

export function Avatar({ avatarId, photoUri, size = 64, ring }: Props) {
  const { theme, index } = parseAvatarId(avatarId);
  const ringWidth = ring ? Math.max(2, Math.round(size * 0.04)) : 0;
  const inner = size - ringWidth * 4;

  const art = photoUri ? (
    <Image source={{ uri: photoUri }} style={{ width: inner, height: inner, borderRadius: inner / 2 }} contentFit="cover" transition={150} />
  ) : theme === 'football' ? (
    <FootballAvatar index={index} size={inner} />
  ) : theme === 'anime' ? (
    <AnimeAvatar index={index} size={inner} />
  ) : (
    <ClassicAvatar index={index} size={inner} />
  );

  if (!ring) return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{art}</View>;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: ringWidth,
        borderColor: RING[ring],
        padding: ringWidth,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {art}
    </View>
  );
}
