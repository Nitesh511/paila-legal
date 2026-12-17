import {
  BarbellIcon,
  CarrotIcon,
  CloudArrowUpIcon,
  DropIcon,
  FireIcon,
  FootprintsIcon,
  HeartbeatIcon,
  LockKeyIcon,
  MoonIcon,
  ShieldCheckIcon,
  SneakerMoveIcon,
} from 'phosphor-react-native';
import type { ComponentType, ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { Avatar } from '@/components/avatar/avatar';
import { Text } from '@/components/ui';
import { palette } from '@/theme/tokens';

import { Float, pageProgress, ParallaxLayer, Pulse } from './parallax';

/** The intro is always dark (PDF section 14). */
export const D = palette.dark;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export type ArtProps = { scrollX: SharedValue<number>; index: number; width: number; size: number };

type IconC = ComponentType<{ color?: string; size?: number; weight?: 'duotone' | 'fill' | 'regular' | 'bold' }>;

function Glow({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Defs>
        <RadialGradient id={`g${color.slice(1)}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.35} />
          <Stop offset="0.6" stopColor={color} stopOpacity={0.08} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#g${color.slice(1)})`} />
    </Svg>
  );
}

function Bubble({ Icon, color, size = 56 }: { Icon: IconC; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: D.surface,
        borderWidth: 1,
        borderColor: D.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon color={color} size={size * 0.5} weight="duotone" />
    </View>
  );
}

/** Places a floating, parallax bubble at (x, y) as fractions of the stage. */
function Orbit({ a, x, y, speed, delay, children }: { a: ArtProps; x: number; y: number; speed: number; delay: number; children: ReactNode }) {
  return (
    <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={speed} style={{ position: 'absolute', left: a.size * x - 28, top: a.size * y - 28 }}>
      <Float delay={delay} amplitude={5 + speed * 6}>
        {children}
      </Float>
    </ParallaxLayer>
  );
}

function Stage({ size, children }: { size: number; children: ReactNode }) {
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

/** 1 · Health is Wealth: beating heart with healthy-life bubbles orbiting. */
export function HealthArt(a: ArtProps) {
  const core = a.size * 0.46;
  return (
    <Stage size={a.size}>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.1} style={{ position: 'absolute' }}>
        <Glow size={a.size} color={D.primary} />
      </ParallaxLayer>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.2}>
        <Pulse to={1.07} duration={1000}>
          <View
            style={{
              width: core,
              height: core,
              borderRadius: core / 2,
              backgroundColor: D.surface,
              borderWidth: 2,
              borderColor: D.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <HeartbeatIcon color={D.primary} size={core * 0.52} weight="duotone" />
          </View>
        </Pulse>
      </ParallaxLayer>
      <Orbit a={a} x={0.16} y={0.24} speed={0.45} delay={0}>
        <Bubble Icon={CarrotIcon} color={D.energy} />
      </Orbit>
      <Orbit a={a} x={0.84} y={0.2} speed={0.7} delay={300}>
        <Bubble Icon={DropIcon} color={D.water} />
      </Orbit>
      <Orbit a={a} x={0.88} y={0.72} speed={0.55} delay={600}>
        <Bubble Icon={SneakerMoveIcon} color={D.primary} />
      </Orbit>
      <Orbit a={a} x={0.14} y={0.76} speed={0.8} delay={900}>
        <Bubble Icon={MoonIcon} color={D.weight} />
      </Orbit>
      <Orbit a={a} x={0.5} y={0.06} speed={0.35} delay={450}>
        <Bubble Icon={BarbellIcon} color={D.warning} size={48} />
      </Orbit>
    </Stage>
  );
}

/** 2 · Every Step Counts: the step ring fills as the page slides in. */
export function StepsArt(a: ArtProps) {
  const ring = a.size * 0.72;
  const stroke = ring * 0.085;
  const r = (ring - stroke) / 2;
  const C = 2 * Math.PI * r;
  const ringProps = useAnimatedProps(() => {
    const p = pageProgress(a.scrollX.get(), a.index, a.width);
    const fill = interpolate(p, [-1, -0.05], [0.05, 0.84], Extrapolation.CLAMP);
    return { strokeDashoffset: C * (1 - fill) };
  });
  return (
    <Stage size={a.size}>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.1} style={{ position: 'absolute' }}>
        <Glow size={a.size} color={D.primary} />
      </ParallaxLayer>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.25} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={ring} height={ring}>
          <Circle cx={ring / 2} cy={ring / 2} r={r} stroke={D.surface2} strokeWidth={stroke} fill="none" />
          <G rotation={-90} origin={`${ring / 2}, ${ring / 2}`}>
            <AnimatedCircle
              cx={ring / 2}
              cy={ring / 2}
              r={r}
              stroke={D.primary}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${C} ${C}`}
              animatedProps={ringProps}
            />
          </G>
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center' }}>
          <FootprintsIcon color={D.primary} size={ring * 0.18} weight="duotone" />
          <Text variant="h1" color={D.text} tabular>
            8,432
          </Text>
          <Text variant="caption" color={D.muted}>
            steps today
          </Text>
        </View>
      </ParallaxLayer>
      <Orbit a={a} x={0.12} y={0.82} speed={0.7} delay={200}>
        <Bubble Icon={SneakerMoveIcon} color={D.primary} size={50} />
      </Orbit>
      <Orbit a={a} x={0.88} y={0.16} speed={0.5} delay={700}>
        <Bubble Icon={FootprintsIcon} color={D.success} size={50} />
      </Orbit>
    </Stage>
  );
}

/** 3 · Burn Fat, Build Life: flickering flame and a weight line that draws downwards. */
export function BurnArt(a: ArtProps) {
  const w = a.size * 0.86;
  const h = a.size * 0.34;
  const d = `M 8 ${h * 0.2} C ${w * 0.25} ${h * 0.15}, ${w * 0.35} ${h * 0.55}, ${w * 0.55} ${h * 0.55} S ${w * 0.8} ${h * 0.85}, ${w - 8} ${h * 0.86}`;
  const len = w * 1.25; // generous path-length estimate for the dash trick
  const lineProps = useAnimatedProps(() => {
    const p = pageProgress(a.scrollX.get(), a.index, a.width);
    const t = interpolate(p, [-1, -0.05], [0, 1], Extrapolation.CLAMP);
    return { strokeDashoffset: len * (1 - t) };
  });
  return (
    <Stage size={a.size}>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.1} style={{ position: 'absolute' }}>
        <Glow size={a.size} color={D.energy} />
      </ParallaxLayer>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.2} style={{ position: 'absolute', top: a.size * 0.06 }}>
        <Pulse to={1.1} duration={700}>
          <FireIcon color={D.energy} size={a.size * 0.42} weight="duotone" />
        </Pulse>
      </ParallaxLayer>
      <ParallaxLayer
        scrollX={a.scrollX}
        index={a.index}
        width={a.width}
        speed={0.45}
        style={{
          position: 'absolute',
          bottom: a.size * 0.06,
          width: w,
          padding: 12,
          borderRadius: 20,
          backgroundColor: D.surface,
          borderWidth: 1,
          borderColor: D.border,
        }}>
        <Svg width={w - 24} height={h}>
          <AnimatedPath d={d} stroke={D.weight} strokeWidth={4} strokeLinecap="round" fill="none" strokeDasharray={`${len} ${len}`} animatedProps={lineProps} />
        </Svg>
      </ParallaxLayer>
      <Orbit a={a} x={0.8} y={0.54} speed={0.75} delay={300}>
        <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: D.weight }}>
          <Text variant="label" color="#FFFFFF">
            −8 kg
          </Text>
        </View>
      </Orbit>
    </Stage>
  );
}

/** 4 · Your data stays yours: your player on your phone, with optional cloud sync. */
export function PrivacyArt(a: ArtProps) {
  const phoneW = a.size * 0.46;
  const phoneH = phoneW * 1.75;
  return (
    <Stage size={a.size}>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.1} style={{ position: 'absolute' }}>
        <Glow size={a.size} color={D.water} />
      </ParallaxLayer>
      <ParallaxLayer scrollX={a.scrollX} index={a.index} width={a.width} speed={0.25}>
        <View
          style={{
            width: phoneW,
            height: phoneH,
            borderRadius: phoneW * 0.16,
            borderWidth: 3,
            borderColor: D.muted,
            backgroundColor: D.surface,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}>
          <View style={{ position: 'absolute', top: 10, width: phoneW * 0.3, height: 6, borderRadius: 3, backgroundColor: D.border }} />
          <Avatar avatarId="football_02" size={phoneW * 0.52} ring="football" />
          <Text variant="label" color={D.text}>
            Messi_10
          </Text>
          <ShieldCheckIcon color={D.success} size={phoneW * 0.22} weight="duotone" />
        </View>
      </ParallaxLayer>
      <Orbit a={a} x={0.85} y={0.2} speed={0.6} delay={0}>
        <Bubble Icon={CloudArrowUpIcon} color={D.water} />
      </Orbit>
      <Orbit a={a} x={0.15} y={0.7} speed={0.75} delay={500}>
        <Bubble Icon={LockKeyIcon} color={D.primary} />
      </Orbit>
    </Stage>
  );
}
