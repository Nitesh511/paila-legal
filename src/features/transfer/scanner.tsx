import { requireOptionalNativeModule } from 'expo';
import { CameraIcon } from 'phosphor-react-native';
import { useRef } from 'react';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

type CameraModule = typeof import('expo-camera');

// Native module: loaded only when this app build has it (older dev builds do not), so the screen
// still works there with typing the code.
const Camera: CameraModule | null = requireOptionalNativeModule('ExpoCamera')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('expo-camera') as CameraModule)
  : null;

export const scannerAvailable = Camera != null;

/** Live camera that reports the first QR code it reads. */
export function QrScanner({ onCode, size = 260 }: { onCode: (data: string) => void; size?: number }) {
  if (!Camera) return null;
  return <Scanner camera={Camera} onCode={onCode} size={size} />;
}

function Scanner({ camera, onCode, size }: { camera: CameraModule; onCode: (data: string) => void; size: number }) {
  const c = usePalette();
  const [perm, request] = camera.useCameraPermissions();
  const last = useRef('');

  if (!perm) return <View style={{ width: size, height: size }} />;
  if (!perm.granted) {
    return (
      <View className="items-center justify-center gap-3 rounded-3xl bg-surface-2 p-6" style={{ width: size, height: size }}>
        <CameraIcon color={c.primary} size={40} weight="duotone" />
        <Text tone="muted" className="text-center">
          {perm.canAskAgain ? 'Allow the camera to scan the code on your old phone.' : 'Camera access is off. Allow it in Settings, or type the code below.'}
        </Text>
        {perm.canAskAgain && <Button label="Allow camera" size="sm" onPress={request} />}
      </View>
    );
  }
  return (
    <View className="overflow-hidden rounded-3xl" style={{ width: size, height: size }}>
      <camera.CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (data === last.current) return; // the same code is reported many times a second
          last.current = data;
          onCode(data);
        }}
      />
      <View pointerEvents="none" className="absolute inset-8 rounded-2xl border-2 border-white/80" />
    </View>
  );
}
