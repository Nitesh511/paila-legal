import { router } from 'expo-router';
import { CheckCircleIcon, KeyIcon, WarningCircleIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, Card, Screen, Text } from '@/components/ui';
import { deleteAllMyData } from '@/features/data/delete';
import { StepLine, TransferHeader } from '@/features/transfer/parts';
import { getSyncValue } from '@/lib/db';
import { haptics } from '@/lib/feedback';
import { track } from '@/lib/telemetry';
import { asSyncError, checkTransfer, createTransferCode, formatCode, qrValue, TRANSFER_MINUTES } from '@/lib/sync';
import { usePalette } from '@/theme/use-palette';

type Stage = { kind: 'intro' } | { kind: 'code'; code: string; expiresAt: number } | { kind: 'expired' } | { kind: 'done' };

/** Old phone: back up, show a one-time code (QR + text), wait for the new phone to use it. */
export default function SendTransferScreen() {
  const c = usePalette();
  const [stage, setStage] = useState<Stage>(() => (getSyncValue('moved_at') ? { kind: 'done' } : { kind: 'intro' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // While a code is shown: count down and ask every 3 s whether the new phone has used it
  const codeShown = stage.kind === 'code';
  const expiresAt = stage.kind === 'code' ? stage.expiresAt : 0;
  useEffect(() => {
    if (!codeShown) return;
    const clock = setInterval(() => setNow(Date.now()), 1000);
    let checking = false;
    const poll = setInterval(async () => {
      if (checking) return;
      checking = true;
      try {
        const s = await checkTransfer();
        if (s === 'claimed') {
          track('transfer_sent');
          haptics.success();
          setStage({ kind: 'done' });
        } else if (s === 'expired' || Date.now() > expiresAt) setStage({ kind: 'expired' });
      } catch {
        // offline for a moment: keep trying while the code is valid
      } finally {
        checking = false;
      }
    }, 3000);
    return () => {
      clearInterval(clock);
      clearInterval(poll);
    };
  }, [codeShown, expiresAt]);

  async function makeCode() {
    setBusy(true);
    setError(null);
    try {
      const code = await createTransferCode();
      setNow(Date.now());
      setStage({ kind: 'code', code, expiresAt: Date.now() + TRANSFER_MINUTES * 60_000 });
    } catch (e) {
      setError(asSyncError(e).message);
      haptics.warning();
    } finally {
      setBusy(false);
    }
  }

  function deleteHere() {
    Alert.alert('Delete data on this phone?', 'Your player is safe on the new phone. This removes the copy on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAllMyData();
          } catch (e) {
            Alert.alert('Nothing was deleted', e instanceof Error ? e.message : 'Please try again.');
            return;
          }
          if (router.canDismiss()) router.dismissAll();
          router.replace('/');
        },
      },
    ]);
  }

  const left = stage.kind === 'code' ? Math.max(0, stage.expiresAt - now) : 0;
  const mmss = `${Math.floor(left / 60_000)}:${String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')}`;

  return (
    <Screen>
      <TransferHeader title="Move to a new phone" subtitle="Take your player and all your data with you" fallback="/(tabs)/profile" />

      {stage.kind === 'intro' && (
        <>
          <Card className="gap-4">
            <StepLine n={1}>This phone backs up first, so nothing is left behind.</StepLine>
            <StepLine n={2}>You get a code. On the new phone, install Healthy and tap “Moving from another phone?”.</StepLine>
            <StepLine n={3}>Scan the code (or type it). Your player, plan and history appear on the new phone.</StepLine>
          </Card>
          <View className="flex-row gap-3 rounded-2xl bg-surface-2 p-3">
            <KeyIcon color={c.warning} size={20} weight="duotone" />
            <Text variant="caption" tone="muted" className="flex-1">
              The code works like a key to your data: show it only on your own phones. It works once, for {TRANSFER_MINUTES} minutes. After the move this phone stops backing up.
            </Text>
          </View>
          {error && (
            <View className="flex-row gap-3 rounded-2xl bg-surface-2 p-3">
              <WarningCircleIcon color={c.warning} size={20} weight="duotone" />
              <Text variant="caption" tone="muted" className="flex-1">
                {error}
              </Text>
            </View>
          )}
          <Button label={busy ? 'Backing up…' : 'Make a code'} loading={busy} strong fullWidth onPress={makeCode} />
        </>
      )}

      {stage.kind === 'code' && (
        <Card className="items-center gap-4">
          <View className="rounded-2xl bg-white p-4">
            <QRCode value={qrValue(stage.code)} size={220} color="#000000" backgroundColor="#FFFFFF" ecl="M" />
          </View>
          <Text variant="caption" tone="muted">
            Or type this code on the new phone
          </Text>
          <Text variant="h1" tabular selectable accessibilityLabel={`Code ${stage.code.split('').join(' ')}`}>
            {formatCode(stage.code)}
          </Text>
          <Text tone="muted" tabular>
            Works for {mmss} · waiting for the new phone…
          </Text>
        </Card>
      )}

      {stage.kind === 'expired' && (
        <Card className="items-center gap-3">
          <Text variant="h3">The code has expired</Text>
          <Text tone="muted" className="text-center">
            Codes work for {TRANSFER_MINUTES} minutes. Make a new one when the new phone is ready.
          </Text>
          <Button label="Make a new code" loading={busy} onPress={makeCode} />
        </Card>
      )}

      {stage.kind === 'done' && (
        <>
          <Card className="items-center gap-3">
            <CheckCircleIcon color={c.success} size={56} weight="duotone" />
            <Text variant="h3">Your player is on the new phone</Text>
            <Text tone="muted" className="text-center">
              This phone no longer backs up. Its copy of your data stays here until you delete it.
            </Text>
          </Card>
          <Button label="Delete data on this phone" variant="secondary" fullWidth onPress={deleteHere} />
          <Button label="Done" variant="ghost" fullWidth onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))} />
        </>
      )}
    </Screen>
  );
}
