/** Picks a value from a list using the avatar index and a stride, so neighbouring avatars look different. */
export const at = <T,>(list: readonly T[], index: number, stride = 1, offset = 0): T =>
  list[(index * stride + offset) % list.length];

/** react-native-svg ids must be unique per instance; React's useId contains ':' which we strip. */
export const svgId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

export const SKIN = ['#F7D7C1', '#EDBE9C', '#D49A6F', '#AD744B', '#875634', '#5E3A22'] as const;
export const ANIME_SKIN = ['#FDE3D3', '#F8D2BC', '#E9B894'] as const;
