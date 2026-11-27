import {
  createApproximateInfluenceAreas,
  createMunicipalityBoundedInfluenceAreas,
  isCoordinateInsideBoundary,
} from './cabecera-voronoi';
import { MONITOS_BOUNDARY } from './monitos-boundary';

describe('createApproximateInfluenceAreas', () => {
  it('creates a bounded area per coordinate and keeps each site inside its area', () => {
    const sites = [
      { latitude: 9.2, longitude: -76.2 },
      { latitude: 9.2, longitude: -76.1 },
      { latitude: 9.3, longitude: -76.15 },
    ];

    const areas = createApproximateInfluenceAreas(sites);

    expect(areas.length).toBe(3);
    areas.forEach((area, index) => {
      expect(area.length).toBeGreaterThanOrEqual(3);
      expect(containsPoint(area, sites[index].latitude, sites[index].longitude)).toBeTrue();
    });
  });

  function containsPoint(
    polygon: [number, number][],
    latitude: number,
    longitude: number,
  ): boolean {
    let inside = false;
    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
      const [currentLatitude, currentLongitude] = polygon[index];
      const [previousLatitude, previousLongitude] = polygon[previous];
      const intersects = (currentLongitude > longitude) !== (previousLongitude > longitude)
        && latitude < (previousLatitude - currentLatitude)
          * (longitude - currentLongitude)
          / (previousLongitude - currentLongitude)
          + currentLatitude;
      if (intersects) inside = !inside;
    }
    return inside;
  }

  it('returns no areas for an empty dataset', () => {
    expect(createApproximateInfluenceAreas([])).toEqual([]);
  });

  it('clips every historical influence area to the Moñitos municipal boundary', () => {
    const areas = createMunicipalityBoundedInfluenceAreas([
      { latitude: 9.2, longitude: -76.1 },
      { latitude: 9.16, longitude: -76.15 },
    ], MONITOS_BOUNDARY);

    expect(areas.length).toBe(2);
    areas.flat(1).forEach(polygon => {
      expect(polygon.length).toBeGreaterThanOrEqual(4);
      polygon.forEach(([latitude, longitude]) => {
        expect(isCoordinateInsideBoundary(latitude, longitude, MONITOS_BOUNDARY)).toBeTrue();
      });
    });
  });

  it('identifies locations outside the municipality', () => {
    expect(isCoordinateInsideBoundary(9.2, -76.1, MONITOS_BOUNDARY)).toBeTrue();
    expect(isCoordinateInsideBoundary(9.2, -75.9, MONITOS_BOUNDARY)).toBeFalse();
  });
});
