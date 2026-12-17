import { Text as RNText, type TextProps } from 'react-native';

import { typeScale, type TextVariant } from '@/theme/typography';

const TONES = {
  default: 'text-text',
  muted: 'text-muted',
  primary: 'text-primary',
  energy: 'text-energy',
  water: 'text-water',
  weight: 'text-weight',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  onPrimary: 'text-on-primary',
} as const;

export type TextTone = keyof typeof TONES;

type Props = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  /** Stats and timers: digits keep the same width so numbers do not jump. */
  tabular?: boolean;
  /** Fixed colour that ignores light/dark (e.g. the always-dark intro). Overrides tone. */
  color?: string;
  className?: string;
};

/** The only text component screens should use. Font comes from the variant, colour from the tone. */
export function Text({ variant = 'body', tone = 'default', tabular, color, className, style, ...rest }: Props) {
  return (
    <RNText
      className={`${color ? '' : TONES[tone]} ${className ?? ''}`}
      style={[typeScale[variant], tabular && { fontVariant: ['tabular-nums'] }, color ? { color } : null, style]}
      {...rest}
    />
  );
}
