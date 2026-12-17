import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';

import { ANIME_SKIN, svgId } from './shared';

/** Original anime-style character drawn for this app – not official character art (PDF 13.3). */
const BG = ['#FCE7F3', '#E0E7FF', '#DCFCE7', '#FEF3C7', '#EDE9FE', '#CFFAFE'] as const;
const HAIR = ['#F28C28', '#3B6FD8', '#F06292', '#22223B', '#E8E8F0', '#7E57C2', '#D84343', '#2E9D5B', '#F2C94C'] as const;
const EYES = ['#2563EB', '#DC2626', '#059669', '#7C3AED', '#D97706', '#0891B2'] as const;
const SHIRT = ['#1F2937', '#F97316', '#2563EB', '#DB2777', '#FFFFFF', '#16A34A'] as const;

export function AnimeAvatar({ index, size }: { index: number; size: number }) {
  const id = svgId(useId());
  const i = index - 1;
  // Mix row and column of the 6×4 grid so every avatar is a different combination.
  const col = i % 6;
  const row = Math.floor(i / 6);
  const style = (col + row) % 6; // 0 spiky, 1 bangs, 2 long, 3 buns, 4 headband, 5 side-swept
  const hair = HAIR[(col * 2 + row * 5) % HAIR.length];
  const eye = EYES[(col + row * 2) % EYES.length];
  const skin = ANIME_SKIN[(col + row) % ANIME_SKIN.length];
  const shirt = SHIRT[(col * 5 + row * 3 + 3) % SHIRT.length];
  const bg = BG[(col * 2 + row) % BG.length];
  const blush = (col + row) % 3 !== 1;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`c${id}`}>
          <Circle cx={50} cy={50} r={50} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#c${id})`}>
        <Rect width={100} height={100} fill={bg} />
        {/* sparkles */}
        <Path d="M18 22 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#FFFFFF" opacity={0.8} />
        <Path d="M82 70 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5 Z" fill="#FFFFFF" opacity={0.7} />
        {/* long hair behind */}
        {(style === 2 || style === 3) && <Path d="M29 46 C26 74 34 88 38 92 L62 92 C66 88 74 74 71 46 Z" fill={hair} />}
        {/* body */}
        <Path d="M16 104 C18 84 32 74 50 74 C68 74 82 84 84 104 Z" fill={shirt} />
        <Path d="M42 74 L50 84 L58 74" fill={skin} />
        <Rect x={45} y={62} width={10} height={14} rx={4} fill={skin} />
        {/* head */}
        <Path d="M31 46 C31 28 69 28 69 46 C69 60 60 70 50 70 C40 70 31 60 31 46 Z" fill={skin} />
        {/* eyes: big, with highlights */}
        {[41, 59].map((x) => (
          <G key={x}>
            <Ellipse cx={x} cy={51} rx={5.2} ry={6.8} fill="#FFFFFF" />
            <Ellipse cx={x} cy={52} rx={4.4} ry={5.8} fill={eye} />
            <Ellipse cx={x} cy={53} rx={2.4} ry={3.4} fill="#111827" />
            <Circle cx={x - 1.8} cy={49} r={1.7} fill="#FFFFFF" />
            <Circle cx={x + 1.6} cy={55} r={0.8} fill="#FFFFFF" />
            <Path d={`M${x - 5.6} 45.5 Q${x} 42.5 ${x + 5.6} 45.5`} stroke="#1F2937" strokeWidth={1.6} strokeLinecap="round" fill="none" />
          </G>
        ))}
        {blush && (
          <G fill="#F472B6" opacity={0.45}>
            <Ellipse cx={36} cy={60} rx={4} ry={2} />
            <Ellipse cx={64} cy={60} rx={4} ry={2} />
          </G>
        )}
        <Path d={i % 2 ? 'M47 63 Q50 65.5 53 63' : 'M48 63.5 L52 63.5'} stroke="#9F1239" strokeWidth={1.4} strokeLinecap="round" fill="none" />
        {/* hair front */}
        {style === 0 && (
          <Polygon points="28,48 26,30 33,33 31,18 40,26 44,12 50,24 57,11 60,25 69,17 67,33 74,30 72,48 66,38 60,42 56,34 50,41 44,34 40,42 34,38" fill={hair} />
        )}
        {style === 1 && <Path d="M29 46 C27 24 73 24 71 46 L66 40 L62 46 L57 37 L52 45 L47 37 L42 45 L38 38 L34 46 Z" fill={hair} />}
        {style === 2 && <Path d="M29 50 C26 22 74 22 71 50 C66 40 60 36 50 36 C44 36 38 34 34 40 Z" fill={hair} />}
        {style === 3 && (
          <G fill={hair}>
            <Circle cx={30} cy={27} r={9} />
            <Circle cx={70} cy={27} r={9} />
            <Path d="M29 46 C27 24 73 24 71 46 C66 37 58 34 50 38 C42 34 34 37 29 46 Z" />
          </G>
        )}
        {style === 4 && (
          <G>
            <Polygon points="29,44 28,26 36,30 38,16 46,26 52,13 57,25 65,17 64,30 72,27 71,44 64,36 36,36" fill={hair} />
            <Rect x={30} y={33} width={40} height={6} rx={2} fill="#475569" />
            <Rect x={42} y={33.8} width={16} height={4.4} rx={1} fill="#CBD5E1" />
          </G>
        )}
        {style === 5 && <Path d="M28 48 C25 22 72 18 72 42 C64 36 56 34 44 44 C42 38 36 38 28 48 Z" fill={hair} />}
      </G>
    </Svg>
  );
}
