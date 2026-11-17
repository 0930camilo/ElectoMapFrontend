import 'leaflet';

declare module 'leaflet' {
  interface MapOptions {
    rotate?: boolean;
    bearing?: number;
    rotateControl?: boolean;
    shiftKeyRotate?: boolean;
    pitchDrag?: boolean;
    touchRotate?: boolean;
  }

  interface Map {
    getBearing(): number;
    setBearing(degrees: number, options?: { animate?: boolean; duration?: number }): this;
    resetNorth(options?: { animate?: boolean; duration?: number }): this;
  }
}
