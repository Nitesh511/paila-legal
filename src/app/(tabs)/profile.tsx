import { router } from 'expo-router';
import { PencilSimpleIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar/avatar';
import { Button, Card, Screen, Text } from '@/components/ui';
import { getProfile, useDbVersion } from '@/lib/db';
import { usePalette } from '@/theme/use-palette';

const THEME_NAME = { football: 'Football', anime: 'Anime', classic: 'Classic' } as const;

export default function ProfileScreen() {
  'use no memo'; // reads SQLite during render: the compiler must not cache those reads (see useDbVersion)
  const c = usePalette();
  useDbVersion(['profiles']);
  const profile = getProfile();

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

      <Card className="gap-2">
        <Text variant="overline" tone="primary">
          Steps 13–16 · Coming later
        </Text>
        <Text tone="muted">Settings, reminders, Sync now and Move to new phone.</Text>
      </Card>

      <Button label="Local database test" variant="secondary" fullWidth onPress={() => router.push('/dev-db')} />
      <Button label="Design system demo" variant="secondary" fullWidth onPress={() => router.push('/design')} />
      <Button label="Replay first launch" variant="ghost" fullWidth onPress={() => router.push('/intro')} />
    </Screen>
  );
}
