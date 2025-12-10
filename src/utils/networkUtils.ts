import type {
  NetworkFeatureCollection,
  NetworkFeatureProperties,
  SumoNetworkData,
  DisplayProperties,
} from "@/types";

// Fallback display colors (used when metadata not available)
const DEFAULT_DISPLAY_PROPERTIES: DisplayProperties = {
  lane: {
    defaultFillColor: [150, 150, 150, 255],
    busFillColor: [255, 255, 0, 255],
    tunnelFillColor: [0, 0, 255, 255],
    closedFillColor: [255, 0, 0, 255],
    selectedFillColor: [255, 106, 0, 255],
    defaultLineColor: [0, 0, 0, 50],
    hoveredLineColor: [0, 255, 255, 255],
  },
  junction: {
    fillColor: [60, 60, 60, 255],
  },
  arrow: {
    fillColor: [255, 255, 255, 255],
  },
  "arrow-stem": {
    lineColor: [255, 255, 255, 255],
  },
};

/**
 * Prepare SUMO network GeoJSON for deck.gl rendering.
 * 
 * Expects GeoJSON pre-processed by net2geojson.py with:
 * - Lanes as Polygon geometries (buffered from centerlines)
 * - Arrow features (triangles + stems) for traffic direction
 * - Junction features as Polygons
 * - laneType property on each lane feature
 * - metadata.displayProperties for styling
 * 
 * Separates features by type for layered rendering.
 */
export function prepareSumoNetworkGeojson(
  gj: NetworkFeatureCollection & { metadata?: { displayProperties?: DisplayProperties } },
): SumoNetworkData | null {
  try {
    if (!gj || gj.type !== "FeatureCollection" || !Array.isArray(gj.features))
      return null;

    // Filter lane polygon features
    const laneFeatures = gj.features.filter((f) => {
      if (!f || !f.properties || f.properties.element !== "lane" || !f.geometry)
        return false;
      if (f.geometry.type !== "Polygon") return false;
      const allow = (f.properties.allow || "").split(",").map((s: string) => s.trim());
      return allow.includes("bus") || allow.includes("private");
    });

    // Filter junction polygon features
    const junctionFeatures = gj.features.filter((f) => {
      if (!f || !f.properties || f.properties.element !== "junction" || !f.geometry)
        return false;
      return f.geometry.type === "Polygon";
    });

    // Filter arrow features (triangles and stems)
    const arrowFeatures = gj.features.filter((f) => {
      if (!f || !f.properties || !f.geometry) return false;
      const element = f.properties.element;
      return element === "arrow" || element === "arrow-stem";
    });

    // Extract display properties from metadata (use defaults if not present)
    const displayProperties = gj.metadata?.displayProperties || DEFAULT_DISPLAY_PROPERTIES;

    return {
      lanes: { type: "FeatureCollection", features: laneFeatures },
      arrows: { type: "FeatureCollection", features: arrowFeatures },
      junctions: { type: "FeatureCollection", features: junctionFeatures },
      displayProperties,
    } as SumoNetworkData;
  } catch (e) {
    console.error("Error preparing SUMO network geojson", e);
    return null;
  }
}

interface LaneColorOptions {
  selectedId: string | null;
  isClosed: boolean;
  displayProperties?: DisplayProperties;
}

/**
 * Get the fill color for a lane based on its properties and state.
 * Uses laneType from the feature properties and displayProperties for colors.
 */
export function getDefaultLaneFillColor(
  props: NetworkFeatureProperties,
  { selectedId, isClosed, displayProperties }: LaneColorOptions,
): [number, number, number, number] {
  const colors = displayProperties?.lane || DEFAULT_DISPLAY_PROPERTIES.lane;
  const id = String((props && (props.id || props.osm_id)) || "");

  // Priority: selected > closed > laneType
  if (selectedId && id === selectedId) {
    return colors.selectedFillColor;
  }
  if (isClosed) {
    return colors.closedFillColor;
  }

  // Use laneType from properties
  switch (props?.laneType) {
    case "tunnel":
      return colors.tunnelFillColor;
    case "bus":
      return colors.busFillColor;
    case "private":
    default:
      return colors.defaultFillColor;
  }
}

interface BuildLayersOptions {
  onHover?: (info: any) => void;
  onClick?: (info: any) => void;
  getLaneColor?: (
    feature: any,
    type: "fill" | "line",
  ) => [number, number, number, number];
  updateTriggers?: Record<string, any>;
  getClosedPredicate?: (props: NetworkFeatureProperties) => boolean;
  getSelectedId?: () => string | null;
  getHoveredId?: () => string | null;
}

/**
 * Build deck.gl layers for rendering SUMO network data.
 * Uses laneType from feature properties and display colors from networkData metadata.
 */
export function buildSumoNetworkLayers(
  networkData: SumoNetworkData | null,
  deck: any,
  options: BuildLayersOptions = {},
): any[] {
  try {
    if (!networkData) return [];

    const {
      onHover,
      onClick,
      getLaneColor,
      updateTriggers,
      getClosedPredicate,
      getSelectedId,
      getHoveredId,
    } = options;

    // Get display properties from networkData or use defaults
    const dp = networkData.displayProperties || DEFAULT_DISPLAY_PROPERTIES;

    const lanesLayer = new deck.GeoJsonLayer({
      id: "sumo-lanes",
      data: networkData.lanes,
      pickable: true,
      stroked: true,
      filled: true,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 0.5,
      parameters: { depthTest: true },
      getFillColor: (f: any) => {
        if (getLaneColor) return getLaneColor(f, "fill");
        const props = f.properties || {};
        const isClosed = getClosedPredicate ? getClosedPredicate(props) : false;
        const selectedId = getSelectedId ? getSelectedId() : null;
        return getDefaultLaneFillColor(props, { selectedId, isClosed, displayProperties: dp });
      },
      getLineColor: (f: any) => {
        if (getLaneColor) return getLaneColor(f, "line");
        const props = f.properties || {};
        const hoveredId = getHoveredId ? getHoveredId() : null;
        const id = String(props.id || props.osm_id || "");
        if (hoveredId && id === hoveredId) {
          return dp.lane.hoveredLineColor;
        }
        return dp.lane.defaultLineColor;
      },
      onHover,
      onClick,
      updateTriggers,
    });

    const arrowsLayer = new deck.GeoJsonLayer({
      id: "sumo-arrows",
      data: networkData.arrows,
      pickable: false,
      stroked: true,
      filled: true,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 1,
      parameters: { depthTest: true },
      getFillColor: (f: any) => {
        const props = f.properties || {};
        // Arrow stems are transparent (rendered with line only)
        if (props.element === "arrow-stem") return [0, 0, 0, 0];
        return dp.arrow.fillColor;
      },
      getLineColor: (f: any) => {
        const props = f.properties || {};
        // Arrow heads don't have lines
        if (props.element === "arrow") return [0, 0, 0, 0];
        return dp["arrow-stem"].lineColor;
      },
    });

    const junctionsLayer = new deck.GeoJsonLayer({
      id: "sumo-junctions",
      data: networkData.junctions,
      pickable: false,
      stroked: false,
      filled: true,
      parameters: { depthTest: true },
      getFillColor: dp.junction.fillColor,
    });

    return [junctionsLayer, lanesLayer, arrowsLayer];
  } catch (_) {
    return [];
  }
}
