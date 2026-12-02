import proj4 from 'proj4';

const defs = {
  WGS84: '+proj=longlat +datum=WGS84 +no_defs',
  WGS84_36N: '+proj=utm +zone=36 +datum=WGS84 +units=m +no_defs',
  WGS84_35N: '+proj=utm +zone=35 +datum=WGS84 +units=m +no_defs',
  WGS84_36S: '+proj=utm +zone=36 +south +datum=WGS84 +units=m +no_defs',
  WGS84_35S: '+proj=utm +zone=35 +south +datum=WGS84 +units=m +no_defs',
};

// Accepts either projected Easting/Northing columns or geographic
// Longitude/Latitude columns. Geographic CSVs must use WGS84 (EPSG:4326).
export function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 4) {
    throw new Error('CSV needs a header and at least three boundary points.');
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(delimiter).map((value) => value.trim().toLowerCase().replace(/^"|"$/g, ''));
  const eastIndex = headers.findIndex((value) => ['easting', 'east', 'x'].includes(value));
  const northIndex = headers.findIndex((value) => ['northing', 'north', 'y'].includes(value));
  const longitudeIndex = headers.findIndex((value) => ['longitude', 'long', 'lon'].includes(value));
  const latitudeIndex = headers.findIndex((value) => ['latitude', 'lat'].includes(value));
  const pointIndex = headers.findIndex((value) => ['point', 'point_id', 'id', 'station', 'name'].includes(value));

  const geographic = eastIndex < 0 && northIndex < 0 && longitudeIndex >= 0 && latitudeIndex >= 0;
  if (!geographic && (eastIndex < 0 || northIndex < 0)) {
    throw new Error('CSV headers must contain Easting and Northing, or Longitude and Latitude.');
  }

  return lines.slice(1).map((line, index) => {
    const columns = line.split(delimiter).map((value) => value.trim().replace(/^"|"$/g, ''));
    return {
      point: pointIndex >= 0 ? (columns[pointIndex] || `P${index + 1}`) : `P${index + 1}`,
      // Internally, x is stored in easting; for WGS84 geographic input x = longitude.
      easting: columns[geographic ? longitudeIndex : eastIndex],
      // Internally, y is stored in northing; for WGS84 geographic input y = latitude.
      northing: columns[geographic ? latitudeIndex : northIndex],
      coordinateType: geographic ? 'geographic' : 'projected',
    };
  });
}

export function convertPoints(rows, crs) {
  if (!defs[crs]) {
    throw new Error('Unsupported or unspecified coordinate system. Confirm the datum and zone from the survey plan.');
  }
  if (!Array.isArray(rows) || rows.length < 3) {
    throw new Error('At least three boundary points are required.');
  }

  const seen = new Set();
  return rows.map((point, index) => {
    const x = Number(point.easting);
    const y = Number(point.northing);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`Invalid coordinate at point ${index + 1}. Check the CSV columns or enter the coordinates manually.`);
    }
    const key = `${x}:${y}`;
    if (seen.has(key)) throw new Error('Duplicate boundary coordinates found.');
    seen.add(key);

    // WGS84 geographic coordinates are supplied as longitude (x), latitude (y).
    if (crs === 'WGS84') {
      if (Math.abs(x) > 180 || Math.abs(y) > 90) {
        throw new Error(`Point ${index + 1} does not look like WGS84 longitude/latitude. Check the selected CRS.`);
      }
      return { point: point.point || `P${index + 1}`, easting: x, northing: y, lat: y, lng: x };
    }

    const [lng, lat] = proj4(defs[crs], defs.WGS84, [x, y]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new Error(`Point ${index + 1} is outside valid geographic limits.`);
    }
    return { point: point.point || `P${index + 1}`, easting: x, northing: y, lat, lng };
  });
}
