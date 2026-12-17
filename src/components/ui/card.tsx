import type { ReactNode } from 'react';
import { Platform, useColorScheme, View, type ViewStyle } from 'react-native';

type Props = { children: ReactNode; className?: string; style?: ViewStyle };

/** Surface card: radius 20, border, soft shadow in light mode only (PDF 14.3). */
export function Card({ children, className, style }: Props) {
  const dark = useColorScheme() === 'dark';
  const shadow: ViewStyle | undefined = dark
    ? undefined
    : Platform.select<ViewStyle>({
        ios: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } },
        android: { elevation: 2 },
        default: {},
      });
  return (
    <View className={`rounded-[20px] border border-border bg-surface p-5 ${className ?? ''}`} style={[shadow, style]}>
      {children}
    </View>
  );
}
