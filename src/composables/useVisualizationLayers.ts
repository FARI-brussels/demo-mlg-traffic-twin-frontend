import { buildSumoNetworkLayers } from "@/utils/networkUtils";
import type { SumoNetworkData, NetworkFeatureProperties } from "@/types";
import { TileLayer } from "@deck.gl/geo-layers";
import { BitmapLayer } from "@deck.gl/layers";

interface LayerOptions {
  sumoNetworkData: SumoNetworkData | null;
  closedEdges: string[];
  showClosed: boolean;
  deck: any;
  onHover?: (info: any) => void;
  onClick?: (info: any) => void;
  getSelectedId?: () => string | null;
  getHoveredId?: () => string | null;
  getClosedPredicate?: (props: NetworkFeatureProperties) => boolean;
  updateTriggers?: {
    getFillColor?: any[];
    getLineColor?: any[];
  };
}

export function useVisualizationLayers() {
  function createNetworkLayers(options: LayerOptions): any[] {
    const {
      sumoNetworkData,
      closedEdges,
      showClosed,
      deck,
      onHover,
      onClick,
      getSelectedId,
      getHoveredId,
      getClosedPredicate: customGetClosedPredicate,
      updateTriggers: customUpdateTriggers,
    } = options;

    if (!sumoNetworkData) return [];

    const updateTriggers = customUpdateTriggers || {
      getFillColor: [closedEdges.join(","), showClosed],
      getLineColor: [],
    };

    const getClosedPredicate =
      customGetClosedPredicate ||
      ((props: NetworkFeatureProperties): boolean => {
        const fullId = String(props.id || props.osm_id || "");
        const baseEdgeId = fullId.replace(/_\d+$/, "");
        return (
          showClosed &&
          Array.isArray(closedEdges) &&
          closedEdges.includes(baseEdgeId)
        );
      });

    return buildSumoNetworkLayers(sumoNetworkData, deck, {
      onHover,
      onClick,
      updateTriggers,
      getClosedPredicate,
      getSelectedId: getSelectedId || (() => null),
      getHoveredId: getHoveredId || (() => null),
    });
  }

  function createBaseMapLayer(deck: any): any {
    return new TileLayer({
      id: "osm-tiles",
      data: "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
      minZoom: 0,
      maxZoom: 19,
      tileSize: 256,
      renderSubLayers: (props: any) => {
        const {
          bbox: { west, south, east, north },
        } = props.tile;
        
        return new BitmapLayer({
          ...props,
          data: undefined,
          image: props.data,
          bounds: [west, south, east, north],
        });
      },
    });
  }

  function createVehicleLayer(
    deck: any,
    trips: any[],
    interpolateSample: (trip: any, time: number) => any,
    colorFromFraction: (frac: number) => [number, number, number, number],
    currentTime: number,
  ): any {
    return new deck.ScatterplotLayer({
      id: "vehicles",
      data: trips,
      getPosition: (d: any) => {
        const s = interpolateSample(d, currentTime);
        return s ? s.pos : null;
      },
      getFillColor: (d: any) => {
        const s = interpolateSample(d, currentTime);
        if (!s) return [0, 0, 0, 0];
        const frac = typeof s.ratio === "number" ? s.ratio : 0;
        return colorFromFraction(frac);
      },
      getRadius: 6,
      radiusUnits: "pixels",
      stroked: true,
      getLineColor: [0, 0, 0],
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 1,
      updateTriggers: {
        getPosition: [currentTime],
        getFillColor: [currentTime],
      },
    });
  }

  return {
    createNetworkLayers,
    createBaseMapLayer,
    createVehicleLayer,
  };
}


// import { buildSumoNetworkLayers } from "@/utils/networkUtils";
// import type { SumoNetworkData, NetworkFeatureProperties } from "@/types";
// import { TileLayer } from "@deck.gl/geo-layers";
// import { BitmapLayer } from "@deck.gl/layers";

// interface LayerOptions {
//   sumoNetworkData: SumoNetworkData | null;
//   closedEdges: string[];
//   showClosed: boolean;
//   deck: any;
//   onHover?: (info: any) => void;
//   onClick?: (info: any) => void;
//   getSelectedId?: () => string | null;
//   getHoveredId?: () => string | null;
//   getClosedPredicate?: (props: NetworkFeatureProperties) => boolean;
//   updateTriggers?: {
//     getFillColor?: any[];
//     getLineColor?: any[];
//   };
// }

// export function useVisualizationLayers() {
//   function createNetworkLayers(options: LayerOptions): any[] {
//     const {
//       sumoNetworkData,
//       closedEdges,
//       showClosed,
//       deck,
//       onHover,
//       onClick,
//       getSelectedId,
//       getHoveredId,
//       getClosedPredicate: customGetClosedPredicate,
//       updateTriggers: customUpdateTriggers,
//     } = options;

//     if (!sumoNetworkData) return [];

//     const updateTriggers = customUpdateTriggers || {
//       getFillColor: [closedEdges.join(","), showClosed],
//       getLineColor: [],
//     };

//     const getClosedPredicate =
//       customGetClosedPredicate ||
//       ((props: NetworkFeatureProperties): boolean => {
//         const fullId = String(props.id || props.osm_id || "");
//         const baseEdgeId = fullId.replace(/_\d+$/, "");
//         return (
//           showClosed &&
//           Array.isArray(closedEdges) &&
//           closedEdges.includes(baseEdgeId)
//         );
//       });

//     return buildSumoNetworkLayers(sumoNetworkData, deck, {
//       onHover,
//       onClick,
//       updateTriggers,
//       getClosedPredicate,
//       getSelectedId: getSelectedId || (() => null),
//       getHoveredId: getHoveredId || (() => null),
//     });
//   }

//   function createBaseMapLayer(deck: any): any {
//     return new TileLayer({
//       id: "osm-tiles",
//       data: "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
//       minZoom: 0,
//       maxZoom: 19,
//       tileSize: 256,
//       renderSubLayers: (props: any) => {
//         const {
//           bbox: { west, south, east, north },
//         } = props.tile;
//         return new BitmapLayer(props, {
//           data: null,
//           image: props.data,
//           bounds: [west, south, east, north],
//         });
//       },
//     });
//   }

//   function createVehicleLayer(
//     deck: any,
//     trips: any[],
//     interpolateSample: (trip: any, time: number) => any,
//     colorFromFraction: (frac: number) => [number, number, number, number],
//     currentTime: number,
//   ): any {
//     return new deck.ScatterplotLayer({
//       id: "vehicles",
//       data: trips,
//       getPosition: (d: any) => {
//         const s = interpolateSample(d, currentTime);
//         return s ? s.pos : null;
//       },
//       getFillColor: (d: any) => {
//         const s = interpolateSample(d, currentTime);
//         if (!s) return [0, 0, 0, 0];
//         const frac = typeof s.ratio === "number" ? s.ratio : 0;
//         return colorFromFraction(frac);
//       },
//       getRadius: 6,
//       radiusUnits: "pixels",
//       stroked: true,
//       getLineColor: [0, 0, 0],
//       lineWidthUnits: "pixels",
//       lineWidthMinPixels: 1,
//       updateTriggers: {
//         getPosition: [currentTime],
//         getFillColor: [currentTime],
//       },
//     });
//   }

//   return {
//     createNetworkLayers,
//     createBaseMapLayer,
//     createVehicleLayer,
//   };
// }
