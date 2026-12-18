import { router } from 'expo-router';
import { WarningCircleIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { markIntroSeen } from '@/features/intro/seen';
import { StepLine, TransferHeader } from '@/features/transfer/parts';
import { QrScanner, scannerAvailable } from '@/features/transfer/scanner';
import { haptics } from '@/lib/feedback';
import { track } from '@/lib/telemetry';
import { asSyncError, formatCode, parseCode, receiveTransfer } from '@/lib/sync';
import { usePalette } from '@/theme/use-palette';

/** New phone (no player yet): scan or type the code from the old phone, then download everything. */
export default function ReceiveTransferScreen() {
  const c = usePalette();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanKey, setScanKey] = useState(0); // remount the scanner to read the same QR again

  async function move(input: string) {
    if (busy) return;
    const code = parseCode(input);
    if (!code) {
      setError('That is not a Healthy move code. It has 10 letters and numbers, like ABCDE-FGH23.');
      haptics.warning();
      return;
    }
    setTyped(formatCode(code));
    setBusy(true);
    setError(null);
    try {
      await receiveTransfer(code);
      markIntroSeen();
      track('transfer_received');
      haptics.success();
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      setError(asSyncError(e).message);
      haptics.warning();
      setScanKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <TransferHeader title="Moving from another phone?" subtitle="Bring your player, plan and history" fallback="/" />

      <Card className="gap-4">
        <StepLine n={1}>On your old phone, open Healthy → Profile → Move to a new phone.</StepLine>
        <StepLine n={2}>Tap “Make a code”, then scan it here or type it below.</StepLine>
      </Card>

      {scannerAvailable && (
        <View className="items-center">
          <QrScanner key={scanKey} onCode={move} />
        </View>
      )}

      <View className="gap-2">
        <Text variant="label" tone="muted">
          Code
        </Text>
        <TextInput
          value={typed}
          onChangeText={(t) => setTyped(t.toUpperCase())}
          placeholder="ABCDE-FGH23"
          placeholderTextColor={c.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={13}
          returnKeyType="go"
          onSubmitEditing={() => move(typed)}
          editable={!busy}
          accessibilityLabel="Move code"
          style={{
            backgroundColor: c.surface2,
            color: c.text,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 14,
            fontFamily: 'Inter_600SemiBold',
            fontSize: 22,
            letterSpacing: 3,
            textAlign: 'center',
          }}
        />
      </View>

      {error && (
        <View className="flex-row gap-3 rounded-2xl bg-surface-2 p-3">
          <WarningCircleIcon color={c.warning} size={20} weight="duotone" />
          <Text variant="caption" tone="muted" className="flex-1">
            {error}
          </Text>
        </View>
      )}

      <Button label={busy ? 'Moving your player…' : 'Move my player'} loading={busy} strong fullWidth disabled={!typed.trim()} onPress={() => move(typed)} />
    </Screen>
  );
}
