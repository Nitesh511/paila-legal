import { View } from 'react-native';

import { Chip } from '@/components/ui';
import { getProfile, updateProfile } from '@/lib/db';
import { useUnit, useUnits, type Units } from '@/lib/units';

/** Changes units everywhere: the store (instant, for rendering) and the profile row (synced). */
export function setUnits(units: Units) {
  useUnits.setState({ units });
  const p = getProfile();
  if (p && p.units !== units) updateProfile(p.id, { units });
}

/** The profile row is the source of truth (it syncs); bring the store in line with it at start-up. */
export function loadUnitsFromProfile() {
  const p = getProfile();
  if (p && p.units !== useUnits.getState().units) useUnits.setState({ units: p.units });
}

type Labels = { metric: string; imperial: string };

/** Two chips, e.g. "kg" / "lb" or "cm" / "ft·in". */
export function UnitToggle({ labels = { metric: 'Metric', imperial: 'Imperial' } }: { labels?: Labels }) {
  const u = useUnit();
  return (
    <View className="flex-row justify-center gap-2">
      <Chip label={labels.metric} selected={u === 'metric'} onPress={() => setUnits('metric')} />
      <Chip label={labels.imperial} selected={u === 'imperial'} onPress={() => setUnits('imperial')} />
    </View>
  );
}
