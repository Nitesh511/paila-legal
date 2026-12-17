import { useLocalSearchParams } from 'expo-router';

import { PlaceholderScreen } from '@/components/ui/placeholder-screen';

export default function WalkDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title={`Walk ${id}`}
      step="Step 12 · Walk detail"
      description="Route map, splits, elevation and (later) the 3D replay."
      links={[{ label: 'Back to history', href: '/history' }]}
    />
  );
}
