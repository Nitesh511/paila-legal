import { router } from 'expo-router';
import { DropIcon, FireIcon, PlayIcon, XIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, PressableScale, Screen, SwitchRow, Text } from '@/components/ui';
import { haptics, playSound, useFeedbackSettings } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';
import { typeScale, type TextVariant } from '@/theme/typography';

/** Step 2 demo: every token and base component in one place. Reachable from Profile. */
export default function DesignScreen() {
  const c = usePalette();
  const { soundOn, hapticsOn, setSoundOn, setHapticsOn } = useFeedbackSettings();
  const [theme, setTheme] = useState<'football' | 'anime' | 'classic'>('football');
  const [loading, setLoading] = useState(false);

  const swatches: { name: string; color: string }[] = [
    { name: 'background', color: c.background },
    { name: 'surface', color: c.surface },
    { name: 'surface-2', color: c.surface2 },
    { name: 'border', color: c.border },
    { name: 'text', color: c.text },
    { name: 'muted', color: c.muted },
    { name: 'primary', color: c.primary },
    { name: 'primary-deep', color: c.primaryDeep },
    { name: 'energy', color: c.energy },
    { name: 'water', color: c.water },
    { name: 'weight', color: c.weight },
    { name: 'success', color: c.success },
    { name: 'warning', color: c.warning },
    { name: 'danger', color: c.danger },
  ];

  const feedback: { label: string; run: () => void }[] = [
    { label: 'Tick', run: () => (haptics.tick(), playSound('tick')) },
    { label: 'Tap', run: () => (haptics.tap(), playSound('tap')) },
    { label: 'Pop', run: () => (haptics.press(), playSound('pop')) },
    { label: 'Whoosh', run: () => (haptics.tap(), playSound('whoosh')) },
    { label: 'Success', run: () => (haptics.success(), playSound('success')) },
    { label: 'Warning', run: () => haptics.warning() },
    { label: 'Error', run: () => haptics.error() },
  ];

  return (
    <Screen>
      <View className="flex-row items-center justify-between">
        <Text variant="h1">Design system</Text>
        <PressableScale accessibilityLabel="Close" onPress={() => router.back()}>
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
            <XIcon color={c.text} size={20} />
          </View>
        </PressableScale>
      </View>
      <Text tone="muted">Step 2 check: fonts, colours, buttons, chips, vibration and sounds. Switch your phone between light and dark mode to see both themes.</Text>

      <Card className="items-center gap-1">
        <Text variant="overline" tone="muted">
          Steps today
        </Text>
        <Text variant="statHero" tone="primary" tabular>
          8,432
        </Text>
        <Text variant="label" tone="muted">
          of 10,000 goal
        </Text>
      </Card>

      <Text variant="h2">Typography</Text>
      <Card className="gap-2">
        {(Object.keys(typeScale) as TextVariant[]).map((v) => (
          <View key={v} className="flex-row items-baseline justify-between gap-3">
            <Text variant={v === 'statHero' ? 'display' : v} numberOfLines={1} className="flex-1">
              {v === 'statHero' ? '12,345' : 'Every step counts'}
            </Text>
            <Text variant="caption" tone="muted">
              {v}
            </Text>
          </View>
        ))}
      </Card>

      <Text variant="h2">Colours</Text>
      <Card className="flex-row flex-wrap gap-3">
        {swatches.map((s) => (
          <View key={s.name} className="w-[72px] items-center gap-1">
            <View className="h-12 w-12 rounded-full border border-border" style={{ backgroundColor: s.color }} />
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {s.name}
            </Text>
          </View>
        ))}
      </Card>

      <Text variant="h2">Buttons</Text>
      <Card className="gap-3">
        <Button label="Start my plan" fullWidth strong />
        <Button label="Start walk" variant="energy" fullWidth strong icon={<PlayIcon color={c.onPrimary} weight="fill" size={20} />} />
        <Button label="Add 250 ml" variant="secondary" fullWidth icon={<DropIcon color={c.water} weight="duotone" size={20} />} />
        <View className="flex-row flex-wrap gap-3">
          <Button label="Skip" variant="ghost" size="sm" />
          <Button label="Medium" variant="secondary" size="md" />
          <Button label="Delete" variant="danger" size="md" />
        </View>
        <View className="flex-row flex-wrap gap-3">
          <Button label="Disabled" size="md" disabled />
          <Button
            label={loading ? 'Syncing' : 'Sync now'}
            size="md"
            loading={loading}
            onPress={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          />
        </View>
      </Card>

      <Text variant="h2">Chips</Text>
      <Card className="flex-row flex-wrap gap-2">
        <Chip label="Football" emoji="⚽" selected={theme === 'football'} onPress={() => setTheme('football')} />
        <Chip label="Anime" emoji="🍥" selected={theme === 'anime'} onPress={() => setTheme('anime')} />
        <Chip label="Classic" emoji="🙂" selected={theme === 'classic'} onPress={() => setTheme('classic')} />
      </Card>

      <Text variant="h2">Vibration and sound</Text>
      <Card className="gap-3">
        <SwitchRow label="Sounds" hint="Silent when the phone is on silent" value={soundOn} onChange={setSoundOn} />
        <SwitchRow label="Vibration" value={hapticsOn} onChange={setHapticsOn} />
        <View className="flex-row flex-wrap gap-2 pt-1">
          {feedback.map((f) => (
            <PressableScale key={f.label} accessibilityRole="button" onPress={f.run}>
              <View className="h-10 justify-center rounded-full border border-border bg-surface-2 px-4">
                <Text variant="label">{f.label}</Text>
              </View>
            </PressableScale>
          ))}
        </View>
      </Card>

      <Card className="flex-row items-center gap-3">
        <FireIcon color={c.energy} weight="duotone" size={28} />
        <View className="flex-1">
          <Text variant="bodyStrong">1,640 kcal left</Text>
          <Text variant="caption" tone="muted">
            Example of an icon card using the energy colour
          </Text>
        </View>
      </Card>
    </Screen>
  );
}
