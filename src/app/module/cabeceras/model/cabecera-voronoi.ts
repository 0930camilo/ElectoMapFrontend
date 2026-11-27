import polygonClipping from 'polygon-clipping';

export interface CoordinateSite {
  latitude: number;
  longitude: number;
}

interface Point {
  x: number;
  y: number;
}

export function createApproximateInfluenceAreas(
  sites: CoordinateSite[],
  margin = 0.18,
): [number, number][][] {
  if (!sites.length) return [];

  const meanLatitude = sites.reduce((sum, site) => sum + site.latitude, 0) / sites.length;
  const longitudeScale = Math.cos(meanLatitude * Math.PI / 180);
  const points = sites.map(site => ({
    x: site.longitude * longitudeScale,
    y: site.latitude,
  }));
  const xValues = points.map(point => point.x);
  const yValues = points.map(point => point.y);
  const xSpan = Math.max(Math.max(...xValues) - Math.min(...xValues), 0.02);
  const ySpan = Math.max(Math.max(...yValues) - Math.min(...yValues), 0.02);
  const bounds = {
    minX: Math.min(...xValues) - xSpan * margin,
    maxX: Math.max(...xValues) + xSpan * margin,
    minY: Math.min(...yValues) - ySpan * margin,
    maxY: Math.max(...yValues) + ySpan * margin,
  };

  return createVoronoiCells(points, longitudeScale, bounds);
}

export function createMunicipalityBoundedInfluenceAreas(
  sites: CoordinateSite[],
  boundary: [number, number][],
): [number, number][][][] {
  if (!sites.length || boundary.length < 4) return sites.map(() => []);

  const meanLatitude = sites.reduce((sum, site) => sum + site.latitude, 0) / sites.length;
  const longitudeScale = Math.cos(meanLatitude * Math.PI / 180);
  const points = sites.map(site => ({
    x: site.longitude * longitudeScale,
    y: site.latitude,
  }));
  const boundaryPoints = boundary.map(([latitude, longitude]) => ({
    x: longitude * longitudeScale,
    y: latitude,
  }));
  const xValues = boundaryPoints.map(point => point.x);
  const yValues = boundaryPoints.map(point => point.y);
  const bounds = {
    minX: Math.min(...xValues),
    maxX: Math.max(...xValues),
    minY: Math.min(...yValues),
    maxY: Math.max(...yValues),
  };
  const cells = createVoronoiCells(points, longitudeScale, bounds);
  const boundaryRing = boundary.map(([latitude, longitude]) =>
    [longitude, latitude] as [number, number],
  );

  return cells.map(cell => {
    if (cell.length < 3) return [];
    const cellRing = cell.map(([latitude, longitude]) =>
      [longitude, latitude] as [number, number],
    );
    const clipped = polygonClipping.intersection(
      [boundaryRing],
      [cellRing],
    );
    return clipped.flatMap(polygon => {
      const exterior = polygon[0];
      if (exterior.length < 4) return [];
      return [exterior.map(([longitude, latitude]) => [latitude, longitude] as [number, number])];
    });
  });
}

export function isCoordinateInsideBoundary(
  latitude: number,
  longitude: number,
  boundary: [number, number][],
): boolean {
  let inside = false;
  for (let index = 0, previous = boundary.length - 1; index < boundary.length; previous = index++) {
    const [currentLatitude, currentLongitude] = boundary[index];
    const [previousLatitude, previousLongitude] = boundary[previous];
    const cross = (longitude - currentLongitude) * (previousLatitude - currentLatitude)
      - (latitude - currentLatitude) * (previousLongitude - currentLongitude);
    if (Math.abs(cross) < 1e-10
      && longitude >= Math.min(currentLongitude, previousLongitude) - 1e-10
      && longitude <= Math.max(currentLongitude, previousLongitude) + 1e-10
      && latitude >= Math.min(currentLatitude, previousLatitude) - 1e-10
      && latitude <= Math.max(currentLatitude, previousLatitude) + 1e-10) {
      return true;
    }

    const intersects = (currentLongitude > longitude) !== (previousLongitude > longitude)
      && latitude < (previousLatitude - currentLatitude)
        * (longitude - currentLongitude)
        / (previousLongitude - currentLongitude)
        + currentLatitude;
    if (intersects) inside = !inside;
  }
  return inside;
}

function createVoronoiCells(
  points: Point[],
  longitudeScale: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
): [number, number][][] {
  return points.map((site, index) => {
    let polygon: Point[] = [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
    ];

    points.forEach((other, otherIndex) => {
      if (otherIndex === index) return;
      const dx = other.x - site.x;
      const dy = other.y - site.y;
      const limit = other.x ** 2 + other.y ** 2 - site.x ** 2 - site.y ** 2;
      polygon = clipToHalfPlane(polygon, 2 * dx, 2 * dy, limit);
    });

    return polygon.map(point => [point.y, point.x / longitudeScale]);
  });
}

function clipToHalfPlane(
  polygon: Point[],
  coefficientX: number,
  coefficientY: number,
  limit: number,
): Point[] {
  if (!polygon.length) return [];
  const result: Point[] = [];
  for (let index = 0; index < polygon.length; index++) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    const currentValue = coefficientX * current.x + coefficientY * current.y - limit;
    const nextValue = coefficientX * next.x + coefficientY * next.y - limit;
    const currentInside = currentValue <= 1e-12;
    const nextInside = nextValue <= 1e-12;

    if (currentInside) result.push(current);
    if (currentInside !== nextInside) {
      const ratio = currentValue / (currentValue - nextValue);
      result.push({
        x: current.x + ratio * (next.x - current.x),
        y: current.y + ratio * (next.y - current.y),
      });
    }
  }
  return result;
}
