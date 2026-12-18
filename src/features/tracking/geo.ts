/**
 * Pure walk maths (PDF 9.3): GPS filtering, distance, pace, elevation, kcal, route simplification.
 * No React, no native code, so it can be checked on its own.
 */

/** One GPS fix as the native recorder gives it. */
export type Fix = {
  t: number; // epoch ms
  lat: number;
  lng: number;
  acc: number | null; // horizontal accuracy, m
  alt: number | null; // m
  speed: number | null; // m/s from the GPS chip, may be null
};

export const MAX_ACCURACY_M = 25;
/** Faster than this between two fixes is a GPS jump for a walk (25 km/h). */
export const MAX_SPEED_MPS = 7;
/** Moves smaller than this are treated as standing still (GPS jitter). */
const MIN_STEP_M = 3;
/** Ignore altitude changes smaller than this (GPS altitude is noisy). */
const ELEV_HYSTERESIS_M = 4;
/** A gap longer than this between kept fixes does not count as moving time (signal lost, standing). */
const MAX_GAP_MS = 30_000;

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** MET for walking at a speed (Compendium of Physical Activities; PDF table: 3.0 @ 4, 3.5 @ 5, 5.0 @ 6.4 km/h). */
export function walkingMet(kmh: number): number {
  const table: [number, number][] = [
    [0, 1.3],
    [3.2, 2.8],
    [4, 3.0],
    [5, 3.5],
    [6.4, 5.0],
    [8, 8.3], // jogging
    [11, 10.5],
  ];
  if (kmh >= table[table.length - 1][0]) return table[table.length - 1][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    if (kmh <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((y1 - y0) * (kmh - x0)) / (x1 - x0);
    }
  }
  return table[0][1];
}

/** Running walk state. Feed fixes in time order with `addFix`; everything else is derived. */
export type Track = {
  kept: Fix[]; // accepted fixes (the route)
  distanceM: number;
  movingMs: number;
  elevGainM: number;
  kcal: number;
  /** Last altitude that counted, for the hysteresis. */
  elevRef: number | null;
  /** Last accepted fix, even when it did not move far enough to be kept (for speed checks). */
  last: Fix | null;
};

export const emptyTrack = (): Track => ({ kept: [], distanceM: 0, movingMs: 0, elevGainM: 0, kcal: 0, elevRef: null, last: null });

/**
 * Adds a fix if it passes the filters. Returns the same object when nothing changed (cheap for React).
 * `segmentStart` marks the first fix after a pause: it starts a new piece of route without counting
 * the distance walked while paused.
 */
export function addFix(track: Track, fix: Fix, weightKg: number, segmentStart = false): Track {
  if (fix.acc != null && fix.acc > MAX_ACCURACY_M) return track;
  const prev = segmentStart ? null : track.kept[track.kept.length - 1];
  if (!prev) {
    return { ...track, kept: [...track.kept, fix], last: fix, elevRef: fix.alt ?? track.elevRef };
  }
  const dt = fix.t - prev.t;
  if (dt <= 0) return track;
  const d = haversine(prev, fix);
  if (d / (dt / 1000) > MAX_SPEED_MPS) return track; // jump
  // jitter: stay on the previous point until we have really moved
  const noise = Math.max(MIN_STEP_M, ((prev.acc ?? 0) + (fix.acc ?? 0)) / 4);
  if (d < noise) return track.last === fix ? track : { ...track, last: fix };

  const moving = Math.min(dt, MAX_GAP_MS);
  const kmh = d / 1000 / (dt / 3_600_000);
  let { elevGainM, elevRef } = track;
  if (fix.alt != null) {
    if (elevRef == null) elevRef = fix.alt;
    else if (fix.alt - elevRef >= ELEV_HYSTERESIS_M) {
      elevGainM += fix.alt - elevRef;
      elevRef = fix.alt;
    } else if (elevRef - fix.alt >= ELEV_HYSTERESIS_M) elevRef = fix.alt;
  }
  return {
    kept: [...track.kept, fix],
    distanceM: track.distanceM + d,
    movingMs: track.movingMs + moving,
    elevGainM,
    elevRef,
    kcal: track.kcal + walkingMet(kmh) * weightKg * (moving / 3_600_000),
    last: fix,
  };
}

/** Seconds per km, or null when we have not moved enough to tell. */
export function paceSecPerKm(distanceM: number, ms: number): number | null {
  if (distanceM < 50 || ms <= 0) return null;
  return ms / 1000 / (distanceM / 1000);
}

/** 5'42" style pace. */
export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm > 60 * 60) return '–';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return s === 60 ? `${m + 1}'00"` : `${m}'${String(s).padStart(2, '0')}"`;
}

