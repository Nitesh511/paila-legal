import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

import { usePalette } from '@/theme/use-palette';

const StyledSafeAreaView = withUniwind(SafeAreaView);

type Props = {
  children: ReactNode;
  /** Scrollable content (default) or a fixed layout. */
  scroll?: boolean;
  edges?: Edge[];
  className?: string;
  /** Pull-to-refresh (scroll screens only). */
  onRefresh?: () => void;
  refreshing?: boolean;
};

/** Screen wrapper: theme background, safe area, 20 px side padding. */
export function Screen({ children, scroll = true, edges = ['top'], className, onRefresh, refreshing = false }: Props) {
  const c = usePalette();
  return (
    <StyledSafeAreaView className="flex-1 bg-background" edges={edges}>
      {scroll ? (
        <ScrollView
          className="flex-1"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} /> : undefined}
          contentContainerClassName={`px-5 pt-4 pb-10 gap-4 ${className ?? ''}`}>
          {children}
        </ScrollView>
      ) : (
        <View className={`flex-1 px-5 pt-4 ${className ?? ''}`}>{children}</View>
      )}
    </StyledSafeAreaView>
  );
}
