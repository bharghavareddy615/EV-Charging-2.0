export type GeoVerificationStatus =
  | 'verified_station'
  | 'verified_town_synthetic'
  | 'conceptual_corridor_synthetic'

export interface StationGeoInfo {
  stationId: string
  lat: number
  lon: number
  verification: GeoVerificationStatus
  verificationLabel: string
  address: string
  corridor: 'NH16 Highway' | 'Kavali Town'
  /** Pre-projected non-overlapping 3D diorama coordinates preserving N/S/E/W relationships */
  scenePos: [number, number, number]
}

/**
 * Geographic reference center for Kavali region:
 * - KVL-01 (Hotel Grand 9, NH16 near Gowravaram): 14.8119° N, 79.9951° E (verified EV listing)
 * - KVL-02 (Kavali Town Centre): 14.9132° N, 79.9930° E (verified town coordinates; synthetic station)
 * - KVL-03 (NH16 Western Bypass): ~14.9120° N, 79.9720° E (conceptual bypass placement; synthetic station)
 * - KVL-04 (Kavali Bus Stand / Market): ~14.9155° N, 79.9995° E (conceptual town placement; synthetic station)
 */
const REF_LAT = 14.872
const REF_LON = 79.988

export function projectLatLonToScene(lat: number, lon: number): [number, number, number] {
  // North is -Z, South is +Z, East is +X, West is -X
  const dx = (lon - REF_LON) * 260
  const dz = -(lat - REF_LAT) * 95
  return [Number(dx.toFixed(2)), 0, Number(dz.toFixed(2))]
}

export const KAVALI_STATION_GEO: Record<string, StationGeoInfo> = {
  'KVL-01': {
    stationId: 'KVL-01',
    lat: 14.8119,
    lon: 79.9951,
    verification: 'verified_station',
    verificationLabel: 'Verified Real Location (Statiq)',
    address: 'Hotel Grand 9, NH16, near Gowravaram, Kavali, AP 524201',
    corridor: 'NH16 Highway',
    scenePos: [-3.2, 0, 5.7], // South along NH16 corridor near Gowravaram
  },
  'KVL-02': {
    stationId: 'KVL-02',
    lat: 14.9132,
    lon: 79.993,
    verification: 'verified_town_synthetic',
    verificationLabel: 'Verified Town Coords (Synthetic Charger)',
    address: 'Kavali Town Centre, Kavali, AP 524201',
    corridor: 'Kavali Town',
    scenePos: [2.2, 0, -4.0], // North-central Kavali Town
  },
  'KVL-03': {
    stationId: 'KVL-03',
    lat: 14.912,
    lon: 79.972,
    verification: 'conceptual_corridor_synthetic',
    verificationLabel: 'Conceptual NH16 Bypass (Synthetic)',
    address: 'NH16 Western Bypass Corridor, Kavali, AP 524201',
    corridor: 'NH16 Highway',
    scenePos: [-5.6, 0, -3.6], // Northwest along NH16 Bypass
  },
  'KVL-04': {
    stationId: 'KVL-04',
    lat: 14.9155,
    lon: 79.9995,
    verification: 'conceptual_corridor_synthetic',
    verificationLabel: 'Conceptual Town Market (Synthetic)',
    address: 'Bus Stand / Vaddi Palem Area, Kavali, AP 524201',
    corridor: 'Kavali Town',
    scenePos: [6.4, 0, -3.4], // East/Northeast town transit hub
  },
}
