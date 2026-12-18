import { router } from 'expo-router';
import { CaretLeftIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

export function TransferHeader({ title, subtitle, fallback }: { title: string; subtitle?: string; fallback: '/' | '/(tabs)/profile' }) {
  const c = usePalette();
  return (
    <View className="flex-row items-center gap-3">
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
          <CaretLeftIcon color={c.text} size={20} />
        </View>
      </PressableScale>
      <View className="flex-1">
        <Text variant="h2">{title}</Text>
        {subtitle && (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Numbered step line. */
export function StepLine({ n, children }: { n: number; children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <View className="h-7 w-7 items-center justify-center rounded-full bg-primary/15">
        <Text variant="label" tone="primary">
          {n}
        </Text>
      </View>
      <Text className="flex-1">{children}</Text>
    </View>
  );
}
