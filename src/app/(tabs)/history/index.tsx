import { PlaceholderScreen } from '@/components/ui/placeholder-screen';

export default function HistoryScreen() {
  return (
    <PlaceholderScreen
      title="History"
      step="Step 12 · Walk history"
      description="Your walks with route thumbnails."
      links={[{ label: 'Open a sample walk', href: '/history/sample' }]}
    />
  );
}
