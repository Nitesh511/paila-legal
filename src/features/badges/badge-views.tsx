import {
  DropIcon,
  FireIcon,
  FlagCheckeredIcon,
  FootprintsIcon,
  LightningIcon,
  LockSimpleIcon,
  MedalIcon,
  PersonSimpleWalkIcon,
  RoadHorizonIcon,
  ScalesIcon,
  TrophyIcon,
} from 'phosphor-react-native';
import { useEffect, useState, type ComponentType } from 'react';
import { View } from 'react-native';

import { Confetti } from '@/components/effects/confetti';
import { Button, Card, PressableScale, Sheet, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

import { useNewBadges } from './check';
import { BADGES, badgeByCode, type Badge, type BadgeIcon, type BadgeTone } from './rules';

type IconProps = { color: string; size: number; weight: 'duotone' | 'regular' | 'bold' };
const ICONS: Record<BadgeIcon, ComponentType<IconProps>> = {
  footprints: FootprintsIcon,
  flag: FlagCheckeredIcon,
  walker: PersonSimpleWalkIcon,
  road: RoadHorizonIcon,
  lightning: LightningIcon,
  fire: FireIcon,
  drop: DropIcon,
  scales: ScalesIcon,
  trophy: TrophyIcon,
};

function toneColor(c: ReturnType<typeof usePalette>, tone: BadgeTone) {
  return c[tone];
}

/** Round medal: coloured when earned, grey with a lock when not. */
export function BadgeMedal({ badge, earned, size = 56 }: { badge: Badge; earned: boolean; size?: number }) {
  const c = usePalette();
  const Icon = ICONS[badge.icon];
  const color = earned ? toneColor(c, badge.tone) : c.muted;
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: earned ? `${color}22` : c.surface2, borderWidth: 2, borderColor: earned ? color : c.border }}
      className="items-center justify-center">
      <Icon color={color} size={size * 0.48} weight={earned ? 'duotone' : 'regular'} />
      {!earned && (
        <View className="absolute -bottom-1 -right-1 h-5 w-5 items-center justify-center rounded-full bg-surface">
          <LockSimpleIcon color={c.muted} size={12} weight="bold" />
        </View>
      )}
    </View>
  );
}

/** Progress tab: every badge, earned ones first. Tap one to see how to earn it. */
export function BadgesCard({ earned }: { earned: Record<string, number> }) {
  const c = usePalette();
  const [picked, setPicked] = useState<string | null>(null);
  const list = [...BADGES].sort((a, b) => Number(b.code in earned) - Number(a.code in earned));
  const count = BADGES.filter((b) => b.code in earned).length;
  const sel = picked ? badgeByCode(picked) : undefined;

  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-2">
        <MedalIcon color={c.primary} size={20} weight="duotone" />
        <Text variant="label" tone="muted" className="flex-1">
          Badges
        </Text>
        <Text variant="label" tone="muted" tabular>
          {count} / {BADGES.length}
        </Text>
      </View>
      <View className="flex-row flex-wrap justify-between gap-y-4">
        {list.map((b) => (
          <PressableScale
            key={b.code}
            accessibilityRole="button"
            accessibilityLabel={`${b.title}, ${b.code in earned ? 'earned' : 'not earned yet'}`}
            onPress={() => setPicked(picked === b.code ? null : b.code)}>
            <View className="w-[72px] items-center gap-1.5">
              <BadgeMedal badge={b} earned={b.code in earned} />
              <Text variant="caption" tone={b.code in earned ? 'default' : 'muted'} className="text-center" numberOfLines={2}>
                {b.title}
              </Text>
            </View>
          </PressableScale>
        ))}
      </View>
      {sel && (
        <View className="rounded-2xl bg-surface-2 p-3">
          <Text variant="bodyStrong">{sel.title}</Text>
          <Text variant="caption" tone="muted">
            {sel.code in earned
              ? `Earned ${new Date(earned[sel.code]).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
              : sel.hint}
          </Text>
        </View>
      )}
    </Card>
  );
}

/**
 * Mount once (tabs layout): confetti for badges just earned on this phone, then a sheet naming
 * them (the sheet is a modal, so it opens after the burst instead of hiding it).
 */
export function BadgeCelebration() {
  const codes = useNewBadges((s) => s.codes);
  const key = codes.join(',');
  const [sheetFor, setSheetFor] = useState('');
  useEffect(() => {
    if (!key) return;
    const t = setTimeout(() => setSheetFor(key), 900);
    return () => clearTimeout(t);
  }, [key]);

  const badges = codes.map(badgeByCode).filter((b): b is Badge => !!b);
  const close = () => useNewBadges.setState({ codes: [] });

  return (
    <>
      {key !== '' && <Confetti key={key} />}
      <Sheet open={key !== '' && sheetFor === key} onClose={close} title={badges.length === 1 ? 'New badge!' : `${badges.length} new badges!`}>
        <View className="gap-3">
          {badges.map((b) => (
            <View key={b.code} className="flex-row items-center gap-4">
              <BadgeMedal badge={b} earned size={64} />
              <View className="flex-1">
                <Text variant="h3">{b.title}</Text>
                <Text tone="muted">{b.hint}</Text>
              </View>
            </View>
          ))}
        </View>
        <Button label="Nice!" fullWidth strong onPress={close} />
      </Sheet>
    </>
  );
}
