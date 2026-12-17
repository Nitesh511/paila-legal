import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#2DD4BF', '#FF6B35', '#2F8FF0', '#7C5CF0', '#22C55E', '#F59E0B', '#F472B6'];
const COUNT = 70;
const DURATION = 2600;

type Piece = { x: number; dx: number; fall: number; rot: number; size: number; color: string; delay: number; round: boolean };

function makePieces(width: number, height: number): Piece[] {
  return Array.from({ length: COUNT }, (_, i) => ({
    x: width / 2 + (Math.random() - 0.5) * 60,
    dx: (Math.random() - 0.5) * width * 1.1,
    fall: height * (0.65 + Math.random() * 0.45),
    rot: (Math.random() - 0.5) * 1080,
    size: 6 + Math.random() * 7,
    color: COLORS[i % COLORS.length],
    delay: Math.random() * 180,
    round: Math.random() < 0.3,
  }));
}

/** One-shot confetti burst drawn with Reanimated (no Lottie file). Renders nothing with Reduce Motion. */
export function Confetti({ onDone }: { onDone?: () => void }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [pieces] = useState(() => makePieces(width, height));

  useEffect(() => {
    const t = setTimeout(() => onDone?.(), reduced ? 0 : DURATION + 300);
    return () => clearTimeout(t);
  }, [onDone, reduced]);

  if (reduced) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 }}>
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} p={p} top={height * 0.28} />
      ))}
    </View>
  );
}

function ConfettiPiece({ p, top }: { p: Piece; top: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(p.delay, withTiming(1, { duration: DURATION, easing: Easing.linear })));
  }, [p.delay, t]);
  const style = useAnimatedStyle(() => {
    const k = t.get();
    // burst up and out, then fall with "gravity"
    const up = -220 * Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - k);
    return {
      opacity: k < 0.85 ? 1 : (1 - k) / 0.15,
      transform: [
        { translateX: p.dx * (1 - (1 - k) ** 3) },
        { translateY: up + p.fall * k * k },
        { rotate: `${p.rot * k}deg` },
        { rotateX: `${p.rot * 0.6 * k}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: p.x, top, width: p.size, height: p.round ? p.size : p.size * 0.45, borderRadius: p.round ? p.size : 1.5, backgroundColor: p.color },
        style,
      ]}
    />
  );
}
