import { VERIFIED_RADIUS_METERS } from "@/lib/constants";

const EARTH_RADIUS_METERS = 6_371_000;
const DEGREES_TO_RADIANS = Math.PI / 180;

export interface Coordinates {
  lat: number;
  lng: number;
}

function isFiniteCoordinate(value: number): boolean {
  return Number.isFinite(value);
}

export function haversineDistanceMeters(
  origin: Coordinates,
  destination: Coordinates,
): number {
  const latitudeDelta =
    (destination.lat - origin.lat) * DEGREES_TO_RADIANS;
  const longitudeDelta =
    (destination.lng - origin.lng) * DEGREES_TO_RADIANS;
  const originLatitude = origin.lat * DEGREES_TO_RADIANS;
  const destinationLatitude = destination.lat * DEGREES_TO_RADIANS;

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(originLatitude) *
      Math.cos(destinationLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return (
    2 *
    EARTH_RADIUS_METERS *
    Math.asin(Math.min(1, Math.sqrt(haversine)))
  );
}

export function isWithinVerificationRadius(
  photo: Coordinates,
  museum: Coordinates,
  radiusMeters: number = VERIFIED_RADIUS_METERS,
): boolean {
  const values = [photo.lat, photo.lng, museum.lat, museum.lng, radiusMeters];

  if (!values.every(isFiniteCoordinate) || radiusMeters < 0) {
    return false;
  }

  if (Math.abs(photo.lat) > 90 || Math.abs(museum.lat) > 90) {
    return false;
  }

  if (Math.abs(photo.lng) > 180 || Math.abs(museum.lng) > 180) {
    return false;
  }

  return haversineDistanceMeters(photo, museum) <= radiusMeters;
}
