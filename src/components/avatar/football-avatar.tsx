import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { SKIN, svgId } from './shared';

/** Original illustrated footballer: plain kit with a number, no real faces or club crests (PDF 13.3). */
const BG = ['#1F8F4E', '#16794A', '#2E9E5B', '#13633F'] as const;
const HAIR = ['#1F1A17', '#3B2A1E', '#6B4423', '#C49A5A', '#E3C27A', '#2B2B2B'] as const;
// [shirt, trim/number] – generic colour pairs, not copies of club kits
const KITS = [
  ['#E63946', '#FFFFFF'], ['#1D4ED8', '#FFFFFF'], ['#FACC15', '#1E3A8A'], ['#FFFFFF', '#111827'],
  ['#111827', '#F59E0B'], ['#7C3AED', '#FDE68A'], ['#0EA5E9', '#0F172A'], ['#F97316', '#FFFFFF'],
] as const;
const PATTERN = ['solid', 'stripes', 'sash', 'hoops'] as const;

export function FootballAvatar({ index, size }: { index: number; size: number }) {
  const id = svgId(useId());
  const i = index - 1;
  // Mix row and column of the 6×4 grid so no attribute repeats down a column.
  const col = i % 6;
  const row = Math.floor(i / 6);
  const skin = SKIN[(col * 5 + row * 2 + 1) % SKIN.length];
  const hair = HAIR[(col * 7 + row * 3 + 2) % HAIR.length];
  const [shirt, trim] = KITS[(col * 3 + row) % KITS.length];
  const pattern = PATTERN[(col + 2 * row) % PATTERN.length];
  const hairStyle = (col + row) % 6;
  const number = ((i * 7) % 23) + 2;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`c${id}`}>
          <Circle cx={50} cy={50} r={50} />
        </ClipPath>
        <ClipPath id={`s${id}`}>
          <Path d="M12 102 C14 80 30 71 50 71 C70 71 86 80 88 102 Z" />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#c${id})`}>
        <Rect width={100} height={100} fill={BG[(col + row) % BG.length]} />
        {/* pitch lines */}
        <Circle cx={50} cy={108} r={34} stroke="#FFFFFF" strokeOpacity={0.15} strokeWidth={1.5} fill="none" />
        <Rect x={0} y={58} width={100} height={1.2} fill="#FFFFFF" opacity={0.12} />
        {/* shirt */}
        <Path d="M12 102 C14 80 30 71 50 71 C70 71 86 80 88 102 Z" fill={shirt} />
        <G clipPath={`url(#s${id})`}>
          {pattern === 'stripes' && [22, 38, 54, 70].map((x) => <Rect key={x} x={x} y={68} width={8} height={40} fill={trim} opacity={0.85} />)}
          {pattern === 'sash' && <Polygon points="20,72 32,72 84,104 72,104" fill={trim} opacity={0.9} />}
          {pattern === 'hoops' && [76, 88].map((y) => <Rect key={y} x={0} y={y} width={100} height={6} fill={trim} opacity={0.85} />)}
        </G>
        <Path d="M41 71 L50 80 L59 71" stroke={trim} strokeWidth={3} fill="none" strokeLinejoin="round" />
        <SvgText x={50} y={94} fontSize={12} fontWeight="bold" fill={pattern === 'solid' ? trim : '#111827'} textAnchor="middle">
          {number}
        </SvgText>
        {/* neck + head */}
        <Rect x={44} y={58} width={12} height={15} rx={4} fill={skin} />
        <Rect x={44} y={66} width={12} height={4} fill="#000" opacity={0.08} />
        <Circle cx={32.5} cy={46} r={4.5} fill={skin} />
        <Circle cx={67.5} cy={46} r={4.5} fill={skin} />
        <Ellipse cx={50} cy={44} rx={17.5} ry={19.5} fill={skin} />
        {/* face */}
        <Ellipse cx={43} cy={46} rx={2.2} ry={2.6} fill="#1F2937" />
        <Ellipse cx={57} cy={46} rx={2.2} ry={2.6} fill="#1F2937" />
        <Path d="M39.5 40.5 Q43 38.8 46.5 40.5 M53.5 40.5 Q57 38.8 60.5 40.5" stroke={hair} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        <Path d="M43.5 54 Q50 59 56.5 54" stroke="#7A3E2B" strokeWidth={1.8} strokeLinecap="round" fill="none" />
        {/* hair */}
        {hairStyle === 0 && <Path d="M32 42 C31 22 69 22 68 42 C63 33 37 33 32 42 Z" fill={hair} />}
        {hairStyle === 1 && <Path d="M33.5 39 C35 27 65 27 66.5 39 C60 34 40 34 33.5 39 Z" fill={hair} opacity={0.75} />}
        {hairStyle === 2 && (
          <G fill={hair}>
            {[[35, 35], [41, 29], [50, 26.5], [59, 29], [65, 35], [45, 31], [55, 31]].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={7} />
            ))}
          </G>
        )}
        {hairStyle === 3 && (
          <G>
            <Path d="M33.5 39 C35 29 65 29 66.5 39 C60 35 40 35 33.5 39 Z" fill={hair} opacity={0.35} />
            <Path d="M44 36 L46 19 L54 19 L56 36 Z" fill={hair} />
          </G>
        )}
        {hairStyle === 4 && (
          <G>
            <Path d="M31 46 C29 20 71 20 69 46 L66 46 C64 33 36 33 34 46 Z" fill={hair} />
            <Rect x={32} y={33} width={36} height={4} rx={2} fill={trim} />
          </G>
        )}
        {hairStyle === 5 && <Polygon points="32,40 34,28 39,31 42,22 47,28 51,20 55,27 59,22 61,30 66,28 68,40 60,34 40,34" fill={hair} />}
      </G>
    </Svg>
  );
}