/** 1:02:03 or 12:34. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

export function formatKm(m: number): string {
  return (m / 1000).toFixed(m < 10_000 ? 2 : 1);
}

/** Douglas–Peucker on a local flat projection. Keeps the first and last point. */
export function simplify<T extends { lat: number; lng: number }>(pts: T[], toleranceM = 3): T[] {
  if (pts.length < 3) return pts.slice();
  const lat0 = rad(pts[0].lat);
  const xy = pts.map((p) => [rad(p.lng) * Math.cos(lat0) * R, rad(p.lat) * R] as const);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a];
    const [bx, by] = xy[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let worst = -1;
    let worstD = toleranceM;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i];
      const u = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
      const d = Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
      if (d > worstD) [worst, worstD] = [i, d];
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Google encoded polyline (precision 5), the format Mapbox and most map tools read. */
export function encodePolyline(pts: { lat: number; lng: number }[]): string {
  let out = '';
  let pLat = 0;
  let pLng = 0;
  const enc = (v: number) => {
    let n = v < 0 ? ~(v << 1) : v << 1;
    while (n >= 0x20) {
      out += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
      n >>= 5;
    }
    out += String.fromCharCode(n + 63);
  };
  for (const p of pts) {
    const lat = Math.round(p.lat * 1e5);
    const lng = Math.round(p.lng * 1e5);
    enc(lat - pLat);
    enc(lng - pLng);
    pLat = lat;
    pLng = lng;
  }
  return out;
}

export function decodePolyline(str: string): { lat: number; lng: number }[] {
  const out: { lat: number; lng: number }[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const dec = () => {
    let shift = 0;
    let result = 0;
    let b: number;
    do {
      b = str.charCodeAt(i++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < str.length) {
    lat += dec();
    lng += dec();
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
}

/** [minLng, minLat, maxLng, maxLat] like GeoJSON. */
export function bbox(pts: { lat: number; lng: number }[]): [number, number, number, number] | null {
  if (!pts.length) return null;
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    a = Math.min(a, p.lng);
    b = Math.min(b, p.lat);
    c = Math.max(c, p.lng);
    d = Math.max(d, p.lat);
  }
  return [a, b, c, d];
}

type TimedPt = { t: number; lat: number; lng: number };

/**
 * Time per kilometre from saved route points. Same rules as the live stats: a step faster than
 * MAX_SPEED_MPS is a gap (pause, GPS jump) and adds no distance; a step counts at most MAX_GAP_MS.
 * `unitM` is the split length (1000 = km, 1609.344 = mile); `km` is the fraction of one split (1 = full).
 * The last entry is the part after the last full split (`km` < 1), if any is longer than 50 m.
 */
export function splits(pts: TimedPt[], unitM = 1000): { index: number; km: number; sec: number }[] {
  const out: { index: number; km: number; sec: number }[] = [];
  let dist = 0;
  let time = 0;
  let splitStartTime = 0;
  for (let i = 1; i < pts.length; i++) {
    const dt = pts[i].t - pts[i - 1].t;
    if (dt <= 0) continue;
    const d = haversine(pts[i - 1], pts[i]);
    if (d / (dt / 1000) > MAX_SPEED_MPS) continue;
    const stepMs = Math.min(dt, MAX_GAP_MS);
    // a step can cross one or more whole-km marks: interpolate the time at each
    let covered = 0;
    while (dist + (d - covered) >= (out.length + 1) * unitM) {
      const need = (out.length + 1) * unitM - dist;
      const at = time + (stepMs * (covered + need)) / d;
      out.push({ index: out.length + 1, km: 1, sec: (at - splitStartTime) / 1000 });
      splitStartTime = at;
      dist += need;
      covered += need;
    }
    dist += d - covered;
    time += stepMs;
  }
  const rest = dist - out.length * unitM;
  if (rest > 50) out.push({ index: out.length + 1, km: rest / unitM, sec: (time - splitStartTime) / 1000 });
  return out;
}

/** [distance m, altitude m] pairs for the elevation chart, lightly smoothed. Null without altitude data. */
export function elevationProfile(pts: (TimedPt & { alt: number | null })[]): [number, number][] | null {
  const withAlt = pts.filter((p) => p.alt != null);
  if (withAlt.length < 10) return null;
  const raw: [number, number][] = [];
  let dist = 0;
  for (let i = 0; i < withAlt.length; i++) {
    if (i) {
      const dt = withAlt[i].t - withAlt[i - 1].t;
      const d = haversine(withAlt[i - 1], withAlt[i]);
      if (dt > 0 && d / (dt / 1000) <= MAX_SPEED_MPS) dist += d;
    }
    raw.push([dist, withAlt[i].alt!]);
  }
  const k = 3; // moving average over 7 points
  return raw.map(([x], i) => {
    const win = raw.slice(Math.max(0, i - k), i + k + 1);
    return [x, win.reduce((s, p) => s + p[1], 0) / win.length];
  });
}
