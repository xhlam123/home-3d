// 4-Room HDB — Calibrated Exact Coordinates & Room Data
// Coordinate system (Three.js meters, Y-up, 1.000 m = 1,000 mm):
//   Matches every furniture coordinate from the user's design while displaying official HDB floorplan dimensions.

export const FLOORPLAN_META = {
  unitName: '4-Room HDB',
  officialWidthMm: 12555,
  officialDepthMm: 9150,
  ceilingHeightMm: 2600,
  widthM: 12.718,
  depthM: 9.174,
  heightM: 2.600,
};

export const ROOMS = [
  {
    id: 'whole',
    name: 'Whole Unit',
    shortName: 'Whole Unit',
    officialDimMm: '12,555 × 9,150',
    areaSqm: 93.0,
    bounds: { x0: 0, z0: 0, x1: 12.718, z1: 9.174 },
    orbitPos: [15.6, 13.8, 17.5],
    orbitTarget: [5.1, 0.7, 4.6],
    walkPos: [10.0, 1.65, 5.1],
    walkLookAt: [11.4, 1.25, 2.8],
  },
  {
    id: 'living',
    name: 'Living / Dining',
    shortName: 'Living / Dining',
    officialDimMm: '3,350 × 5,105*',
    areaSqm: 23.8,
    bounds: { x0: 9.24, z0: 1.37, x1: 12.53, z1: 5.10 },
    center: [10.85, 3.25],
    orbitPos: [6.8, 4.1, 6.2],
    orbitTarget: [11.0, 0.9, 3.0],
    walkPos: [9.65, 1.65, 4.45],
    walkLookAt: [12.2, 1.25, 2.85],
  },
  {
    id: 'shelter',
    name: 'Bomb Shelter Carpentry',
    shortName: 'Bomb Shelter',
    officialDimMm: '1,625 × 2,800',
    areaSqm: 4.5,
    bounds: { x0: 10.94, z0: 5.10, x1: 12.72, z1: 7.92 },
    center: [11.82, 6.50],
    orbitPos: [8.2, 3.3, 8.2],
    orbitTarget: [10.95, 1.2, 6.15],
    walkPos: [9.85, 1.65, 6.60],
    walkLookAt: [10.95, 1.3, 6.05],
  },
  {
    id: 'main_bed',
    name: 'Main Bedroom',
    shortName: 'Main Bedroom',
    officialDimMm: '3,100 × 4,700',
    areaSqm: 14.2,
    bounds: { x0: 0.31, z0: 0.16, x1: 3.11, z1: 4.70 },
    center: [1.70, 2.35],
    orbitPos: [3.9, 4.3, 5.6],
    orbitTarget: [1.55, 0.85, 2.35],
    walkPos: [2.60, 1.65, 3.95],
    walkLookAt: [1.15, 1.15, 2.15],
  },
  {
    id: 'bed2',
    name: 'Bedroom 2',
    shortName: 'Bedroom 2',
    officialDimMm: '3,102 × 3,600',
    areaSqm: 10.6,
    bounds: { x0: 3.22, z0: 0.16, x1: 6.11, z1: 3.59 },
    center: [4.66, 1.80],
    orbitPos: [5.4, 4.1, 4.8],
    orbitTarget: [4.66, 0.7, 1.8],
    walkPos: [5.45, 1.65, 3.05],
    walkLookAt: [4.30, 1.2, 1.0],
  },
  {
    id: 'bed3',
    name: 'Bedroom 3 (Study)',
    shortName: 'Bedroom 3',
    officialDimMm: '3,003 × 3,600',
    areaSqm: 10.4,
    bounds: { x0: 6.23, z0: 0.16, x1: 9.12, z1: 3.59 },
    center: [7.35, 1.80],
    orbitPos: [6.4, 4.1, 5.1],
    orbitTarget: [7.70, 0.85, 1.85],
    walkPos: [7.05, 1.65, 3.10],
    walkLookAt: [7.95, 1.25, 1.4],
  },
  {
    id: 'dining',
    name: 'Dining & Coffee Bar',
    shortName: 'Dining Area',
    officialDimMm: '3,500 × 2,100*',
    areaSqm: 7.4,
    bounds: { x0: 5.75, z0: 4.70, x1: 9.24, z1: 6.66 },
    center: [7.60, 5.55],
    orbitPos: [10.4, 3.6, 3.8],
    orbitTarget: [7.35, 0.85, 5.95],
    walkPos: [9.55, 1.65, 4.95],
    walkLookAt: [6.40, 1.10, 5.95],
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    shortName: 'Kitchen',
    officialDimMm: '3,580 × 2,500*',
    areaSqm: 10.8,
    bounds: { x0: 5.75, z0: 6.40, x1: 8.90, z1: 8.85 },
    center: [7.35, 7.15],
    orbitPos: [6.4, 4.1, 4.4],
    orbitTarget: [7.55, 0.95, 7.75],
    walkPos: [6.65, 1.65, 6.25],
    walkLookAt: [7.75, 1.2, 8.35],
  },
  {
    id: 'bath1',
    name: 'Bath / WC 1 (Master)',
    shortName: 'Bath / WC 1',
    officialDimMm: '2,340 × 1,950',
    areaSqm: 4.2,
    bounds: { x0: 1.16, z0: 4.81, x1: 3.42, z1: 6.56 },
    center: [2.29, 5.68],
    orbitPos: [2.35, 3.7, 4.1],
    orbitTarget: [2.29, 0.9, 5.68],
    walkPos: [2.55, 1.65, 5.15],
    walkLookAt: [1.80, 1.2, 6.10],
  },
  {
    id: 'bath2',
    name: 'Bath / WC 2 (Common)',
    shortName: 'Bath / WC 2',
    officialDimMm: '2,225 × 1,950',
    areaSqm: 4.0,
    bounds: { x0: 3.52, z0: 4.81, x1: 5.37, z1: 6.56 },
    center: [4.45, 5.68],
    orbitPos: [4.5, 3.7, 4.1],
    orbitTarget: [4.45, 0.9, 5.68],
    walkPos: [4.65, 1.65, 5.15],
    walkLookAt: [4.15, 1.2, 6.15],
  },
  {
    id: 'service',
    name: 'Service Yard & Foyer',
    shortName: 'Service Yard',
    officialDimMm: 'Yard 1,470 · Foyer 1,725',
    areaSqm: 3.7,
    bounds: { x0: 4.29, z0: 6.66, x1: 5.64, z1: 8.85 },
    center: [4.96, 7.80],
    orbitPos: [4.95, 4.2, 11.4],
    orbitTarget: [5.0, 0.8, 7.8],
    walkPos: [4.95, 1.65, 7.35],
    walkLookAt: [4.95, 1.2, 8.70],
  },
  {
    id: 'corridor_common',
    name: 'Common Corridor & Lift Lobby',
    shortName: 'Corridor',
    officialDimMm: 'Corridor & Lobby',
    areaSqm: 68.0,
    bounds: { x0: 6.95, z0: 7.92, x1: 20.85, z1: 21.75 },
    center: [13.5, 14.2],
    orbitPos: [14.5, 22.0, 34.0],
    orbitTarget: [13.2, 0.8, 13.5],
    walkPos: [10.03, 1.65, 9.65],
    walkLookAt: [16.50, 1.35, 11.20],
  },
];

