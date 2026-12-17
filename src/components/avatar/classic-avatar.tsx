import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { at, svgId } from './shared';

/** Friendly animal faces for the Classic (normal) theme. 6 animals × 4 colour sets = 24. */
const ANIMALS = ['cat', 'bear', 'fox', 'panda', 'frog', 'rabbit'] as const;
const BG = ['#CCFBF1', '#FEF3C7', '#E0F2FE', '#FCE7F3'] as const;
const FUR: Record<(typeof ANIMALS)[number], readonly string[]> = {
  cat: ['#F59E0B', '#9CA3AF', '#1F2937', '#FDE68A'],
  bear: ['#92400E', '#B45309', '#78350F', '#D6A77A'],
  fox: ['#EA580C', '#F97316', '#C2410C', '#FB923C'],
  panda: ['#FFFFFF', '#F8FAFC', '#FFFFFF', '#F1F5F9'],
  frog: ['#22C55E', '#4ADE80', '#16A34A', '#84CC16'],
  rabbit: ['#F5F5F4', '#E7E5E4', '#D6D3D1', '#FBCFE8'],
};

function Eyes({ y = 50, color = '#111827', gap = 10 }: { y?: number; color?: string; gap?: number }) {
  return (
    <G>
      <Circle cx={50 - gap} cy={y} r={3.4} fill={color} />
      <Circle cx={50 + gap} cy={y} r={3.4} fill={color} />
      <Circle cx={50 - gap - 1} cy={y - 1.2} r={1.1} fill="#FFFFFF" />
      <Circle cx={50 + gap - 1} cy={y - 1.2} r={1.1} fill="#FFFFFF" />
    </G>
  );
}

