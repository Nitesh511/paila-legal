import { CalendarCheckIcon, FireIcon, FootprintsIcon, ScalesIcon, TrophyIcon } from 'phosphor-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { StepBars, StreakCalendar, WeightChart } from '@/components/charts';
import { Card, Chip, Text, type TextTone } from '@/components/ui';
import { dayDate } from '@/lib/time';
import { fmtWeight, fmtWeightChange, toWeight, useUnit, weightUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

import { projectedGoalTime, stepBars, weightTrend, type StepMap, type StepRange, type WeightPoint } from './stats';

const DAY_MS = 86_400_000;
const fmtDay = (d: string) => dayDate(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDate = (t: number, year = false) =>
  new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const signed = (n: number, digits = 1) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${Math.abs(n).toFixed(digits)}`;

function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <View className="flex-row gap-2">
      {options.map(([v, label]) => (
        <Chip key={v} label={label} selected={v === value} onPress={() => onChange(v)} />
      ))}
    </View>
  );
}

function Header({ icon, title, right }: { icon: ReactNode; title: string; right?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <Text variant="label" tone="muted" className="flex-1">
        {title}
      </Text>
      {right}
    </View>
  );
}

/* ---------- Summary tiles ---------- */

function Tile({ icon, value, label, tone }: { icon: ReactNode; value: string; label: string; tone?: TextTone }) {
  return (
    <Card className="flex-1 gap-1 p-4">
      {icon}
      <Text variant="h2" tone={tone} tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

type SummaryProps = { current: number; best: number; todayDone: boolean; weekAvg: number; weightChange: number | null };

export function SummaryTiles({ current, best, todayDone, weekAvg, weightChange }: SummaryProps) {
  const c = usePalette();
  const u = useUnit();
  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Tile
          icon={<FireIcon color={current ? c.energy : c.muted} size={22} weight="duotone" />}
          value={`${current} ${current === 1 ? 'day' : 'days'}`}
          label={current && !todayDone ? 'Streak · walk today to keep it' : 'Current streak'}
          tone={current ? 'energy' : 'default'}
        />
        <Tile icon={<TrophyIcon color={c.warning} size={22} weight="duotone" />} value={`${best} ${best === 1 ? 'day' : 'days'}`} label="Best streak" />
      </View>
      <View className="flex-row gap-3">
        <Tile
          icon={<FootprintsIcon color={c.primary} size={22} weight="duotone" />}
          value={weekAvg.toLocaleString()}
          label="Steps a day · 7 days"
          tone="primary"
        />
        <Tile
          icon={<ScalesIcon color={c.weight} size={22} weight="duotone" />}
          value={weightChange == null ? '–' : fmtWeightChange(weightChange, u)}
          label="Since you started"
          tone="weight"
        />
      </View>
    </View>
  );
}

/* ---------- Steps ---------- */

export function StepsCard({ steps, goal, today }: { steps: StepMap; goal: number; today: string }) {
  const c = usePalette();
  const [range, setRange] = useState<StepRange>('week');
  const [selected, setSelected] = useState<number | null>(null);
  const { bars, average, total } = stepBars(steps, today, range);
  const sel = selected != null ? bars[selected] : undefined;
  const reached = bars.filter((b) => b.value >= goal).length;

  let readout: string;
  let sub: string;
  if (sel) {
    readout = sel.value.toLocaleString();
    sub = range === 'year' ? `avg a day · ${dayDate(sel.key + '15').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}` : `steps · ${fmtDay(sel.key)}`;
  } else {
    readout = average.toLocaleString();
    sub =
      range === 'year'
        ? 'avg a day · last 12 months'
        : `avg a day · ${total!.toLocaleString()} total · goal hit ${reached} of ${bars.length} days`;
  }

  return (
    <Card className="gap-4">
      <Header icon={<FootprintsIcon color={c.primary} size={24} weight="duotone" />} title="Steps" />
      <Tabs
        value={range}
        options={[
          ['week', 'Week'],
          ['month', 'Month'],
          ['year', 'Year'],
        ]}
        onChange={(r) => {
          setRange(r);
          setSelected(null);
        }}
      />
      <View>
        <Text variant="h1" tone="primary" tabular>
          {readout}
        </Text>
        <Text variant="caption" tone="muted" tabular>
          {sub}
        </Text>
      </View>
      <StepBars key={range} bars={bars} goal={goal} selected={selected} onSelect={setSelected} />
      <View className="flex-row items-center gap-2">
        <View style={{ width: 16, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.energy }} />
        <Text variant="caption" tone="muted" tabular>
          Daily goal {goal.toLocaleString()} steps
        </Text>
      </View>
    </Card>
  );
}

/* ---------- Weight ---------- */

type WeightRange = '1m' | '3m' | 'all';

type WeightProps = {
  points: WeightPoint[];
  now: number;
  goal?: { startKg: number; targetKg: number; startT: number; targetT: number };
};

export function WeightProgressCard({ points, now, goal }: WeightProps) {
  const c = usePalette();
  const u = useUnit();
  const k = toWeight(1, u); // kg → shown unit (the chart draws plain numbers)
  const disp = (p: WeightPoint): WeightPoint => ({ t: p.t, kg: p.kg * k });
  const [range, setRange] = useState<WeightRange>('3m');
  const [selected, setSelected] = useState<number | null>(null);

  const first = Math.min(points[0]?.t ?? now, goal?.startT ?? now);
  const start = range === '1m' ? now - 30 * DAY_MS : range === '3m' ? now - 90 * DAY_MS : Math.min(first, now - 7 * DAY_MS);
  const trend = weightTrend(points);
  const last = points[points.length - 1];
  // leave a quarter of the chart for where the trend is heading
  const end = trend ? now + (now - start) / 4 : now;
  const goalT = trend && goal ? projectedGoalTime(trend, goal.targetKg) : null;

  // one log before the range so the line enters from the left edge
  const firstIn = points.findIndex((p) => p.t >= start);
  const from = firstIn > 0 ? firstIn - 1 : firstIn < 0 ? Math.max(0, points.length - 1) : 0;
  const shown = points.slice(from);
  const sel = selected != null ? shown[selected] : undefined;

  let trendLine: [WeightPoint, WeightPoint] | undefined;
  if (trend && last) {
    const stopAt = goalT != null && goalT < end ? goalT : end;
    trendLine = [
      { t: last.t, kg: last.kg },
      { t: stopAt, kg: last.kg + (trend.kgPerWeek / (7 * DAY_MS)) * (stopAt - last.t) },
    ];
  }

  // How the latest log compares with where the plan said you would be on that day
  let planNote: { text: string; tone: TextTone } | null = null;
  if (goal && last && last.t > goal.startT && goal.targetT > goal.startT) {
    const f = Math.min(1, (last.t - goal.startT) / (goal.targetT - goal.startT));
    const planned = goal.startKg + (goal.targetKg - goal.startKg) * f;
    const losing = goal.targetKg < goal.startKg;
    const ahead = losing ? planned - last.kg : last.kg - planned;
    planNote =
      Math.abs(ahead) < 0.3
        ? { text: 'On plan', tone: 'success' }
        : ahead > 0
          ? { text: `${fmtWeight(ahead, u)} ahead of plan`, tone: 'success' }
          : { text: `${fmtWeight(-ahead, u)} behind plan`, tone: 'warning' };
  }

  let readout: string;
  let sub: string;
  if (sel) {
    readout = fmtWeight(sel.kg, u);
    sub = new Date(sel.t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  } else if (last) {
    readout = fmtWeight(last.kg, u);
    sub = trend
      ? `Trend ${signed(trend.kgPerWeek * k, 2)} ${weightUnit(u)}/week${goalT != null ? ` · goal around ${fmtDate(goalT, true)}` : ''}`
      : 'Log on a few different days to see your trend';
  } else {
    readout = '–';
    sub = 'Log your weight on Home to start your chart';
  }

  return (
    <Card className="gap-4">
      <Header
        icon={<ScalesIcon color={c.weight} size={24} weight="duotone" />}
        title="Weight"
        right={
          planNote && (
            <Text variant="caption" tone={planNote.tone}>
              {planNote.text}
            </Text>
          )
        }
      />
      <Tabs
        value={range}
        options={[
          ['1m', '1 month'],
          ['3m', '3 months'],
          ['all', 'All'],
        ]}
        onChange={(r) => {
          setRange(r);
          setSelected(null);
        }}
      />
      <View>
        <Text variant="h1" tone="weight" tabular>
          {readout}
        </Text>
        <Text variant="caption" tone="muted" tabular>
          {sub}
        </Text>
      </View>
      {points.length > 0 ? (
        <WeightChart
          key={range}
          points={shown.map(disp)}
          domain={[start, end]}
          targetKg={goal ? goal.targetKg * k : undefined}
          plan={goal ? [disp({ t: goal.startT, kg: goal.startKg }), disp({ t: goal.targetT, kg: goal.targetKg })] : undefined}
          trend={trendLine?.map(disp) as [WeightPoint, WeightPoint] | undefined}
          selected={selected}
          onSelect={setSelected}
        />
      ) : null}
      <View className="flex-row flex-wrap gap-x-4 gap-y-1">
        <Legend color={c.weight} label="Weight" />
        {trendLine && <Legend color={c.weight} label="Trend" dashed />}
        {goal && <Legend color={c.muted} label="Plan" dashed />}
        {goal && <Legend color={c.success} label="Goal" dashed />}
      </View>
    </Card>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View style={{ width: 16, height: 0, borderTopWidth: dashed ? 2 : 3, borderStyle: dashed ? 'dashed' : 'solid', borderColor: color }} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/* ---------- Streak calendar ---------- */

export function StreakCard({ steps, goal, today, current }: { steps: StepMap; goal: number; today: string; current: number }) {
  const c = usePalette();
  const [selected, setSelected] = useState<string | null>(null);
  const v = selected ? (steps[selected] ?? 0) : 0;
  return (
    <Card className="gap-4">
      <Header icon={<CalendarCheckIcon color={c.primary} size={24} weight="duotone" />} title="Streak calendar" />
      <Text variant="caption" tone="muted" tabular style={{ minHeight: 16 }}>
        {selected
          ? `${fmtDay(selected)} · ${v.toLocaleString()} steps${v >= goal ? ' · goal reached ✓' : ''}`
          : current
            ? `You've hit your step goal ${current} ${current === 1 ? 'day' : 'days'} in a row. Keep it going!`
            : 'Reach your step goal to fill a square. Days in a row make a streak.'}
      </Text>
      <StreakCalendar today={today} steps={steps} goal={goal} selected={selected} onSelect={setSelected} />
    </Card>
  );
}
