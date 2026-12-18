import '../global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Text } from '@/components/ui';
import { useDatabaseMigrations } from '@/lib/db';
import { initNotifications } from '@/features/reminders/reminders';
import { initSounds } from '@/lib/feedback';
import { initTelemetry, useScreenTracking, withCrashReports } from '@/lib/telemetry';
import { palette } from '@/theme/tokens';
import { fontFiles } from '@/theme/typography';

SplashScreen.preventAutoHideAsync();
initTelemetry(); // crash reports as early as possible (no-op without a DSN)

export default withCrashReports(RootLayout);

function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = palette[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.background, card: c.surface, text: c.text, border: c.border, primary: c.primary },
  };

  useScreenTracking();
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const migrations = useDatabaseMigrations();
  const fontsReady = fontsLoaded || !!fontError; // on a font error, fall back to system fonts rather than block
  const ready = fontsReady && (migrations.success || !!migrations.error);

  useEffect(() => {
    initSounds();
    initNotifications();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  if (migrations.error) {
    // Should never happen in production; shows the reason instead of a blank screen.
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: c.background }}>
        <Text variant="h2">Could not open the database</Text>
        <Text tone="muted">{migrations.error.message}</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="intro" options={{ animation: 'fade' }} />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="design" options={{ presentation: 'modal' }} />
          <Stack.Screen name="dev-db" options={{ presentation: 'modal' }} />
          <Stack.Screen name="transfer/send" />
          <Stack.Screen name="transfer/receive" />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