export function ClassicAvatar({ index, size }: { index: number; size: number }) {
  const id = svgId(useId());
  const i = index - 1;
  const animal = ANIMALS[i % ANIMALS.length];
  const variant = Math.floor(i / ANIMALS.length) % 4;
  const fur = FUR[animal][variant];
  const bg = at(BG, i, 1, variant);

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`c${id}`}>
          <Circle cx={50} cy={50} r={50} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#c${id})`}>
        <Rect width={100} height={100} fill={bg} />
        {animal === 'cat' && (
          <G>
            <Path d="M24 40 L28 14 L44 30 Z M76 40 L72 14 L56 30 Z" fill={fur} />
            <Path d="M29 34 L30 21 L39 30 Z M71 34 L70 21 L61 30 Z" fill="#F9A8D4" />
            <Circle cx={50} cy={54} r={28} fill={fur} />
            <Eyes y={50} color={variant === 2 ? '#FACC15' : '#111827'} />
            <Path d="M47 58 L53 58 L50 61 Z" fill="#F472B6" />
            <Path d="M50 61 Q46 65 43 63 M50 61 Q54 65 57 63" stroke="#374151" strokeWidth={1.4} fill="none" strokeLinecap="round" />
            <Path d="M30 56 L20 54 M30 60 L20 62 M70 56 L80 54 M70 60 L80 62" stroke="#374151" strokeWidth={1.1} strokeLinecap="round" />
          </G>
        )}
        {animal === 'bear' && (
          <G>
            <Circle cx={28} cy={30} r={11} fill={fur} />
            <Circle cx={72} cy={30} r={11} fill={fur} />
            <Circle cx={28} cy={30} r={5.5} fill="#FBBF77" />
            <Circle cx={72} cy={30} r={5.5} fill="#FBBF77" />
            <Circle cx={50} cy={55} r={29} fill={fur} />
            <Ellipse cx={50} cy={63} rx={13} ry={10} fill="#FBD5A5" />
            <Eyes y={50} gap={11} />
            <Ellipse cx={50} cy={59} rx={4.5} ry={3.2} fill="#1F2937" />
            <Path d="M50 62 L50 66 M46 67 Q50 70 54 67" stroke="#1F2937" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </G>
        )}
        {animal === 'fox' && (
          <G>
            <Path d="M22 44 L26 12 L44 32 Z M78 44 L74 12 L56 32 Z" fill={fur} />
            <Path d="M27 36 L28 21 L37 31 Z M73 36 L72 21 L63 31 Z" fill="#1F2937" />
            <Path d="M20 42 C22 30 78 30 80 42 C80 60 62 80 50 80 C38 80 20 60 20 42 Z" fill={fur} />
            <Path d="M20 46 C30 50 40 58 50 80 C60 58 70 50 80 46 C78 64 62 82 50 82 C38 82 22 64 20 46 Z" fill="#FFFFFF" />
            <Eyes y={49} gap={12} />
            <Ellipse cx={50} cy={70} rx={4} ry={3} fill="#1F2937" />
          </G>
        )}
        {animal === 'panda' && (
          <G>
            <Circle cx={28} cy={30} r={10} fill="#1F2937" />
            <Circle cx={72} cy={30} r={10} fill="#1F2937" />
            <Circle cx={50} cy={55} r={29} fill={fur} stroke="#E5E7EB" strokeWidth={1} />
            <Ellipse cx={39} cy={52} rx={7} ry={9} fill="#1F2937" transform="rotate(-20 39 52)" />
            <Ellipse cx={61} cy={52} rx={7} ry={9} fill="#1F2937" transform="rotate(20 61 52)" />
            <Eyes y={52} gap={11} color="#FFFFFF" />
            <Circle cx={39} cy={52} r={1.8} fill="#111827" />
            <Circle cx={61} cy={52} r={1.8} fill="#111827" />
            <Ellipse cx={50} cy={64} rx={4} ry={3} fill="#1F2937" />
            <Path d="M46 69 Q50 72 54 69" stroke="#1F2937" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </G>
        )}
        {animal === 'frog' && (
          <G>
            <Circle cx={34} cy={36} r={12} fill={fur} />
            <Circle cx={66} cy={36} r={12} fill={fur} />
            <Ellipse cx={50} cy={60} rx={34} ry={24} fill={fur} />
            <Circle cx={34} cy={36} r={7} fill="#FFFFFF" />
            <Circle cx={66} cy={36} r={7} fill="#FFFFFF" />
            <Circle cx={35} cy={37} r={3.6} fill="#111827" />
            <Circle cx={67} cy={37} r={3.6} fill="#111827" />
            <Path d="M30 64 Q50 78 70 64" stroke="#14532D" strokeWidth={2.2} fill="none" strokeLinecap="round" />
            <Ellipse cx={26} cy={62} rx={4} ry={2.4} fill="#F472B6" opacity={0.5} />
            <Ellipse cx={74} cy={62} rx={4} ry={2.4} fill="#F472B6" opacity={0.5} />
          </G>
        )}
        {animal === 'rabbit' && (
          <G>
            <Ellipse cx={38} cy={22} rx={7} ry={20} fill={fur} stroke="#D6D3D1" strokeWidth={1} />
            <Ellipse cx={62} cy={22} rx={7} ry={20} fill={fur} stroke="#D6D3D1" strokeWidth={1} />
            <Ellipse cx={38} cy={24} rx={3.5} ry={14} fill="#F9A8D4" />
            <Ellipse cx={62} cy={24} rx={3.5} ry={14} fill="#F9A8D4" />
            <Circle cx={50} cy={60} r={26} fill={fur} stroke="#D6D3D1" strokeWidth={1} />
            <Eyes y={56} gap={10} />
            <Path d="M47 64 L53 64 L50 67 Z" fill="#F472B6" />
            <Path d="M50 67 L50 70 M46 71 Q50 74 54 71" stroke="#57534E" strokeWidth={1.3} fill="none" strokeLinecap="round" />
          </G>
        )}
      </G>
    </Svg>
  );
}
