import * as deck from '@deck.gl/core';
import { GeoJsonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { TileLayer } from '@deck.gl/geo-layers';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { MapView } from '@deck.gl/core';

// for backwards compatibility, remove later
export const DeckGL = {
  ...deck,
  GeoJsonLayer,
  ScatterplotLayer,
  TileLayer,
  SimpleMeshLayer,
  MapView,
  Deck: deck.Deck,
};

// For backwards compatibility, remove later
if (typeof window !== 'undefined') {
  (window as any).deck = DeckGL;
}

export default DeckGL;