export const OFFICIAL_HDB_DIMENSIONS = [
  // Top total width
  { a: [0.0, 0.04, -1.25], b: [12.718, 0.04, -1.25], mm: 12555, isTotal: true, note: 'Total Width' },
  // Top room breakdown (3100 + 3102 + 3003 + 3350 = 12,555 mm)
  { a: [0.0, 0.04, -0.60], b: [3.109, 0.04, -0.60], mm: 3100 },
  { a: [3.109, 0.04, -0.60], b: [6.229, 0.04, -0.60], mm: 3102 },
  { a: [6.229, 0.04, -0.60], b: [9.236, 0.04, -0.60], mm: 3003 },
  { a: [9.236, 0.04, -0.60], b: [12.718, 0.04, -0.60], mm: 3350 },

  // Left total depth
  { a: [-1.25, 0.04, 0.0], b: [-1.25, 0.04, 9.174], mm: 9150, isTotal: true },
  { a: [-0.60, 0.04, 0.0], b: [-0.60, 0.04, 4.701], mm: 4700 },
  { a: [-0.60, 0.04, 4.701], b: [-0.60, 0.04, 6.661], mm: 1950 },
  { a: [-0.60, 0.04, 6.661], b: [-0.60, 0.04, 9.174], mm: 2500 },

  // Right total depth
  { a: [13.92, 0.04, 0.0], b: [13.92, 0.04, 9.174], mm: 9150, isTotal: true },
  { a: [13.28, 0.04, 0.0], b: [13.28, 0.04, 1.370], mm: 1370 },
  { a: [13.28, 0.04, 1.370], b: [13.28, 0.04, 5.104], mm: 3735 },
  { a: [13.28, 0.04, 5.104], b: [13.28, 0.04, 7.920], mm: 2800 },
  { a: [13.28, 0.04, 7.920], b: [13.28, 0.04, 9.174], mm: 1245 },

  // Bottom breakdown
  { a: [0.858, 0.04, 9.75], b: [4.167, 0.04, 9.75], mm: 3295 },
  { a: [4.167, 0.04, 9.75], b: [5.635, 0.04, 9.75], mm: 1470 },
  { a: [5.635, 0.04, 9.75], b: [9.234, 0.04, 9.75], mm: 3580 },
  { a: [9.234, 0.04, 9.75], b: [10.940, 0.04, 9.75], mm: 1725 },
  { a: [10.940, 0.04, 9.75], b: [12.718, 0.04, 9.75], mm: 1625 },

  // Interior key spans
  { a: [8.65, 0.05, 0.0], b: [8.65, 0.05, 3.595], mm: 3600 },
  { a: [8.65, 0.05, 3.595], b: [8.65, 0.05, 4.701], mm: 1100 },
  { a: [0.0, 0.05, 4.50], b: [1.165, 0.05, 4.50], mm: 1160 },
  { a: [1.165, 0.05, 4.50], b: [3.517, 0.05, 4.50], mm: 2340 },
  { a: [3.517, 0.05, 4.50], b: [5.743, 0.05, 4.50], mm: 2225 },

  // Ceiling height
  { a: [13.02, 0.0, 1.370], b: [13.02, 2.600, 1.370], mm: 2600, note: 'Ceiling H' },
];

