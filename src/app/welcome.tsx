import { router, useLocalSearchParams } from 'expo-router';
import { CameraIcon, DiceFiveIcon, ImageIcon, PencilSimpleIcon } from 'phosphor-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, {
  FadeIn,
  FlipInEasyX,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, RING } from '@/components/avatar/avatar';
import { Button, Card, Chip, PressableScale, Screen, Text } from '@/components/ui';
import { createProfile, getProfile, updateProfile } from '@/lib/db';
import { haptics, playSound } from '@/lib/feedback';
import { syncConfigured } from '@/lib/sync';
import {
  avatarIdFor,
  AVATARS_PER_THEME,
  deleteProfilePhoto,
  NAME_THEMES,
  pickProfilePhoto,
  randomAvatarId,
  randomIdentity,
  randomUsername,
  type NameTheme,
} from '@/lib/identity';
import { usePalette } from '@/theme/use-palette';

const THEME_LABEL: Record<NameTheme, { label: string; emoji: string }> = {
  football: { label: 'Football', emoji: '⚽' },
  anime: { label: 'Anime', emoji: '🍥' },
  classic: { label: 'Classic', emoji: '🙂' },
};

/** Delays (ms) between names while rolling: fast at first, slowing down before it lands. */
const ROLL_DELAYS = [45, 50, 55, 60, 70, 80, 95, 115, 140, 170];

/**
 * "Meet your player" (PDF 13 + section 8). Replaces sign-up: a random username and avatar,
 * saved as the local guest profile. With ?edit=1 (from Profile) it saves and goes back.
 */
