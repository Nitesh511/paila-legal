import { useState } from 'react';
import { TurboModuleRegistry, useColorScheme, View } from 'react-native';

import { RouteTrace } from '@/components/charts/route-trace';
import { bbox } from '@/features/tracking/geo';
import { usePalette } from '@/theme/use-palette';

/**
 * OpenFreeMap vector styles: free, no key, no usage limits (user decision, Step 12).
 * Attribution (OpenFreeMap, OpenMapTiles, OpenStreetMap) comes from the style and must stay visible.
 */
const STYLE = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

/**
 * MapLibre is native code: a dev build made before Step 12 (or Expo Go) does not have it, and
 * importing the package there throws at load time. Load it only when its native module exists.
 */
type MapLibreModule = typeof import('@maplibre/maplibre-react-native');
const MapLibre: MapLibreModule | null = TurboModuleRegistry.get('MLRNCameraModule')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('@maplibre/maplibre-react-native') as MapLibreModule)
  : null;

/** False when this build has no map: screens show the drawn route instead. */
export const mapAvailable = MapLibre != null;

type Pt = { lat: number; lng: number };
type Props = { points: Pt[]; height?: number };

/** Interactive map of a walk: route line, start (green) and finish (red). Falls back to the drawn route offline. */
export function WalkMap({ points, height = 300 }: Props) {
  const c = usePalette();
  const dark = useColorScheme() === 'dark';
  const [failed, setFailed] = useState(false);
  const box = bbox(points);

  if (!MapLibre || points.length < 2 || !box || failed) return <RouteTrace points={points} height={height} />;
  const { Camera, GeoJSONSource, Layer, Map } = MapLibre;

  const line: GeoJSON.Feature<GeoJSON.LineString> = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) },
  };
  const first = points[0];
  const last = points[points.length - 1];
  const ends: GeoJSON.FeatureCollection<GeoJSON.Point> = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { kind: 'start' }, geometry: { type: 'Point', coordinates: [first.lng, first.lat] } },
      { type: 'Feature', properties: { kind: 'end' }, geometry: { type: 'Point', coordinates: [last.lng, last.lat] } },
    ],
  };

  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', backgroundColor: c.surface2 }}>
      <Map
        style={{ flex: 1 }}
        mapStyle={dark ? STYLE.dark : STYLE.light}
        logo={false}
        attribution
        attributionPosition={{ bottom: 6, right: 6 }}
        compass={false}
        touchPitch={false}
        touchRotate={false}
        onDidFailLoadingMap={() => setFailed(true)}>
        <Camera initialViewState={{ bounds: box, padding: { top: 48, right: 40, bottom: 48, left: 40 } }} maxZoom={18} />
        <GeoJSONSource id="walk-route" data={line}>
          <Layer
            type="line"
            id="walk-route-casing"
            paint={{ 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': dark ? 0.35 : 0.9 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
          <Layer type="line" id="walk-route-line" paint={{ 'line-color': c.energy, 'line-width': 5 }} layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
        </GeoJSONSource>
        <GeoJSONSource id="walk-ends" data={ends}>
          <Layer
            type="circle"
            id="walk-ends-dot"
            paint={{
              'circle-radius': 7,
              'circle-color': ['match', ['get', 'kind'], 'start', c.success, c.danger],
              'circle-stroke-width': 3,
              'circle-stroke-color': '#FFFFFF',
            }}
          />
        </GeoJSONSource>
      </Map>
    </View>
  );
}
