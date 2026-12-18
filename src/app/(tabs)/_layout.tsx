import { Tabs } from 'expo-router';
import { ChartLineUpIcon, ClockCounterClockwiseIcon, HouseIcon, PersonSimpleWalkIcon, UserCircleIcon } from 'phosphor-react-native';
import { useEffect, type ComponentType } from 'react';
import type { ColorValue } from 'react-native';

import { BadgeCelebration } from '@/features/badges/badge-views';
import { useBadgeSync } from '@/features/badges/check';
import { useStepSync } from '@/features/health/step-sync';
import { useReminderSync } from '@/features/reminders/reminders';
import { loadUnitsFromProfile } from '@/features/settings/units';
import { useWalkSync } from '@/features/tracking/walk';
import { usePalette } from '@/theme/use-palette';

type IconProps = { color: string; size: number; weight: 'duotone' | 'regular' };
const icon = (Icon: ComponentType<IconProps>) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon color={String(color)} size={24} weight={focused ? 'duotone' : 'regular'} />;
  };

export default function TabsLayout() {
  const c = usePalette();
  useStepSync(); // reads steps from Apple Health / Health Connect while the app is open
  useWalkSync(); // mirrors a walk being recorded (also one still running after the app was closed)
  useReminderSync(); // keeps water / walk / weigh-in reminders scheduled
  useBadgeSync(); // awards badges when walks, steps, water or weight change
  useEffect(loadUnitsFromProfile, []); // the profile row is the source of truth for units
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.primary,
          tabBarInactiveTintColor: c.muted,
          tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        }}>
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon(HouseIcon) }} />
        <Tabs.Screen name="activity" options={{ title: 'Activity', tabBarIcon: icon(PersonSimpleWalkIcon) }} />
        <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon(ClockCounterClockwiseIcon) }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon(ChartLineUpIcon) }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon(UserCircleIcon) }} />
      </Tabs>
      <BadgeCelebration />
    </>
  );
}
