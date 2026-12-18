import Constants from 'expo-constants';
import { router } from 'expo-router';
import { PencilSimpleIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar/avatar';
import { Button, Card, Screen, Text } from '@/components/ui';
import { DataSection, PlanSection, RemindersSection, SettingsSection, StepsSection, SyncSection } from '@/features/settings/sections';
import { getActiveGoal, getDaySummary, getProfile, recentWeights, useDbVersion } from '@/lib/db';
import { useToday } from '@/lib/use-today';
import { usePalette } from '@/theme/use-palette';

const THEME_NAME = { football: 'Football', anime: 'Anime', classic: 'Classic' } as const;

/** Profile tab (PDF 8): player, plan, step source, units, reminders, export and delete my data. */
export default function ProfileScreen() {
  'use no memo'; // reads SQLite during render: the compiler must not cache those reads (see useDbVersion)
  const c = usePalette();
  useDbVersion();
  const today = useToday();
  const profile = getProfile();
  const goal = getActiveGoal();
  const latestKg = recentWeights(1)[0]?.weightKg;
  const stepsToday = getDaySummary(today).steps;

  return (
    <Screen>
      <Text variant="h1">Profile</Text>

      <Card className="items-center gap-3 py-6">
        <Avatar avatarId={profile?.avatarId} photoUri={profile?.avatarUri} size={112} ring={profile?.nameTheme ?? 'classic'} />
        <View className="items-center">
          <Text variant="h2">{profile?.username ?? 'Guest'}</Text>
          <Text variant="caption" tone="muted">
            {profile ? `${THEME_NAME[profile.nameTheme]} player · saved on this phone` : 'No profile yet'}
          </Text>
        </View>
        <Button
          label="Change player"
          size="md"
          variant="secondary"
          icon={<PencilSimpleIcon color={c.primary} size={18} />}
          onPress={() => router.push('/welcome?edit=1')}
        />
      </Card>

      <PlanSection profile={profile} goal={goal} latestKg={latestKg} />
      <StepsSection stepsToday={stepsToday} />
      <SettingsSection />
      <RemindersSection />
      <SyncSection />
      <DataSection />

      {__DEV__ && (
        <Card className="gap-2">
          <Text variant="overline" tone="muted">
            Developer
          </Text>
          <Button label="Local database test" variant="secondary" size="md" fullWidth onPress={() => router.push('/dev-db')} />
          <Button label="Design system demo" variant="secondary" size="md" fullWidth onPress={() => router.push('/design')} />
          <Button label="Replay first launch" variant="ghost" size="md" fullWidth onPress={() => router.push('/intro')} />
        </Card>
      )}

      <Text variant="caption" tone="muted" className="text-center">
        Healthy {Constants.expoConfig?.version ?? ''}
      </Text>
    </Screen>
  );
}
