import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ArrowRightIcon } from 'phosphor-react-native';
import { useRef, useState, type ComponentType } from 'react';
import { useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale, Text } from '@/components/ui';
import { BurnArt, D, HealthArt, PrivacyArt, StepsArt, type ArtProps } from '@/features/intro/art';
import { pageProgress } from '@/features/intro/parallax';
import { markIntroSeen } from '@/features/intro/seen';
import { haptics, playSound } from '@/lib/feedback';

type Page = { title: string; subtitle: string; Art: ComponentType<ArtProps>; accent: string };

const PAGES: Page[] = [
  { title: 'Health is Wealth', subtitle: 'Small healthy habits every day add up to a stronger, happier you.', Art: HealthArt, accent: D.primary },
  { title: 'Every Step Counts', subtitle: 'Your phone counts your steps all day. Track walks with GPS and watch your ring fill up.', Art: StepsArt, accent: D.primary },
  { title: 'Burn Fat, Build Life', subtitle: 'A safe, simple plan for calories, water and weight, made just for you.', Art: BurnArt, accent: D.energy },
  { title: 'No sign-up. Ever.', subtitle: 'Your data stays on your phone. Back it up to the cloud only if you want to.', Art: PrivacyArt, accent: D.water },
];

/** Intro story (PDF section 8): swipe pages with parallax, a snap whoosh and haptic, Skip always visible. */
export default function IntroScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const [page, setPage] = useState(0);
  const lastPage = useRef(0);
  const artSize = Math.min(width * 0.82, height * 0.42, 360);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.set(e.contentOffset.x);
  });

  function onSnap(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    setPage(p);
    if (p !== lastPage.current) {
      lastPage.current = p;
      haptics.tap();
      playSound('whoosh');
    }
  }

  function finish() {
    markIntroSeen();
    haptics.press();
    router.replace('/welcome');
  }

  function next() {
    if (page >= PAGES.length - 1) return finish();
    scrollRef.current?.scrollTo({ x: (page + 1) * width, animated: true });
  }

  const last = page === PAGES.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: D.background }}>
      <StatusBar style="light" />
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onSnap}>
        {PAGES.map((pg, i) => (
          <View key={pg.title} style={{ width, paddingTop: insets.top + 64, alignItems: 'center' }}>
            <pg.Art scrollX={scrollX} index={i} width={width} size={artSize} />
            <PageText scrollX={scrollX} index={i} width={width} page={pg} />
          </View>
        ))}
      </Animated.ScrollView>

      {/* Skip – always visible */}
      <View style={{ position: 'absolute', top: insets.top + 8, right: 16 }}>
        {!last && (
          <PressableScale accessibilityRole="button" accessibilityLabel="Skip intro" onPress={finish}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
              <Text variant="label" color={D.muted}>
                Skip
              </Text>
            </View>
          </PressableScale>
        )}
      </View>

      {/* Dots + next */}
      <View
        style={{
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: insets.bottom + 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {PAGES.map((pg, i) => (
            <Dot key={pg.title} scrollX={scrollX} index={i} width={width} color={pg.accent} />
          ))}
        </View>
        <PressableScale accessibilityRole="button" accessibilityLabel={last ? 'Get started' : 'Next page'} onPress={next}>
          <View
            style={{
              height: 56,
              minWidth: 56,
              paddingHorizontal: last ? 24 : 0,
              borderRadius: 28,
              backgroundColor: D.primary,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}>
            {last && (
              <Text variant="button" color={D.onPrimary}>
                Get started
              </Text>
            )}
            <ArrowRightIcon color={D.onPrimary} size={24} weight="bold" />
          </View>
        </PressableScale>
      </View>
    </View>
  );
}

function PageText({ scrollX, index, width, page }: { scrollX: SharedValue<number>; index: number; width: number; page: Page }) {
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const p = pageProgress(scrollX.get(), index, width);
    const a = Math.abs(p);
    return {
      opacity: interpolate(a, [0, 0.6], [1, 0], Extrapolation.CLAMP),
      transform: reduced
        ? []
        : [{ translateY: interpolate(a, [0, 1], [0, 28], Extrapolation.CLAMP) }, { scale: interpolate(a, [0, 1], [1, 0.92], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Animated.View style={[{ paddingHorizontal: 28, marginTop: 28, alignItems: 'center', gap: 10 }, style]}>
      <Text variant="display" color={D.text} style={{ textAlign: 'center' }}>
        {page.title}
      </Text>
      <Text color={D.muted} style={{ textAlign: 'center', maxWidth: 340 }}>
        {page.subtitle}
      </Text>
    </Animated.View>
  );
}

/** Page dot that stretches into a pill while its page is on screen. */
function Dot({ scrollX, index, width, color }: { scrollX: SharedValue<number>; index: number; width: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const a = Math.abs(pageProgress(scrollX.get(), index, width));
    return {
      width: interpolate(a, [0, 1], [26, 8], Extrapolation.CLAMP),
      opacity: interpolate(a, [0, 1], [1, 0.35], Extrapolation.CLAMP),
      backgroundColor: color,
    };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, style]} />;
}
