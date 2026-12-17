import { Redirect } from 'expo-router';

import { hasSeenIntro } from '@/features/intro/seen';
import { getProfile } from '@/lib/db';

/**
 * Entry point, decided from the local database:
 *   no guest profile        -> intro story (once), then "Meet your player"
 *   profile, no plan saved  -> /onboarding
 *   otherwise               -> Home tab
 */
export default function Index() {
  const profile = getProfile();
  if (!profile) return <Redirect href={hasSeenIntro() ? '/welcome' : '/intro'} />;
  if (!profile.onboardedAt) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}
