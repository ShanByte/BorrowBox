declare module "leaflet" {
  export type LatLngTuple = [number, number];
  export type LatLngExpression = LatLngTuple | { lat: number; lng: number };
  export type LatLngBoundsExpression =
    | [LatLngExpression, LatLngExpression]
    | Array<LatLngExpression>;

  export interface FitBoundsOptions {
    padding?: [number, number];
    maxZoom?: number;
  }

  export interface MapOptions {
    center?: LatLngExpression;
    zoom?: number;
    scrollWheelZoom?: boolean;
  }

  export interface TileLayerOptions {
    attribution?: string;
    maxZoom?: number;
    minZoom?: number;
  }

  export interface MarkerOptions {
    icon?: unknown;
    keyboard?: boolean;
  }

  export interface DivIconOptions {
    className?: string;
    html?: string;
    iconSize?: [number, number];
    iconAnchor?: [number, number];
  }

  export class Map {}
  export class TileLayer {}
  export class Marker {}
  export class DivIcon {}

  export function divIcon(options?: DivIconOptions): DivIcon;
}
