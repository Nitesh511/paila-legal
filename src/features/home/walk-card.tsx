import { router } from 'expo-router';
import { PersonSimpleWalkIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

/** Last walk with a map thumbnail – filled in Steps 11–12. For now a nudge to start one. */
export function WalkCard() {
  const c = usePalette();
  return (
    <Card className="flex-row items-center gap-4">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-surface-2">
        <PersonSimpleWalkIcon color={c.energy} size={28} weight="duotone" />
      </View>
      <View className="flex-1">
        <Text variant="bodyStrong">No walks yet</Text>
        <Text variant="caption" tone="muted">
          Track your first walk with GPS
        </Text>
      </View>
      <Button label="Start" size="sm" variant="energy" onPress={() => router.navigate('/(tabs)/activity')} />
    </Card>
  );
}
