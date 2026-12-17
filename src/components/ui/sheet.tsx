import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './text';

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

/** Bottom sheet (radius 28, PDF 14.3). Tap outside or the back button to close. */
export function Sheet({ open, onClose, title, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Close" className="flex-1 bg-black/40" onPress={onClose} />
        <View className="rounded-t-[28px] bg-surface" style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="items-center pt-3">
            <View className="h-1.5 w-10 rounded-full bg-border" />
          </View>
          <View className="gap-4 px-5 pt-3">
            <Text variant="h2">{title}</Text>
            {children}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
