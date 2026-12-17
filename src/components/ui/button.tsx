import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { haptics, playSound } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

import { PressableScale } from './pressable-scale';
import { Text, type TextTone } from './text';

type Variant = 'primary' | 'energy' | 'secondary' | 'ghost' | 'danger';
type Size = 'lg' | 'md' | 'sm';

const BOX: Record<Variant, string> = {
  primary: 'bg-primary',
  energy: 'bg-energy',
  secondary: 'bg-surface-2 border border-border',
  ghost: 'bg-transparent',
  danger: 'bg-danger',
};
const TONE: Record<Variant, TextTone> = {
  primary: 'onPrimary',
  energy: 'onPrimary',
  secondary: 'default',
  ghost: 'primary',
  danger: 'onPrimary',
};
const SIZE: Record<Size, string> = { lg: 'h-14 px-7', md: 'h-12 px-6', sm: 'h-10 px-4' };

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  /** Stronger vibration for key actions (Start walk, Save plan). */
  strong?: boolean;
};

/** Pill button with spring press, haptic and tap sound. */
export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, disabled, loading, fullWidth, strong }: Props) {
  const c = usePalette();
  const inactive = disabled || loading;
  const spinner = variant === 'secondary' || variant === 'ghost' ? c.primary : c.onPrimary;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        if (strong) haptics.press();
        else haptics.tap();
        playSound('tap');
        onPress?.();
      }}
      style={{ alignSelf: fullWidth ? 'stretch' : 'flex-start', opacity: disabled ? 0.45 : 1 }}>
      <View className={`flex-row items-center justify-center gap-2 rounded-full ${BOX[variant]} ${SIZE[size]}`}>
        {loading ? <ActivityIndicator color={spinner} /> : icon}
        <Text variant="button" tone={TONE[variant]} style={size === 'sm' ? { fontSize: 15 } : undefined}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}