export default function WelcomeScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const c = usePalette();
  const reduced = useReducedMotion();

  const existing = getProfile();
  const [initial] = useState(() =>
    existing
      ? { theme: existing.nameTheme, username: existing.username, avatarId: existing.avatarId ?? randomAvatarId(existing.nameTheme) }
      : randomIdentity(),
  );
  const [theme, setTheme] = useState<NameTheme>(initial.theme);
  const [username, setUsername] = useState(initial.username);
  const [avatarId, setAvatarId] = useState(initial.avatarId);
  const [photoUri, setPhotoUri] = useState<string | null>(existing?.avatarUri ?? null);
  const [rolling, setRolling] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const diceTurn = useSharedValue(0);
  const diceStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${diceTurn.get()}deg` }] }));

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** Slot-machine roll to a new name for the theme. */
  function roll(nextTheme: NameTheme = theme) {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const finalName = randomUsername(nextTheme);
    if (reduced) {
      setUsername(finalName);
      haptics.tap();
      return;
    }
    setRolling(true);
    diceTurn.set(withTiming(diceTurn.get() + 360, { duration: 700 }));
    let t = 0;
    ROLL_DELAYS.forEach((d, i) => {
      t += d;
      timers.current.push(
        setTimeout(() => {
          const last = i === ROLL_DELAYS.length - 1;
          setUsername(last ? finalName : randomUsername(nextTheme));
          if (last) {
            setRolling(false);
            haptics.press();
            playSound('pop');
          } else {
            haptics.tick();
            playSound('tick');
          }
        }, t),
      );
    });
  }

  function changeTheme(next: NameTheme) {
    if (next === theme) return;
    setTheme(next);
    if (!photoUri) setAvatarId(randomAvatarId(next));
    roll(next);
  }

  function chooseAvatar(id: string) {
    setAvatarId(id);
    setPhotoUri(null);
    setPickerOpen(false);
  }

  async function choosePhoto(source: 'library' | 'camera') {
    setPickerOpen(false);
    const res = await pickProfilePhoto(source);
    if (!res) return;
    if ('error' in res) {
      Alert.alert(
        res.error === 'permission' ? 'Camera not allowed' : 'Could not use that photo',
        res.error === 'permission' ? 'You can allow camera access in your phone settings.' : 'Please try another photo.',
      );
      return;
    }
    if (photoUri && photoUri !== existing?.avatarUri) deleteProfilePhoto(photoUri); // unsaved earlier pick
    setPhotoUri(res.uri);
    haptics.success();
  }

  function save() {
    const p = getProfile();
    if (p) {
      if (p.avatarUri && p.avatarUri !== photoUri) deleteProfilePhoto(p.avatarUri);
      // A new or removed photo: forget the cloud copy, so the next Sync uploads the new one
      const photoChanged = (p.avatarUri ?? null) !== photoUri;
      updateProfile(p.id, { username, nameTheme: theme, avatarId, avatarUri: photoUri, ...(photoChanged ? { avatarPath: null } : {}) });
    } else {
      createProfile({ username, nameTheme: theme, avatarId, avatarUri: photoUri });
    }
    if (editing) router.back();
    else router.replace(p?.onboardedAt ? '/(tabs)' : '/onboarding');
  }

  return (
    <Screen>
      <View className="gap-1 pt-2">
        <Text variant="overline" tone="primary">
          {editing ? 'Your player' : 'Welcome'}
        </Text>
        <Text variant="display">{editing ? 'Change your player' : 'Meet your player'}</Text>
        <Text tone="muted">No sign-up, no password. Roll the dice until you like your name.</Text>
      </View>

      <Animated.View entering={reduced ? undefined : FlipInEasyX.delay(150).springify().damping(14)}>
        <Card className="items-center gap-4 py-7">
          <PressableScale accessibilityLabel="Change avatar" onPress={() => (haptics.tap(), setPickerOpen(true))}>
            <Animated.View key={photoUri ?? avatarId} entering={reduced ? undefined : ZoomIn.springify().damping(12)}>
              <Avatar avatarId={avatarId} photoUri={photoUri} size={148} ring={theme} />
            </Animated.View>
            <View
              className="absolute bottom-1 right-1 h-10 w-10 items-center justify-center rounded-full border-2 border-surface"
              style={{ backgroundColor: RING[theme] }}>
              <PencilSimpleIcon color="#FFFFFF" size={18} weight="bold" />
            </View>
          </PressableScale>

          <View className="w-full flex-row items-center justify-center gap-3">
            <Text variant="h1" numberOfLines={1} adjustsFontSizeToFit className="shrink" tabular>
              {username}
            </Text>
            <PressableScale accessibilityLabel="Roll a new name" disabled={rolling} onPress={() => roll()}>
              <Animated.View style={diceStyle}>
                <View className="h-12 w-12 items-center justify-center rounded-full bg-primary">
                  <DiceFiveIcon color={c.onPrimary} size={26} weight="fill" />
                </View>
              </Animated.View>
            </PressableScale>
          </View>

          <View className="flex-row flex-wrap justify-center gap-2">
            {NAME_THEMES.map((t) => (
              <Chip key={t} label={THEME_LABEL[t].label} emoji={THEME_LABEL[t].emoji} selected={t === theme} onPress={() => changeTheme(t)} />
            ))}
          </View>
        </Card>
      </Animated.View>

      <Animated.View entering={reduced ? undefined : FadeIn.delay(450)} style={{ gap: 12 }}>
        <Button label={editing ? 'Save' : "Let's go"} fullWidth strong disabled={rolling} onPress={save} />
        <Text variant="caption" tone="muted" className="text-center">
          Your data stays on this phone. You can change your player any time in Profile.
        </Text>
        {!editing && syncConfigured && (
          <Button label="Moving from another phone?" variant="ghost" fullWidth onPress={() => router.push('/transfer/receive')} />
        )}
      </Animated.View>

      <AvatarPicker
        key={theme}
        open={pickerOpen}
        theme={theme}
        selected={photoUri ? null : avatarId}
        onClose={() => setPickerOpen(false)}
        onPick={chooseAvatar}
        onPhoto={choosePhoto}
      />
    </Screen>
  );
}

function AvatarPicker({
  open,
  theme,
  selected,
  onClose,
  onPick,
  onPhoto,
}: {
  open: boolean;
  theme: NameTheme;
  selected: string | null;
  onClose: () => void;
  onPick: (id: string) => void;
  onPhoto: (source: 'library' | 'camera') => void;
}) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<NameTheme>(theme); // parent passes key={theme}, so this resets on theme change

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" className="flex-1 bg-black/40" onPress={onClose} />
      <View className="max-h-[78%] rounded-t-[28px] bg-surface" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="items-center pt-3">
          <View className="h-1.5 w-10 rounded-full bg-border" />
        </View>
        <View className="gap-3 px-5 pt-3">
          <Text variant="h2">Choose your avatar</Text>
          <View className="flex-row gap-2">
            <Button label="My photo" size="sm" variant="secondary" icon={<ImageIcon color={c.primary} size={18} />} onPress={() => onPhoto('library')} />
            <Button label="Take photo" size="sm" variant="secondary" icon={<CameraIcon color={c.primary} size={18} />} onPress={() => onPhoto('camera')} />
          </View>
          <View className="flex-row gap-2">
            {NAME_THEMES.map((t) => (
              <Chip key={t} label={THEME_LABEL[t].label} emoji={THEME_LABEL[t].emoji} selected={t === tab} onPress={() => setTab(t)} />
            ))}
          </View>
        </View>
        <ScrollView contentContainerClassName="flex-row flex-wrap justify-between gap-y-4 px-5 pb-4 pt-4">
          {Array.from({ length: AVATARS_PER_THEME }, (_, k) => avatarIdFor(tab, k + 1)).map((id) => (
            <PressableScale
              key={id}
              accessibilityLabel={`Avatar ${id}`}
              onPress={() => {
                haptics.tick();
                playSound('pop');
                onPick(id);
              }}>
              <View className="w-[76px] items-center">
                <Avatar avatarId={id} size={72} ring={id === selected ? tab : null} />
              </View>
            </PressableScale>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}