export function detectRoomAt(x, z) {
  if (x >= 0 && x < 3.15 && z >= 0 && z < 4.72) return 'Main Bedroom';
  if (x >= 3.15 && x < 4.06 && z >= 3.60 && z < 4.72) return 'Main Bedroom';
  if (x >= 3.15 && x < 6.18 && z >= 0 && z < 3.60) return 'Bedroom 2';
  if (x >= 6.18 && x < 9.24 && z >= 0 && z < 3.60) return 'Bedroom 3 (Study)';
  if (x >= 4.06 && x < 9.24 && z >= 3.60 && z < 4.72) return 'Corridor';
  if (x >= 1.16 && x < 3.48 && z >= 4.72 && z < 6.65) return 'Bath / WC 1';
  if (x >= 3.48 && x < 5.75 && z >= 4.72 && z < 6.65) return 'Bath / WC 2';
  if (x >= 0.85 && x < 4.17 && z >= 6.65 && z <= 9.18) return 'Air-Con Ledge';
  if (x >= 4.17 && x < 5.70 && z >= 6.65 && z <= 9.18) return 'Service Yard';
  if (x >= 5.70 && x < 9.24 && z >= 4.72 && z < 6.65) return 'Dining Area';
  if (x >= 5.70 && x < 9.24 && z >= 6.65 && z <= 9.18) return 'Kitchen';
  if (x >= 10.94 && x <= 12.75 && z >= 5.10 && z <= 7.95) return 'Household Shelter';
  if (x >= 9.24 && x < 10.94 && z >= 5.10 && z <= 7.95) return 'Foyer / Entrance';
  if (x >= 9.24 && x <= 12.75 && z >= 1.37 && z < 5.10) return 'Living / Dining';
  if (x >= 12.75 && x <= 25.50 && z >= 0 && z <= 9.20) return 'Neighbour Unit (Shell)';
  if (x >= 15.00 && x <= 20.90 && z >= 10.50 && z <= 19.70) return 'Lift Lobby';
  if (x >= 9.55 && x <= 15.05 && z >= 13.45 && z <= 16.10) return 'Wash Area & Chutes';
  if (x >= 8.55 && x <= 15.05 && z >= 10.55 && z <= 13.45) return 'Staircase';
  if (x >= 6.95 && x <= 18.30 && ((z >= 7.92 && z <= 10.55) || (z >= 19.65 && z <= 21.75))) return 'Common Corridor';
  if (x >= 3.65 && x <= 18.65 && z >= 21.65 && z <= 29.10) return 'Neighbour Unit (Shell)';
  return 'Exterior / Overview';
}
