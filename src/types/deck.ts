export interface ViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface CameraState {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface DeckGLInstance {
  setProps(props: any): void;
  finalize(): void;
}

export interface MapboxOverlayInstance {
  setProps(props: any): void;
}

// Global deck.gl on window
declare global {
  interface Window {
    deck: any; // deck.gl has complex types, using any for global window access
    mapboxgl: any; // mapbox-gl types are complex, using any for global window access
    JSZip: any;
  }
}