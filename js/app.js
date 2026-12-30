import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/CSS2DRenderer.js';
import { FLOORPLAN_META, ROOMS, OFFICIAL_HDB_DIMENSIONS, detectRoomAt } from './floorplanData.js';
import { createMaterialLibrary, createContactShadowTexture } from './materials.js';
import { buildArchitecture } from './architecture.js';
import { buildInteractiveMillwork } from './interactiveMillwork.js';
import { createCircuitManager, buildLegrandSwitches } from './switches.js';
import { buildStoreyCorridor } from './corridor.js';

// ============================================================================
// State & Configuration (View-Only + Handphone-Friendly Edition)
// ============================================================================
const IS_MOBILE = window.innerWidth <= 960 || window.matchMedia('(pointer: coarse)').matches;

const state = {
  mode: 'orbit',           // 'orbit' | 'walk' | 'plan'
  tool: 'none',
  unit: 'mm',              // 'mm' | 'cm' | 'm' | 'ft'
  theme: 'light',          // 'light' | 'dark'
  showDims: !IS_MOBILE,
  ceilingInOrbit: false,   // Open dollhouse on first load in Orbit so rooms are immediately visible!
  ceilingInWalk: true,     // Full HDB ceiling, coves, fans & backlit bath ceilings when walking inside!
  showCeiling: false,
  showCorridor: false,
  airconFocus: false,
  showRoomLabels: true,
  showFloorplanOverlay: false,
  floorplanOpacity: 0.65,
  cutHeightMm: 2750,
  eyeHeightMm: 1650,
  showGrid: true,
  showMinimap: !IS_MOBILE,
  activeRoomId: 'whole',

  // Scene objects & interactive doors
  objectEntries: [],
  doors: [],
  doorById: new Map(),
  categoryVisible: {},
  selectedEntry: null,

  // Unused in view-only mode (kept empty for safe shared helpers)
  tapeStart: null,
  measurements: [],
  measureNextId: 1,
  laserOrigin: null,
  laserHits: null,

  // Walkthrough & Touch Controls
  keys: new Set(),
  touchMove: { fwd: false, back: false, left: false, right: false },
  walkYaw: 0,
  walkPitch: 0,
  walkDragging: false,
  walkPointerId: null,
  lastMouse: { x: 0, y: 0 },
  pointerDownPos: { x: 0, y: 0 },
  pointerMoved: false,
  multiTouchOccurred: false,
  activePointers: new Set(),
  shiftHeld: false,

  // Smooth camera animation
  camAnim: null,
};

// ============================================================================
// Unit Formatting Helpers (Exact 1.000 m = 1,000 mm)
// ============================================================================
function formatLen(meters) {
  const mm = meters * 1000;
  if (state.unit === 'mm') return `${Math.round(mm).toLocaleString()} mm`;
  if (state.unit === 'cm') return `${(mm / 10).toFixed(1)} cm`;
  if (state.unit === 'm') return `${meters.toFixed(3)} m`;
  const totalIn = meters / 0.0254;
  const ft = Math.floor(totalIn / 12);
  const inches = totalIn - ft * 12;
  return `${ft}' ${inches.toFixed(1)}"`;
}

function formatMm(mm) {
  return formatLen(mm / 1000);
}

// ============================================================================
// Three.js Scene, Cameras, Renderers, Studio Lighting
// ============================================================================
const viewport = document.getElementById('viewport');
const labelLayer = document.getElementById('label-layer');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf2ede6);

const perspCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.05, 160);
perspCamera.position.set(15.4, 13.8, 17.4);

const orthoFrustum = 16.4;
const aspect = window.innerWidth / window.innerHeight;
const orthoCamera = new THREE.OrthographicCamera(
  (-orthoFrustum * aspect) / 2,
  (orthoFrustum * aspect) / 2,
  orthoFrustum / 2,
  -orthoFrustum / 2,
  0.1,
  80
);
orthoCamera.position.set(4.85, 22, 4.58);
orthoCamera.up.set(0, 0, -1);
orthoCamera.lookAt(4.85, 0, 4.58);

let activeCamera = perspCamera;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_MOBILE ? 1.75 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;
viewport.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
labelLayer.appendChild(labelRenderer.domElement);

// Custom Warm Luxury Interior IBL Environment (replaces cold bluish RoomEnvironment!)
// Gives glossy marble floors, sintered stone, bronze mirrors & smoked glass warm, lifelike reflections!
function buildWarmLuxuryEnvironment() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdcd1c3);

  // Soft warm cashmere studio enclosure walls
  const roomBox = new THREE.Mesh(
    new THREE.BoxGeometry(26, 12, 26),
    new THREE.MeshStandardMaterial({ color: 0xd4c6b5, roughness: 0.85, side: THREE.BackSide })
  );
  roomBox.position.y = 4;
  envScene.add(roomBox);

  // Warm 3000K glowing architectural ceiling coves & overhead softboxes
  const warmSoftbox = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.05, 1.60) });
  const warmCove = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.65, 1.55) });
  const daylightWin = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.52, 2.38) });

  const addPanel = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    envScene.add(m);
  };
  addPanel(14, 0.2, 10, 0, 9.6, 0, warmSoftbox);
  addPanel(16, 0.3, 1.0, 0, 9.2, -9, warmCove);
  addPanel(16, 0.3, 1.0, 0, 9.2, 9, warmCove);
  addPanel(1.0, 0.3, 16, -9, 9.2, 0, warmCove);
  addPanel(1.0, 0.3, 16, 9, 9.2, 0, warmCove);
  // Warm daylight window softbox on North side & subtle warm pendant orbs for bronze-mirror reflections!
  addPanel(12, 6, 0.3, 0, 4.5, -12.4, daylightWin);
  for (const px of [-2.4, 0, 2.4]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 16), warmCove);
    orb.position.set(px, 6.2, 3.0);
    envScene.add(orb);
  }
  return envScene;
}

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(buildWarmLuxuryEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.68;

// Warm Architectural 3000K + Soft Daylight Lighting Rig (cozy, rich depth — zero flat bluish wash!)
const hemiLight = new THREE.HemisphereLight(0xfff6ea, 0xc4b099, 0.62);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.24);
sunLight.position.set(15, 20, -10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(IS_MOBILE ? 1024 : 2048, IS_MOBILE ? 1024 : 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 55;
sunLight.shadow.camera.left = -12;
sunLight.shadow.camera.right = 16;
sunLight.shadow.camera.top = 14;
sunLight.shadow.camera.bottom = -12;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.025;
sunLight.shadow.radius = 3.5;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xffe7c9, 0.32);
fillLight.position.set(-10, 13, 15);
scene.add(fillLight);

// Layered 3000K Warm Architectural Interior Glows across every room (linked to Legrand Wall Switches!)
const roomLights = {};
const addWarmPool = (key, x, y, z, colorHex, intensity, distance) => {
  const pl = new THREE.PointLight(colorHex, intensity, distance, 1.65);
  pl.position.set(x, y, z);
  scene.add(pl);
  if (!roomLights[key]) roomLights[key] = [];
  roomLights[key].push({ light: pl, baseIntensity: intensity });
  return pl;
};
addWarmPool('living_fan_light',   10.82, 2.30, 3.12, 0xffe0b2, 1.05, 8.5);
addWarmPool('living_cove',        11.65, 2.48, 2.35, 0xffd596, 0.72, 4.8);
addWarmPool('living_cove',        11.88, 2.48, 4.05, 0xffd596, 0.65, 4.6);
addWarmPool('dining_light',        7.90, 1.86, 5.30, 0xffd79e, 1.25, 7.5);
addWarmPool('kitchen_backsplash',  6.25, 1.38, 8.66, 0xffd288, 0.85, 3.2);
addWarmPool('kitchen_backsplash',  7.52, 1.48, 8.66, 0xffd288, 0.88, 3.4);
addWarmPool('kitchen_backsplash',  8.35, 1.38, 8.66, 0xffd288, 0.72, 3.0);
addWarmPool('kitchen_track',       7.10, 2.35, 7.82, 0xffe0b2, 0.75, 5.2);
addWarmPool('yard_light',          4.95, 2.35, 7.78, 0xffe2ba, 0.55, 4.2);
addWarmPool('coffee_lights',       6.25, 1.52, 5.72, 0xffd390, 0.72, 4.8);
addWarmPool('foyer_lights',       10.02, 2.36, 6.35, 0xffdfb0, 0.85, 6.2);
addWarmPool('corridor_lights',     6.70, 2.38, 4.15, 0xffe1b8, 0.65, 6.5);
addWarmPool('shelter_light',      11.78, 2.35, 6.42, 0xffe8c8, 0.68, 4.2);
addWarmPool('mbr_fan_light',       1.75, 2.26, 1.85, 0xffe0b4, 0.92, 7.5);
addWarmPool('mbr_aisle_lights',    2.85, 2.26, 3.85, 0xffe0b4, 0.55, 4.2);
addWarmPool('bed2_fan_light',      4.65, 2.30, 1.85, 0xffe2ba, 0.75, 6.5);
addWarmPool('bed3_fan_light',      7.55, 2.30, 1.85, 0xffe2ba, 0.78, 6.5);
addWarmPool('bed3_desk_lights',    7.65, 2.25, 0.92, 0xffe4bc, 0.50, 3.5);
addWarmPool('bath1_lights',        2.45, 2.20, 5.75, 0xffe0b0, 0.92, 5.5);
addWarmPool('bath2_lights',        4.55, 2.20, 5.75, 0xffe0b0, 0.92, 5.5);
addWarmPool('mbr_wardrobe_lights', 0.92, 1.75, 3.06, 0xffc675, 0.95, 3.2);
addWarmPool('mbr_wardrobe_lights', 1.25, 1.75, 4.35, 0xffc675, 1.05, 3.6);

// Controls
const controls = new OrbitControls(perspCamera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 0.4;
controls.maxDistance = 42;
controls.target.set(5.1, 0.7, 4.6);
controls.update();

// Horizontal Section Cutaway Plane (clips anything above cutHeightMm)
const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10.0);

// ============================================================================
// Architectural Grid, Upright Vector Blueprint Overlay, CAD Dims & Room Labels
// ============================================================================
const gridGroup = new THREE.Group();
gridGroup.position.set(6.28, -0.064, 4.575);
const majorGrid = new THREE.GridHelper(28, 28, 0x94a3b8, 0xcbd5e1);
majorGrid.material.transparent = true;
majorGrid.material.opacity = 0.45;
gridGroup.add(majorGrid);

const groundMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd6, roughness: 0.96, metalness: 0.0 });
const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), groundMat);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.set(6.28, -0.070, 4.575);
groundPlane.receiveShadow = true;
scene.add(groundPlane);
scene.add(gridGroup);

// Draw crisp upright 2D architectural floorplan onto any canvas (used for BOTH 3D Plan Overlay & 2D Mini-Map!)
function drawVectorFloorplan(ctx, w, h, pad, darkMode = true) {
  const unitW = FLOORPLAN_META.widthM;
  const unitD = FLOORPLAN_META.depthM;
  const scale = Math.min((w - pad * 2) / unitW, (h - pad * 2) / unitD);
  const ox = (w - unitW * scale) / 2;
  const oy = (h - unitD * scale) / 2;

  const px = (x) => ox + x * scale;
  const py = (z) => oy + z * scale;
  const fillRectM = (x0, z0, x1, z1, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(px(x0), py(z0), (x1 - x0) * scale, (z1 - z0) * scale);
  };

  // Room floor zones
  const cBed = darkMode ? '#334155' : '#ede4d5';
  const cLiv = darkMode ? '#1e293b' : '#f5f2eb';
  const cBath = darkMode ? '#273449' : '#dde3e8';
  const cKit = darkMode ? '#253142' : '#e6e9ec';
  const cShlt = darkMode ? '#473626' : '#e6d3bd';
  const cOut = darkMode ? '#172030' : '#cfd6dc';

  fillRectM(0, 0, 3.11, 4.70, cBed);            // Main Bed
  fillRectM(3.11, 3.59, 4.06, 4.70, cBed);      // Main Bed jutted foyer
  fillRectM(3.11, 0, 6.202, 3.59, cBed);        // Bed 2
  fillRectM(6.202, 0, 9.205, 3.59, cBed);       // Bed 3
  fillRectM(4.06, 3.59, 9.205, 4.70, cLiv);     // Corridor
  fillRectM(9.205, 1.37, 12.555, 5.105, cLiv);  // Living / Dining
  fillRectM(5.625, 4.70, 9.205, 6.30, cLiv);    // Dining transition
  fillRectM(9.205, 5.105, 10.93, 7.65, cLiv);   // Foyer
  fillRectM(1.16, 4.70, 3.50, 6.65, cBath);     // Bath 1
  fillRectM(3.50, 4.70, 5.725, 6.65, cBath);    // Bath 2
  fillRectM(0.86, 6.65, 3.52, 7.79, cOut);      // Air-Con Ledge (3.0 m²)
  fillRectM(4.155, 6.65, 5.625, 9.15, cKit);    // Service Yard
  fillRectM(5.625, 6.28, 9.205, 9.15, cKit);    // Kitchen
  fillRectM(10.93, 5.105, 12.555, 7.905, cShlt);// Bomb Shelter

  // HDB Outdoor Drying Rack 6-pole symbol outside Service Yard West window
  ctx.strokeStyle = darkMode ? '#94a3b8' : '#475569';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const rx = 3.74 + i * 0.072;
    ctx.beginPath(); ctx.moveTo(px(rx), py(6.78)); ctx.lineTo(px(rx), py(8.73)); ctx.stroke();
  }

  // Subtle 1m CAD grid on blueprint overlay
  if (!darkMode) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= unitW; gx += 1.0) {
      ctx.beginPath(); ctx.moveTo(px(gx), py(0)); ctx.lineTo(px(gx), py(unitD)); ctx.stroke();
    }
    for (let gz = 0; gz <= unitD; gz += 1.0) {
      ctx.beginPath(); ctx.moveTo(px(0), py(gz)); ctx.lineTo(px(unitW), py(gz)); ctx.stroke();
    }
  }

  // Structural & interior walls (clean dark architectural strokes)
  const wallCol = darkMode ? '#cbd5e1' : '#1e293b';
  const rcCol = darkMode ? '#f8fafc' : '#0f172a';
  const carpCol = '#d97706';

  const drawWall = (x0, z0, x1, z1, col = wallCol) => fillRectM(x0, z0, x1, z1, col);
  drawWall(0, 0, 9.205, 0.20, rcCol);
  drawWall(0, 0, 0.20, 4.70, rcCol);
  drawWall(0, 4.55, 1.26, 4.75, rcCol);
  drawWall(1.06, 4.70, 1.26, 6.65, rcCol);
  drawWall(3.00, 0.20, 3.20, 2.35, rcCol);
  drawWall(3.05, 2.35, 3.15, 3.60, wallCol);
  drawWall(4.01, 3.59, 4.12, 3.70, wallCol); // Master door jutted north nib
  drawWall(4.01, 4.60, 4.12, 4.71, wallCol); // Master door jutted south nib
  drawWall(2.04, 4.64, 2.96, 4.70, '#38bdf8'); // Master toilet sliding glass door
  drawWall(6.15, 0.20, 6.25, 3.60, wallCol);
  drawWall(9.005, 0.20, 9.205, 3.65, rcCol);
  drawWall(3.15, 3.55, 5.18, 3.65, wallCol);
  drawWall(6.03, 3.55, 6.37, 3.65, wallCol);
  drawWall(7.22, 3.55, 9.005, 3.65, wallCol);
  drawWall(1.26, 4.65, 5.525, 4.75, wallCol);
  drawWall(3.45, 4.75, 3.55, 6.55, wallCol);
  drawWall(5.525, 4.65, 5.725, 6.65, rcCol);
  drawWall(1.26, 6.55, 5.525, 6.65, wallCol);
  drawWall(4.155, 6.65, 4.255, 9.15, wallCol);
  drawWall(5.635, 8.20, 5.750, 8.95, wallCol); // Left (South) solid wall beside Kitchen
  drawWall(5.665, 6.66, 5.720, 7.26, '#38bdf8'); // Right (North) fixed glass panel
  drawWall(5.675, 7.26, 5.710, 8.20, '#f59e0b'); // Center bifold glass door
  drawWall(4.155, 8.95, 9.205, 9.15, rcCol);
  drawWall(9.005, 6.20, 9.205, 9.15, rcCol);
  drawWall(9.205, 1.37, 12.555, 1.57, rcCol);
  drawWall(12.355, 1.37, 12.555, 5.105, rcCol);
  drawWall(9.205, 7.556, 9.402, 7.909, rcCol);
  drawWall(10.656, 7.562, 10.940, 7.920, rcCol);

  // Bomb Shelter RC Core (with exact right-angle stepped door rebates!) + Warm Carpentry Cladding + DB Box Accent
  drawWall(10.94, 5.104, 12.718, 5.368, rcCol);
  drawWall(12.446, 5.368, 12.718, 7.652, rcCol);
  drawWall(10.94, 7.652, 12.718, 7.920, rcCol);
  drawWall(10.94, 5.368, 11.00, 5.923, rcCol);
  drawWall(11.00, 5.368, 11.222, 5.967, rcCol); // North right-angle stepped rebate
  drawWall(10.94, 6.710, 11.00, 7.652, rcCol);
  drawWall(11.00, 6.646, 11.222, 7.652, rcCol); // South right-angle stepped rebate
  // Highlighted carpentry wrap + curved corner + DB box + right-of-TV cabinets + glass behind sofa
  drawWall(10.70, 5.10, 10.94, 6.865, carpCol);
  drawWall(10.70, 6.865, 10.94, 7.562, '#38bdf8'); // Dedicated HDB DB Box recess beside Big Main Door!
  drawWall(10.94, 5.05, 12.53, 5.13, '#38bdf8');
  drawWall(12.23, 3.34, 12.53, 5.10, carpCol);
  drawWall(5.75, 6.66, 7.10, 7.26, carpCol); // Extruded Kitchen Peninsula
  drawWall(5.74, 4.78, 6.22, 6.66, carpCol); // Coffee Bar Counter
  drawWall(9.12, 2.30, 9.24, 3.59, '#38bdf8');
  drawWall(7.51, 3.49, 9.24, 3.59, '#38bdf8');

  // Crisp upright room titles
  const labels = [
    ['MAIN BED', 1.60, 2.30],
    ['BED 2', 4.65, 1.85],
    ['BED 3', 7.65, 1.85],
    ['LIVING', 10.85, 3.25],
    ['BATH 1', 2.33, 5.65],
    ['BATH 2', 4.55, 5.65],
    ['KITCHEN', 7.40, 7.55],
    ['YARD', 4.90, 7.85],
    ['SHELTER', 11.74, 6.55],
    ['FOYER', 10.05, 6.45],
  ];
  ctx.fillStyle = darkMode ? 'rgba(226,232,240,0.85)' : 'rgba(15,23,42,0.72)';
  ctx.font = `700 ${Math.max(7, Math.round(scale * 0.42))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [text, lx, lz] of labels) {
    ctx.fillText(text, px(lx), py(lz));
  }

  return { ox, oy, scale };
}

// Crisp upright Blueprint Overlay Mesh on Floor (1:1 exact 12.555 x 9.150 m)
const blueprintCanvas = document.createElement('canvas');
blueprintCanvas.width = 1600;
blueprintCanvas.height = 1166;
const bpCtx = blueprintCanvas.getContext('2d');
bpCtx.fillStyle = '#ffffff';
bpCtx.fillRect(0, 0, blueprintCanvas.width, blueprintCanvas.height);
drawVectorFloorplan(bpCtx, blueprintCanvas.width, blueprintCanvas.height, 0, false);
const bpTex = new THREE.CanvasTexture(blueprintCanvas);
bpTex.colorSpace = THREE.SRGBColorSpace;
bpTex.anisotropy = 8;

const fpOverlayMat = new THREE.MeshBasicMaterial({
  map: bpTex,
  transparent: true,
  opacity: state.floorplanOpacity,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
});
const fpOverlayMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(FLOORPLAN_META.widthM, FLOORPLAN_META.depthM),
  fpOverlayMat
);
fpOverlayMesh.rotation.x = -Math.PI / 2;
fpOverlayMesh.position.set(FLOORPLAN_META.widthM / 2, 0.012, FLOORPLAN_META.depthM / 2);
fpOverlayMesh.visible = state.showFloorplanOverlay;
scene.add(fpOverlayMesh);

// Official HDB CAD Dimension Lines Group
const hdbDimsGroup = new THREE.Group();
const hdbDimLabels = [];
scene.add(hdbDimsGroup);

function buildHdbDimensions() {
  const lineMatTotal = new THREE.LineBasicMaterial({ color: 0x0284c7 });
  const lineMatSub = new THREE.LineBasicMaterial({ color: 0x475569 });

  for (const d of OFFICIAL_HDB_DIMENSIONS) {
    const pA = new THREE.Vector3(...d.a);
    const pB = new THREE.Vector3(...d.b);
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    const mat = d.isTotal ? lineMatTotal : lineMatSub;

    hdbDimsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA, pB]), mat));

    const perp = Math.abs(dir.y) > 0.5 * len
      ? new THREE.Vector3(1, 0, 0)
      : new THREE.Vector3(-dir.z, 0, dir.x).normalize();

    const tickSize = d.isTotal ? 0.16 : 0.11;
    for (const pt of [pA, pB]) {
      const t1 = pt.clone().addScaledVector(perp, tickSize);
      const t2 = pt.clone().addScaledVector(perp, -tickSize);
      hdbDimsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([t1, t2]), mat));
    }

    const div = document.createElement('div');
    div.className = 'cad-dim-label' + (d.isTotal ? ' total' : '');
    div.textContent = (d.note ? `${d.note}: ` : '') + formatMm(d.mm);
    const lbl = new CSS2DObject(div);
    lbl.position.lerpVectors(pA, pB, 0.5);
    lbl.position.y += 0.04;
    hdbDimsGroup.add(lbl);
    hdbDimLabels.push({ el: div, mm: d.mm, note: d.note });
  }
}
buildHdbDimensions();

// Room Name & Area 3D Labels
const roomLabelsGroup = new THREE.Group();
scene.add(roomLabelsGroup);

function buildRoomLabels() {
  for (const r of ROOMS) {
    if (!r.center) continue;
    const div = document.createElement('div');
    div.className = 'room-3d-label';
    div.innerHTML = `<div class="r-title">${r.shortName}</div><div class="r-sub">${r.areaSqm.toFixed(1)} m² · ${Math.round(r.areaSqm * 10.7639)} sqft</div>`;
    const lbl = new CSS2DObject(div);
    lbl.position.set(r.center[0], 2.86, r.center[1]);
    roomLabelsGroup.add(lbl);
  }
}
buildRoomLabels();

// ============================================================================
// Measurement & Selection Visual Helpers
// ============================================================================
const measureGroup = new THREE.Group();
scene.add(measureGroup);

const hoverReticle = new THREE.Mesh(
  new THREE.SphereGeometry(0.032, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xf59e0b, depthTest: false })
);
hoverReticle.renderOrder = 999;
hoverReticle.visible = false;
scene.add(hoverReticle);

const snapEdgeHighlight = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
  new THREE.LineBasicMaterial({ color: 0x38bdf8, depthTest: false })
);
snapEdgeHighlight.renderOrder = 997;
snapEdgeHighlight.visible = false;
scene.add(snapEdgeHighlight);

const snapBadgeEl = document.createElement('div');
snapBadgeEl.className = 'snap-3d-badge';
const snapBadgeObj = new CSS2DObject(snapBadgeEl);
snapBadgeObj.visible = false;
scene.add(snapBadgeObj);

const previewLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
  new THREE.LineBasicMaterial({ color: 0xfbbf24, depthTest: false })
);
previewLine.renderOrder = 998;
previewLine.visible = false;
scene.add(previewLine);

const previewLabelEl = document.createElement('div');
previewLabelEl.className = 'measure-3d-label';
const previewLabelObj = new CSS2DObject(previewLabelEl);
previewLabelObj.visible = false;
scene.add(previewLabelObj);

const laserGroup = new THREE.Group();
scene.add(laserGroup);

const selectionBox = new THREE.Box3Helper(new THREE.Box3(), 0x38bdf8);
selectionBox.visible = false;
scene.add(selectionBox);

// ============================================================================
// Build Complete Procedural 3D House (Zero SketchUp Dependency!)
// ============================================================================
const modelRoot = new THREE.Group();
scene.add(modelRoot);
let raycastMeshes = [];
let ceilingEntry = null;
let airconCtrl = null;
let circuitMgr = null;
let switchSys = null;
let corridorSys = null;
const corridorLights = [];
const airconLabelsGroup = new THREE.Group();
airconLabelsGroup.visible = false;
scene.add(airconLabelsGroup);

async function initHouseModel() {
  const statusEl = document.getElementById('loading-status');
  const barEl = document.getElementById('loading-bar');
  const detailEl = document.getElementById('loading-detail');

  try {
    statusEl.textContent = 'Building solid HDB walls, glass partition & Bomb Shelter carpentry…';
    barEl.style.width = '15%';

    const mats = createMaterialLibrary(cutPlane);
    circuitMgr = createCircuitManager(mats);
    Object.entries(roomLights).forEach(([cid, list]) => {
      list.forEach(({ light, baseIntensity }) => circuitMgr.registerPointLight(cid, light, baseIntensity));
    });
    const arch = buildArchitecture(mats, circuitMgr);
    const millwork = buildInteractiveMillwork(mats, circuitMgr);
    switchSys = buildLegrandSwitches(mats, circuitMgr);
    corridorSys = buildStoreyCorridor(mats);
    corridorSys.group.visible = state.showCorridor;
    modelRoot.add(corridorSys.group);
    corridorSys.group.traverse((ch) => { if (ch.isMesh) raycastMeshes.push(ch); });
    for (const [cx, cy, cz, inten, dist] of [
      [10.80, 2.35,  9.45, 0.85, 8.5],
      [15.60, 2.35,  9.55, 0.85, 8.5],
      [16.65, 2.35, 13.80, 0.95, 10.0],
      [16.65, 2.35, 17.80, 0.85, 9.0],
      [12.30, 2.35, 14.35, 0.72, 6.5],
      [11.20, 2.35, 20.85, 0.85, 9.5],
    ]) {
      const cpl = new THREE.PointLight(0xfff1dc, 0, dist, 1.65);
      cpl.position.set(cx, cy, cz);
      scene.add(cpl);
      corridorLights.push({ light: cpl, baseIntensity: inten });
    }
    scene.add(switchSys.highlightGroup);
    state.doors = [...arch.doors, ...millwork.doors];
    state.doors.forEach((d) => state.doorById.set(d.id, d));

    const registerEntry = (item) => {
      const idx = state.objectEntries.length;
      const box = new THREE.Box3().setFromObject(item.group);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);

      const pivot = new THREE.Group();
      pivot.name = `pivot_${idx}`;
      if (item.isArch || item.keepWorldOrigin) {
        pivot.add(item.group);
      } else {
        pivot.position.set(center.x, 0, center.z);
        item.group.position.set(-center.x, 0, -center.z);
        pivot.add(item.group);
      }
      modelRoot.add(pivot);

      const meshes = [];
      item.group.traverse((ch) => {
        if (ch.isMesh) {
          ch.userData.entryId = idx;
          meshes.push(ch);
          raycastMeshes.push(ch);
        }
      });

      if (!(item.category in state.categoryVisible)) {
        state.categoryVisible[item.category] = true;
      }

      state.objectEntries.push({
        id: idx,
        name: item.name,
        category: item.category,
        room: item.room,
        pivot,
        node: item.group,
        isArch: item.isArch,
        baseCenter: center.clone(),
        baseSize: size.clone(),
        origPos: pivot.position.clone(),
        origRotY: 0,
        visible: true,
        meshes,
      });
    };

    arch.entries.forEach((item) => {
      registerEntry(item);
      if (item.group === arch.ceilingGroup) {
        ceilingEntry = state.objectEntries[state.objectEntries.length - 1];
      }
    });
    airconCtrl = arch.airconCtrl;
    if (airconCtrl && airconCtrl.labelsSpec) {
      for (const spec of airconCtrl.labelsSpec) {
        const div = document.createElement('div');
        div.className = `aircon-3d-label kind-${spec.kind}`;
        div.innerHTML = `${spec.text}<small>${spec.sub}</small>`;
        const lbl = new CSS2DObject(div);
        lbl.position.set(...spec.pos);
        airconLabelsGroup.add(lbl);
      }
    }
    millwork.entries.forEach((m) => registerEntry({ ...m, isArch: true, keepWorldOrigin: true }));
    registerEntry({
      name: 'Legrand Switches & 20A Water Heater Switches',
      category: 'Lighting',
      room: 'Whole Unit',
      group: switchSys.group,
      isArch: true,
      keepWorldOrigin: true,
    });
    syncCeilingVisibility();

    statusEl.textContent = 'Loading your exact furniture, kitchen & wardrobe models…';
    barEl.style.width = '24%';

    const manRes = await fetch('./assets/furniture_manifest.json');
    const furnManifest = await manRes.json();

    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        './assets/furniture_exact.glb',
        resolve,
        (xhr) => {
          if (xhr.total > 0) {
            const pct = Math.min(95, 24 + Math.round((xhr.loaded / xhr.total) * 70));
            barEl.style.width = `${pct}%`;
            detailEl.textContent = `Furniture & fixtures: ${(xhr.loaded / 1048576).toFixed(1)} / ${(xhr.total / 1048576).toFixed(1)} MB`;
          }
        },
        reject
      );
    });

    const furnNodes = [...gltf.scene.children];
    furnNodes.forEach((node, i) => {
      const meta = (furnManifest.objects && furnManifest.objects[i]) || {
        name: node.name || `Furniture #${i}`,
        category: 'Furniture & Decor',
        room: 'Whole Unit',
      };
      // Bedroom 3 has been completely redesigned as a custom Dual-Study + Single Guest Room in interactiveMillwork.js!
      if (meta.room === 'Bedroom 3 (Study)') return;
      // Main Bedroom Dressing Table is now seamlessly built into the dark Master Wardrobe carpentry in interactiveMillwork.js!
      if (meta.name === 'Main Bedroom Dressing Table') return;
      // Master Bedroom Full-Length Mirror is now a custom backlit cloud-curvy mirror shifted cleanly clear of Bath 1 sliding door!
      if (meta.name === 'Master Bedroom Full-Length Mirror') return;
      // Road Bike has been moved into the Bomb Shelter as a custom 2021 Cannondale SuperSix EVO Hi-MOD (Lavender)!
      if (meta.name === 'Road Bike') return;
      // Foyer Shoe Cabinet is now an interactive 3-tier tilt-out walnut shoe cabinet in interactiveMillwork.js!
      if (meta.name === 'Foyer Shoe Cabinet') return;
      // Bath 1 & Bath 2 plain mirrors and bulky multi-pole towel racks are upgraded in interactiveMillwork.js!
      if (meta.name === 'Bath 1 Vanity Mirror' || meta.name === 'Bath 2 Vanity Mirror') return;
      if (meta.name === 'Bath 1 Wall Light' || meta.name === 'Bath 2 Wall Light') return;
      // TV Feature Wall Fluted Panels replaced by Full-Height Bookmatched Luxury Marble TV Wall in interactiveMillwork.js!
      if (meta.name === 'TV Feature Wall Fluted Panels') return;
      node.traverse((ch) => {
        if (ch.isMesh) {
          ch.castShadow = true;
          ch.receiveShadow = true;
          const ml = Array.isArray(ch.material) ? ch.material : [ch.material];
          ml.forEach((m) => {
            if (!m) return;
            m.clippingPlanes = [cutPlane];
            m.clipShadows = true;
            m.side = THREE.DoubleSide;
            // Quiet Modern Luxury GLB Tone Harmonizer:
            // Remove tacky yellow-gold brass accents on imported GLB mirrors/sconces/tables -> sleek brushed gunmetal!
            if (meta.name === 'Dressing Table Brass Mirror') {
              // Ensure Vanity Mirror glass face uses crystal-clear NORMAL silver mirror (not dark/tinted!),
              // while its brass outer rim becomes sleek matte charcoal-gunmetal!
              const isBrassRim = m.color && ((m.color.r - m.color.b) > 0.14 || m.color.r < 0.45);
              if (isBrassRim) {
                m.color.setHex(0x282624);
                m.metalness = 0.72;
                m.roughness = 0.30;
              } else {
                ch.material = mats.mirror;
                return;
              }
            } else if (m.color) {
              const { r, g, b } = m.color;
              const isGold = (r > 0.55 && g > 0.36 && b < 0.32 && (r - b) > 0.25);
              if (isGold && (m.metalness > 0.25 || meta.name.includes('Brass') || meta.name.includes('Sconce'))) {
                m.color.setHex(0x464b52);
                m.metalness = 0.78;
                m.roughness = 0.28;
              }
              // Replace amber wood frame on Foyer Wall Frame with sleek matte charcoal (minimal wood!)
              if (meta.name === 'Foyer Wall Frame' && !m.map && r > 0.40 && g > 0.22 && b < 0.25) {
                m.color.setHex(0x23272d);
                m.roughness = 0.42;
              }
            }
          });
        }
      });
      registerEntry({
        name: meta.name,
        category: meta.category,
        room: meta.room,
        group: node,
        isArch: false,
      });
      if (circuitMgr && (meta.name === 'Bath 1 Rain Shower Set' || meta.name === 'Bath 2 Rain Shower Set')) {
        const hCid = meta.name === 'Bath 1 Rain Shower Set' ? 'bath1_heater' : 'bath2_heater';
        const regObj = state.objectEntries[state.objectEntries.length - 1];
        const bc = regObj.baseCenter;
        const bs = regObj.baseSize;
        const hPos = [bc.x, bc.y + bs.y * 0.24, bc.z];
        circuitMgr.registerAnchor(hCid, hPos, 0.30, meta.name === 'Bath 1 Rain Shower Set' ? 'Bath 1 Instant Water Heater' : 'Bath 2 Instant Water Heater');
        const ledDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 14), mats.heaterPowerLedOn);
        ledDot.position.set(bc.x + bs.x * 0.32, bc.y + bs.y * 0.24, bc.z);
        modelRoot.add(ledDot);
        circuitMgr.registerVisible(hCid, ledDot);
      }
    });

    // Add soft baked ambient-occlusion contact shadows under major furniture & cabinetry (grounds objects in reality!)
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const addContactShadow = (cx, cz, w, d, op = 1.0) => {
      const sm = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        op === 1.0 ? shadowMat : shadowMat.clone()
      );
      if (op !== 1.0) sm.material.opacity = 0.62 * op;
      sm.rotation.x = -Math.PI / 2;
      sm.position.set(cx, 0.004, cz);
      modelRoot.add(sm);
    };
    addContactShadow(10.25, 3.20, 2.95, 2.35, 0.90); // Living Minotti Sofa + Coffee Tables
    addContactShadow(12.14, 2.42, 0.56, 1.90, 0.85); // Floating TV Console shadow
    addContactShadow(7.90,  5.30, 2.25, 1.65, 0.95); // Dining Table & 4 Chairs
    addContactShadow(6.42,  6.96, 1.55, 0.80, 0.70); // Kitchen Peninsula
    addContactShadow(5.98,  5.72, 0.65, 2.00, 0.70); // Coffee Bar Counter
    addContactShadow(1.68,  1.28, 2.30, 2.35, 0.90); // Main Bedroom King Bed
    addContactShadow(8.43,  1.33, 1.25, 2.15, 0.80); // Bedroom 3 Single Bed
    addContactShadow(6.65,  1.65, 1.15, 2.65, 0.65); // Bedroom 3 Dual Standing Desks & Chairs

    populateUI();
    updateAllUnitDisplays();
    // Apply mobile-first clean initial visibility states
    hdbDimsGroup.visible = state.showDims;
    document.getElementById('btn-dims').classList.toggle('active', state.showDims);
    document.getElementById('chk-hdb-dims').checked = state.showDims;
    document.getElementById('minimap-wrap').classList.toggle('hidden', !state.showMinimap);
    document.getElementById('chk-minimap').checked = state.showMinimap;
    if (IS_MOBILE) {
      document.getElementById('sidebar').classList.add('collapsed');
    }
    syncCeilingVisibility();
    barEl.style.width = '100%';
    detailEl.textContent = `12,555 × 9,150 mm · ${state.doors.length} interactive features ready`;
    setTimeout(() => {
      document.getElementById('loading-overlay').classList.add('fade-out');
    }, 200);
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Error initializing 3D house: ' + err.message;
  }
}

// ============================================================================
// Camera Modes & Smooth Room Fly-To
// ============================================================================
function setMode(newMode) {
  if (state.mode === newMode) return;
  const prevMode = state.mode;
  state.mode = newMode;
  state.camAnim = null;

  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === newMode);
  });

  const walkHelp = document.getElementById('walk-help');
  if (walkHelp) walkHelp.classList.toggle('hidden', newMode !== 'walk');
  const walkPad = document.getElementById('touch-walk-pad');
  if (walkPad) walkPad.classList.toggle('hidden', !(newMode === 'walk' && (IS_MOBILE || window.innerWidth <= 960)));
  // Hide floating 3D room badges while walking inside rooms so the interior view stays clean & immersive!
  roomLabelsGroup.visible = state.showRoomLabels && newMode !== 'walk';

  if (newMode === 'orbit') {
    activeCamera = perspCamera;
    perspCamera.fov = 48;
    perspCamera.updateProjectionMatrix();
    controls.object = perspCamera;
    controls.enabled = true;
    controls.enableRotate = true;
    controls.maxPolarAngle = Math.PI * 0.495;

    if (prevMode === 'walk') {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(perspCamera.quaternion);
      const tgt = perspCamera.position.clone().addScaledVector(fwd, 2.2);
      tgt.y = Math.max(0.5, Math.min(1.5, tgt.y));
      controls.target.copy(tgt);
      perspCamera.position.y = Math.max(2.6, perspCamera.position.y + 1.5);
    } else if (prevMode === 'plan') {
      const r = ROOMS.find((x) => x.id === state.activeRoomId) || ROOMS[0];
      animateCameraTo(new THREE.Vector3(...r.orbitPos), new THREE.Vector3(...r.orbitTarget), 650);
    }
    controls.update();
  } else if (newMode === 'walk') {
    activeCamera = perspCamera;
    perspCamera.fov = 62;
    perspCamera.updateProjectionMatrix();
    controls.enabled = false;

    const r = ROOMS.find((x) => x.id === state.activeRoomId) || ROOMS[0];
    const startPos = new THREE.Vector3(r.walkPos[0], state.eyeHeightMm / 1000, r.walkPos[2]);
    const lookTarget = new THREE.Vector3(...r.walkLookAt);

    if (prevMode === 'orbit') {
      const t = controls.target;
      if (t.x > 0.4 && t.x < 12.2 && t.z > 0.3 && t.z < 8.8) {
        startPos.set(t.x, state.eyeHeightMm / 1000, t.z);
        const dir = new THREE.Vector3().subVectors(t, perspCamera.position);
        dir.y = 0;
        if (dir.lengthSq() > 0.01) {
          dir.normalize();
          lookTarget.copy(startPos).addScaledVector(dir, 3);
          lookTarget.y = startPos.y - 0.1;
        }
      }
    }

    perspCamera.position.copy(startPos);
    setWalkLookAt(lookTarget);
  } else if (newMode === 'plan') {
    activeCamera = orthoCamera;
    updateOrthoFrustum();
    orthoCamera.position.set(4.85, 22, 4.58);
    orthoCamera.zoom = 1.0;
    orthoCamera.updateProjectionMatrix();
    controls.object = orthoCamera;
    controls.enabled = true;
    controls.enableRotate = false;
    controls.target.set(4.85, 0, 4.58);
    controls.update();
  }
  syncCeilingVisibility();
}

function setWalkLookAt(target) {
  const dir = new THREE.Vector3().subVectors(target, perspCamera.position).normalize();
  state.walkYaw = Math.atan2(-dir.x, -dir.z);
  state.walkPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95)), -Math.PI * 0.44, Math.PI * 0.44);
  applyWalkOrientation();
}

function applyWalkOrientation() {
  const euler = new THREE.Euler(state.walkPitch, state.walkYaw, 0, 'YXZ');
  perspCamera.quaternion.setFromEuler(euler);
}

function updateOrthoFrustum() {
  const a = window.innerWidth / window.innerHeight;
  orthoCamera.left = (-orthoFrustum * a) / 2;
  orthoCamera.right = (orthoFrustum * a) / 2;
  orthoCamera.top = orthoFrustum / 2;
  orthoCamera.bottom = -orthoFrustum / 2;
  orthoCamera.updateProjectionMatrix();
}

function animateCameraTo(toPos, toTarget, duration = 650) {
  if (state.mode === 'plan') setMode('orbit');
  if (state.mode === 'walk') {
    perspCamera.position.set(toPos.x, state.eyeHeightMm / 1000, toPos.z);
    setWalkLookAt(toTarget);
    return;
  }
  state.camAnim = {
    startTime: performance.now(),
    duration,
    fromPos: perspCamera.position.clone(),
    toPos: toPos.clone(),
    fromTarget: controls.target.clone(),
    toTarget: toTarget.clone(),
  };
}

function jumpToRoom(roomId) {
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return;
  if (roomId === 'corridor_common' && !state.showCorridor) {
    toggleCorridor(true);
  }
  state.activeRoomId = roomId;
  document.querySelectorAll('.room-btn, .mroom-pill').forEach((b) => b.classList.toggle('active', b.dataset.room === roomId));
  // Auto-collapse sidebar drawer on phones after picking a room so the user immediately sees the room!
  if (window.innerWidth <= 960) {
    document.getElementById('sidebar').classList.add('collapsed');
  }

  if (state.mode === 'walk') {
    perspCamera.position.set(room.walkPos[0], state.eyeHeightMm / 1000, room.walkPos[2]);
    setWalkLookAt(new THREE.Vector3(...room.walkLookAt));
  } else if (state.mode === 'plan') {
    const cx = room.center ? room.center[0] : 5.2;
    const cz = room.center ? room.center[1] : 4.58;
    orthoCamera.position.set(cx, 22, cz);
    controls.target.set(cx, 0, cz);
    orthoCamera.zoom = room.id === 'whole' ? 1.0 : 2.1;
    orthoCamera.updateProjectionMatrix();
    controls.update();
  } else {
    animateCameraTo(new THREE.Vector3(...room.orbitPos), new THREE.Vector3(...room.orbitTarget), 700);
  }
}

// ============================================================================
// Raycasting & Precision Measurement Suite (Tape + 4-Way Laser)
// ============================================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function getSurfaceHit(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, activeCamera);

  const visibleMeshes = raycastMeshes.filter((m) => {
    let cur = m;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  });

  const hits = raycaster.intersectObjects(visibleMeshes, false);
  const maxY = state.cutHeightMm / 1000 + 0.01;
  for (const h of hits) {
    if (h.point.y <= maxY) return h;
  }
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pt = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(floorPlane, pt)) return { point: pt, object: null };
  return null;
}

// ============================================================================
// Smart Geometric & Compass (N/S/E/W) Snapping Engine for Tape Measure (M)
// ============================================================================
const meshEdgeCache = new WeakMap();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vAB = new THREE.Vector3();
const _vAP = new THREE.Vector3();
const _vClosest = new THREE.Vector3();

function getMeshEdgePositions(mesh) {
  if (!mesh || !mesh.geometry) return null;
  const geom = mesh.geometry;
  if (meshEdgeCache.has(geom)) return meshEdgeCache.get(geom);

  let arr = null;
  try {
    const posAttr = geom.attributes && geom.attributes.position;
    if (posAttr && posAttr.count > 0) {
      // Use crease angle 22 deg for crisp architectural/furniture edges (no fake internal face diagonals)
      const angle = posAttr.count > 4000 ? 35 : 22;
      const edgesGeo = new THREE.EdgesGeometry(geom, angle);
      const ePos = edgesGeo.attributes && edgesGeo.attributes.position;
      if (ePos && ePos.count >= 2 && ePos.count <= 3200) {
        arr = new Float32Array(ePos.array);
      }
      edgesGeo.dispose();
    }
    // Fallback to clean 12-edge local bounding box for ultra-dense organic meshes
    if (!arr) {
      if (!geom.boundingBox) geom.computeBoundingBox();
      const bb = geom.boundingBox;
      if (bb) {
        const { min: n, max: x } = bb;
        arr = new Float32Array([
          n.x, n.y, n.z, x.x, n.y, n.z,  x.x, n.y, n.z, x.x, n.y, x.z,
          x.x, n.y, x.z, n.x, n.y, x.z,  n.x, n.y, x.z, n.x, n.y, n.z,
          n.x, x.y, n.z, x.x, x.y, n.z,  x.x, x.y, n.z, x.x, x.y, x.z,
          x.x, x.y, x.z, n.x, x.y, x.z,  n.x, x.y, x.z, n.x, x.y, n.z,
          n.x, n.y, n.z, n.x, x.y, n.z,  x.x, n.y, n.z, x.x, x.y, n.z,
          x.x, n.y, x.z, x.x, x.y, x.z,  n.x, n.y, x.z, n.x, x.y, x.z,
        ]);
      }
    }
  } catch (_) {
    arr = null;
  }

  meshEdgeCache.set(geom, arr);
  return arr;
}

function snapHitToGeometry(hit) {
  const rawPt = hit.point.clone();
  if (!hit.object || !hit.object.isMesh) {
    return { point: rawPt, snapType: 'surface', snapLabel: 'Surface', edgeSeg: null };
  }

  const edgeArr = getMeshEdgePositions(hit.object);
  if (!edgeArr || edgeArr.length < 6) {
    return { point: rawPt, snapType: 'surface', snapLabel: 'Surface', edgeSeg: null };
  }

  hit.object.updateWorldMatrix(true, false);
  const matWorld = hit.object.matrixWorld;
  const camDist = activeCamera.position.distanceTo(rawPt);
  const edgeTol = THREE.MathUtils.clamp(camDist * 0.016, 0.024, 0.085);
  const cornerTol = edgeTol * 1.35;

  let bestCornerDist = cornerTol;
  let bestCorner = null;
  let bestEdgeDist = edgeTol;
  let bestEdgePt = null;
  let bestEdgeA = null;
  let bestEdgeB = null;

  for (let i = 0; i < edgeArr.length; i += 6) {
    _vA.set(edgeArr[i], edgeArr[i + 1], edgeArr[i + 2]).applyMatrix4(matWorld);
    _vB.set(edgeArr[i + 3], edgeArr[i + 4], edgeArr[i + 5]).applyMatrix4(matWorld);

    const dA = _vA.distanceTo(rawPt);
    if (dA < bestCornerDist) {
      bestCornerDist = dA;
      bestCorner = _vA.clone();
    }
    const dB = _vB.distanceTo(rawPt);
    if (dB < bestCornerDist) {
      bestCornerDist = dB;
      bestCorner = _vB.clone();
    }

    _vAB.subVectors(_vB, _vA);
    const lenSq = _vAB.lengthSq();
    if (lenSq < 1e-8) continue;
    _vAP.subVectors(rawPt, _vA);
    const t = THREE.MathUtils.clamp(_vAP.dot(_vAB) / lenSq, 0, 1);
    _vClosest.copy(_vA).addScaledVector(_vAB, t);
    const dE = _vClosest.distanceTo(rawPt);
    if (dE < bestEdgeDist) {
      bestEdgeDist = dE;
      bestEdgePt = _vClosest.clone();
      bestEdgeA = _vA.clone();
      bestEdgeB = _vB.clone();
    }
  }

  if (bestCorner) {
    return { point: bestCorner, snapType: 'corner', snapLabel: 'Corner', edgeSeg: null };
  }
  if (bestEdgePt) {
    return { point: bestEdgePt, snapType: 'edge', snapLabel: 'Edge', edgeSeg: [bestEdgeA, bestEdgeB] };
  }
  return { point: rawPt, snapType: 'surface', snapLabel: 'Surface', edgeSeg: null };
}

function resolveTapePoint(hit, startPt) {
  const geom = snapHitToGeometry(hit);
  const raw = geom.point;
  if (!startPt) {
    return {
      point: raw,
      snapType: geom.snapType,
      snapLabel: geom.snapLabel,
      edgeSeg: geom.edgeSeg,
      dirLabel: null,
      lineColor: 0xfbbf24,
    };
  }

  const dx = raw.x - startPt.x;
  const dy = raw.y - startPt.y;
  const dz = raw.z - startPt.z;
  const totalLen = Math.hypot(dx, dy, dz);
  if (totalLen < 0.005) {
    return {
      point: raw,
      snapType: geom.snapType,
      snapLabel: geom.snapLabel,
      edgeSeg: geom.edgeSeg,
      dirLabel: null,
      lineColor: 0xfbbf24,
    };
  }

  // Automatic magnetic N/S/E/W/Vertical snapping within +/-10 deg (or forced at any angle while holding Shift)
  const autoSnapCos = Math.cos(THREE.MathUtils.degToRad(10));
  const candidates = state.mode === 'plan'
    ? (() => {
        const horiz = Math.hypot(dx, dz) || 1;
        return [
          { axis: 'x', dot: dx / horiz, label: 'EAST (E)', color: 0x10b981 },
          { axis: 'x', dot: -dx / horiz, label: 'WEST (W)', color: 0x10b981 },
          { axis: 'z', dot: dz / horiz, label: 'SOUTH (S)', color: 0x38bdf8 },
          { axis: 'z', dot: -dz / horiz, label: 'NORTH (N)', color: 0x38bdf8 },
        ];
      })()
    : [
        { axis: 'x', dot: dx / totalLen, label: 'EAST (E)', color: 0x10b981 },
        { axis: 'x', dot: -dx / totalLen, label: 'WEST (W)', color: 0x10b981 },
        { axis: 'z', dot: dz / totalLen, label: 'SOUTH (S)', color: 0x38bdf8 },
        { axis: 'z', dot: -dz / totalLen, label: 'NORTH (N)', color: 0x38bdf8 },
        { axis: 'y', dot: dy / totalLen, label: 'UP (H)', color: 0xa855f7 },
        { axis: 'y', dot: -dy / totalLen, label: 'DOWN (H)', color: 0xa855f7 },
      ];

  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].dot > best.dot) best = candidates[i];
  }

  if (state.shiftHeld || best.dot >= autoSnapCos) {
    const snapped = startPt.clone();
    if (best.axis === 'x') snapped.x = raw.x;
    else if (best.axis === 'z') snapped.z = raw.z;
    else snapped.y = raw.y;
    return {
      point: snapped,
      snapType: geom.snapType,
      snapLabel: geom.snapLabel,
      edgeSeg: geom.edgeSeg,
      dirLabel: best.label,
      lineColor: best.color,
    };
  }

  return {
    point: raw,
    snapType: geom.snapType,
    snapLabel: geom.snapLabel,
    edgeSeg: geom.edgeSeg,
    dirLabel: null,
    lineColor: 0xfbbf24,
  };
}

function hideTapePreview() {
  state.tapeStart = null;
  previewLine.visible = false;
  previewLabelObj.visible = false;
  snapEdgeHighlight.visible = false;
  snapBadgeObj.visible = false;
}

function removeGroupWithLabels(parent, child) {
  if (!child) return;
  child.traverse((obj) => {
    if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
      obj.element.parentNode.removeChild(obj.element);
    }
    if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m && m.dispose && m.dispose());
      else if (obj.material.dispose) obj.material.dispose();
    }
  });
  parent.remove(child);
}

function setTool(newTool) {
  const prevTool = state.tool;
  state.tool = state.tool === newTool ? 'none' : newTool;
  hideTapePreview();
  hoverReticle.visible = false;

  // Exiting Tape mode (via M again, Esc, or Tape button) cleanly removes placed tape measurements!
  if (prevTool === 'tape' && state.tool !== 'tape') {
    clearTapeMeasurements();
  }

  document.getElementById('btn-measure').classList.toggle('active', state.tool === 'tape');
  updateToolBanner();
  if (state.tool === 'tape') {
    renderer.domElement.style.cursor = 'crosshair';
    switchSidebarTab('measure');
  } else {
    renderer.domElement.style.cursor = 'default';
  }
}

function updateToolBanner() {
  const banner = document.getElementById('tool-banner');
  const bannerText = document.getElementById('tool-banner-text');
  if (state.airconFocus) {
    banner.classList.remove('hidden');
    bannerText.innerHTML = '<strong>Air-Con Focus:</strong> <span style="color:#7dd3fc">Blue</span> = Units &amp; Condenser · <span style="color:#22d3ee">Cyan</span> = Trunking · <span style="color:#6ee7b7">Green</span> = Drains';
  } else {
    banner.classList.add('hidden');
  }
}

let tapToastTimer = null;
function showTapToast(msg) {
  const el = document.getElementById('tap-toast');
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(tapToastTimer);
  tapToastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function toggleAirconFocus(forceVal) {
  state.airconFocus = forceVal !== undefined ? forceVal : !state.airconFocus;
  if (airconCtrl) airconCtrl.setHighlight(state.airconFocus);
  airconLabelsGroup.visible = state.airconFocus;
  const btn = document.getElementById('btn-aircon');
  if (btn) btn.classList.toggle('active-aircon', state.airconFocus);
  const chk = document.getElementById('chk-aircon-focus');
  if (chk) chk.checked = state.airconFocus;
  updateToolBanner();
}

function addPermanentMeasurement(a, b, dirLabel = null, lineColor = 0xf59e0b) {
  const id = state.measureNextId++;
  const distM = a.distanceTo(b);
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const dz = Math.abs(b.z - a.z);

  const grp = new THREE.Group();
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([a, b]),
    new THREE.LineBasicMaterial({ color: lineColor, depthTest: false })
  );
  line.renderOrder = 995;
  grp.add(line);

  const dotGeo = new THREE.SphereGeometry(0.036, 14, 14);
  const dotMat = new THREE.MeshBasicMaterial({ color: lineColor, depthTest: false });
  for (const p of [a, b]) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.copy(p);
    dot.renderOrder = 996;
    grp.add(dot);
  }

  const el = document.createElement('div');
  el.className = 'measure-3d-label';
  const lbl = new CSS2DObject(el);
  lbl.position.lerpVectors(a, b, 0.5);
  lbl.position.y += 0.08;
  grp.add(lbl);

  measureGroup.add(grp);
  const rec = { id, a: a.clone(), b: b.clone(), distM, dx, dy, dz, dirLabel, group: grp, el };
  state.measurements.push(rec);
  updateMeasurementLabel(rec);
  renderMeasureList();
}

function updateMeasurementLabel(rec) {
  const dirPrefix = rec.dirLabel ? `${rec.dirLabel} · ` : '';
  rec.el.innerHTML = `${formatLen(rec.distM)}<small>${dirPrefix}ΔX ${formatLen(rec.dx)} · ΔZ ${formatLen(rec.dz)}${rec.dy > 0.015 ? ` · ΔH ${formatLen(rec.dy)}` : ''}</small>`;
}

function deleteMeasurement(id) {
  const idx = state.measurements.findIndex((m) => m.id === id);
  if (idx === -1) return;
  removeGroupWithLabels(measureGroup, state.measurements[idx].group);
  state.measurements.splice(idx, 1);
  renderMeasureList();
}

function clearTapeMeasurements() {
  while (state.measurements.length > 0) {
    removeGroupWithLabels(measureGroup, state.measurements.pop().group);
  }
  hideTapePreview();
  renderMeasureList();
}

function clearAllMeasurements() {
  clearTapeMeasurements();
  clearLaserVisuals();
}

function renderMeasureList() {
  const list = document.getElementById('measure-list');
  document.getElementById('measure-count').textContent = state.measurements.length;
  if (state.measurements.length === 0) {
    list.innerHTML = '<div class="empty-state">No measurements yet. Click <strong>Tape</strong> or press <kbd>M</kbd> to measure walls, walkways, or furniture gaps.</div>';
    return;
  }
  list.innerHTML = '';
  for (const m of state.measurements) {
    const row = document.createElement('div');
    row.className = 'measure-item';
    row.innerHTML = `
      <div class="measure-item-main">
        <div class="measure-dist">#${m.id} · ${formatLen(m.distM)}</div>
        <div class="measure-delta">ΔX ${formatLen(m.dx)} · ΔZ ${formatLen(m.dz)} · ΔH ${formatLen(m.dy)}</div>
      </div>
      <button class="measure-del" title="Delete">✕</button>
    `;
    row.querySelector('.measure-item-main').addEventListener('click', () => {
      const mid = new THREE.Vector3().lerpVectors(m.a, m.b, 0.5);
      animateCameraTo(mid.clone().add(new THREE.Vector3(2.2, 2.5, 2.2)), mid, 600);
    });
    row.querySelector('.measure-del').addEventListener('click', () => deleteMeasurement(m.id));
    list.appendChild(row);
  }
}

function clearLaserVisuals() {
  while (laserGroup.children.length > 0) {
    removeGroupWithLabels(laserGroup, laserGroup.children[0]);
  }
  state.laserOrigin = null;
  state.laserHits = null;
  document.getElementById('laser-readout').classList.add('hidden');
}

function runLaserProbe(hitPoint) {
  clearLaserVisuals();
  const origin = hitPoint.clone();
  if (origin.y < 0.15) origin.y = 0.95;
  state.laserOrigin = origin;

  const visibleMeshes = raycastMeshes.filter((m) => {
    let cur = m;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  });

  const dirs = [
    { key: 'nx', vec: new THREE.Vector3(-1, 0, 0), label: 'W', color: 0x34d399 },
    { key: 'px', vec: new THREE.Vector3(1, 0, 0),  label: 'E', color: 0x34d399 },
    { key: 'nz', vec: new THREE.Vector3(0, 0, -1), label: 'N', color: 0x38bdf8 },
    { key: 'pz', vec: new THREE.Vector3(0, 0, 1),  label: 'S', color: 0x38bdf8 },
    { key: 'ny', vec: new THREE.Vector3(0, -1, 0), label: 'Floor', color: 0xf59e0b },
    { key: 'py', vec: new THREE.Vector3(0, 1, 0),  label: 'Ceil', color: 0xf59e0b },
  ];

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x10b981, depthTest: false })
  );
  beacon.position.copy(origin);
  beacon.renderOrder = 997;
  laserGroup.add(beacon);

  const results = {};
  const probeRay = new THREE.Raycaster();
  probeRay.near = 0.03;
  probeRay.far = 15.0;

  for (const d of dirs) {
    probeRay.set(origin, d.vec);
    const hits = probeRay.intersectObjects(visibleMeshes, false);
    let hitDist = null;
    let endPt = null;

    if (hits.length > 0) {
      hitDist = hits[0].distance;
      endPt = hits[0].point.clone();
    } else if (d.key === 'ny') {
      hitDist = origin.y;
      endPt = new THREE.Vector3(origin.x, 0, origin.z);
    } else if (d.key === 'py') {
      hitDist = Math.max(0, 2.6 - origin.y);
      endPt = new THREE.Vector3(origin.x, 2.6, origin.z);
    }

    results[d.key] = hitDist;
    if (hitDist !== null && endPt) {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([origin, endPt]),
        new THREE.LineBasicMaterial({ color: d.color, depthTest: false })
      );
      line.renderOrder = 995;
      laserGroup.add(line);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 12, 12),
        new THREE.MeshBasicMaterial({ color: d.color, depthTest: false })
      );
      cap.position.copy(endPt);
      cap.renderOrder = 996;
      laserGroup.add(cap);

      if (d.key !== 'ny') {
        const el = document.createElement('div');
        el.className = 'laser-3d-label';
        el.textContent = `${d.label}: ${formatLen(hitDist)}`;
        const lbl = new CSS2DObject(el);
        lbl.position.lerpVectors(origin, endPt, 0.55);
        lbl.userData.laserKey = d.key;
        laserGroup.add(lbl);
      }
    }
  }

  state.laserHits = results;
  updateLaserReadoutUI();
}

function updateLaserReadoutUI() {
  const card = document.getElementById('laser-readout');
  if (!card) return;
  if (!state.laserHits) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  const r = state.laserHits;
  const fmt = (v) => (v !== null && v !== undefined ? formatLen(v) : 'Open');
  document.getElementById('lz-nx').textContent = fmt(r.nx);
  document.getElementById('lz-px').textContent = fmt(r.px);
  document.getElementById('lz-nz').textContent = fmt(r.nz);
  document.getElementById('lz-pz').textContent = fmt(r.pz);
  document.getElementById('lz-ny').textContent = fmt(r.ny);
  document.getElementById('lz-py').textContent = fmt(r.py);
  document.getElementById('lz-sx').textContent = (r.nx != null && r.px != null) ? formatLen(r.nx + r.px) : '—';
  document.getElementById('lz-sz').textContent = (r.nz != null && r.pz != null) ? formatLen(r.nz + r.pz) : '—';

  laserGroup.children.forEach((ch) => {
    if (ch.isCSS2DObject && ch.userData.laserKey) {
      const k = ch.userData.laserKey;
      const map = { nx: 'W', px: 'E', nz: 'N', pz: 'S', py: 'Ceil' };
      if (r[k] != null) ch.element.textContent = `${map[k]}: ${formatLen(r[k])}`;
    }
  });
}

// View-Only mode: object selection / editing disabled
function selectObject() {}
function renderObjectList() {}

function syncCeilingVisibility() {
  if (!ceilingEntry) return;
  const effectiveVisible = state.mode === 'plan'
    ? false
    : (state.mode === 'walk' ? state.ceilingInWalk : state.ceilingInOrbit);
  state.showCeiling = effectiveVisible;
  ceilingEntry.visible = effectiveVisible;
  ceilingEntry.pivot.visible = effectiveVisible;
  if (corridorSys && corridorSys.ceilingGroup) {
    corridorSys.ceilingGroup.visible = effectiveVisible;
  }
  const btn = document.getElementById('btn-ceiling');
  if (btn) btn.classList.toggle('active', effectiveVisible);
  const chk = document.getElementById('chk-ceiling');
  if (chk) chk.checked = effectiveVisible;
}

function toggleCeiling(forceVal) {
  const next = forceVal !== undefined ? forceVal : !state.showCeiling;
  if (state.mode === 'walk') state.ceilingInWalk = next;
  else state.ceilingInOrbit = next;
  syncCeilingVisibility();
}

function toggleCorridor(forceVal) {
  state.showCorridor = forceVal !== undefined ? forceVal : !state.showCorridor;
  if (corridorSys) {
    corridorSys.group.visible = state.showCorridor;
    syncCeilingVisibility();
  }
  for (const cl of corridorLights) {
    cl.light.intensity = state.showCorridor ? cl.baseIntensity : 0;
  }
  controls.maxDistance = state.showCorridor ? 75 : 42;
  const btn = document.getElementById('btn-corridor');
  if (btn) btn.classList.toggle('active', state.showCorridor);
  const chk = document.getElementById('chk-corridor');
  if (chk) chk.checked = state.showCorridor;
}

// ============================================================================
// Populate Sidebar & Mobile Quick-Jump Room Bar (View-Only)
// ============================================================================
function switchSidebarTab(tabName) {
  document.querySelectorAll('.stab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
}

function populateUI() {
  const roomGrid = document.getElementById('room-grid');
  const mobileBar = document.getElementById('mobile-room-bar');
  roomGrid.innerHTML = '';
  if (mobileBar) mobileBar.innerHTML = '';

  for (const r of ROOMS) {
    const btn = document.createElement('button');
    btn.className = 'room-btn' + (r.id === state.activeRoomId ? ' active' : '');
    btn.dataset.room = r.id;
    btn.innerHTML = `<span class="room-btn-name">${r.shortName}</span><span class="room-btn-dim">${r.areaSqm.toFixed(1)} m²</span>`;
    btn.addEventListener('click', () => jumpToRoom(r.id));
    roomGrid.appendChild(btn);

    if (mobileBar) {
      const pill = document.createElement('button');
      pill.className = 'mroom-pill' + (r.id === state.activeRoomId ? ' active' : '');
      pill.dataset.room = r.id;
      pill.textContent = r.shortName;
      pill.addEventListener('click', () => jumpToRoom(r.id));
      mobileBar.appendChild(pill);
    }
  }

  const dimsTable = document.getElementById('room-dims-table');
  dimsTable.innerHTML = '';
  for (const r of ROOMS) {
    if (r.id === 'whole') continue;
    const row = document.createElement('div');
    row.className = 'dim-row';
    row.innerHTML = `<span>${r.shortName}</span><span class="dim-row-val">${r.officialDimMm} mm</span>`;
    row.addEventListener('click', () => jumpToRoom(r.id));
    dimsTable.appendChild(row);
  }
}

function updateAllUnitDisplays() {
  for (const d of hdbDimLabels) {
    d.el.textContent = (d.note ? `${d.note}: ` : '') + formatMm(d.mm);
  }

  document.getElementById('stat-span').textContent = `${formatMm(12555)} × ${formatMm(9150)}`;
  document.getElementById('stat-ceil').textContent = formatMm(2600);
  document.getElementById('stat-corridor').textContent = formatMm(1100);
  document.getElementById('val-cutaway').textContent = state.cutHeightMm >= 2700 ? `Full (${formatMm(2600)})` : formatMm(state.cutHeightMm);
  document.getElementById('val-eye').textContent = formatMm(state.eyeHeightMm);
}

// ============================================================================
// Upright Vector 2D Mini-Map Radar (Zero Mirrored Text!)
// ============================================================================
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');
let miniTransform = { ox: 10, oy: 10, scale: 16 };

// Pre-render static vector map once onto offscreen canvas for crisp 60fps overlay
const miniStatic = document.createElement('canvas');
miniStatic.width = miniCanvas.width;
miniStatic.height = miniCanvas.height;
miniTransform = drawVectorFloorplan(miniStatic.getContext('2d'), miniStatic.width, miniStatic.height, 10, true);

function worldToMini(wx, wz) {
  return {
    x: miniTransform.ox + wx * miniTransform.scale,
    y: miniTransform.oy + wz * miniTransform.scale,
  };
}

function miniToWorld(mx, my) {
  return {
    x: (mx - miniTransform.ox) / miniTransform.scale,
    z: (my - miniTransform.oy) / miniTransform.scale,
  };
}

function drawMiniMap() {
  if (!state.showMinimap) return;
  const ctx = miniCtx;
  ctx.clearRect(0, 0, miniCanvas.width, miniCanvas.height);
  ctx.drawImage(miniStatic, 0, 0);

  const camPos = activeCamera.position;
  const p = worldToMini(camPos.x, camPos.z);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(activeCamera.quaternion);
  const angle = Math.atan2(fwd.z, fwd.x);

  if (state.mode !== 'plan') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, 26, angle - 0.45, angle + 0.45);
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  if (state.mode === 'orbit') {
    const t = worldToMini(controls.target.x, controls.target.z);
    ctx.beginPath();
    ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
  }
}

miniCanvas.addEventListener('click', (e) => {
  const rect = miniCanvas.getBoundingClientRect();
  const w = miniToWorld(e.clientX - rect.left, e.clientY - rect.top);
  if (state.mode === 'walk') {
    perspCamera.position.set(w.x, state.eyeHeightMm / 1000, w.z);
  } else if (state.mode === 'plan') {
    orthoCamera.position.set(w.x, 22, w.z);
    controls.target.set(w.x, 0, w.z);
    controls.update();
  } else {
    const offset = perspCamera.position.clone().sub(controls.target);
    const target = new THREE.Vector3(w.x, 0.9, w.z);
    animateCameraTo(target.clone().add(offset), target, 550);
  }
});

// ============================================================================
// Pointer, Touch, Keyboard & View-Only UI Event Bindings
// ============================================================================
let lastHoverTime = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  state.activePointers.add(e.pointerId);
  if (state.activePointers.size > 1) {
    state.multiTouchOccurred = true;
    state.walkDragging = false;
    return;
  }
  state.multiTouchOccurred = false;
  state.pointerDownPos = { x: e.clientX, y: e.clientY };
  state.pointerMoved = false;
  if (state.mode === 'walk' && (e.button === 0 || e.pointerType === 'touch')) {
    state.walkDragging = true;
    state.walkPointerId = e.pointerId;
    state.lastMouse = { x: e.clientX, y: e.clientY };
  }
});

window.addEventListener('pointermove', (e) => {
  const dx = e.clientX - state.pointerDownPos.x;
  const dy = e.clientY - state.pointerDownPos.y;
  const moveThreshSq = e.pointerType === 'touch' ? 81 : 25;
  if (dx * dx + dy * dy > moveThreshSq) state.pointerMoved = true;

  if (state.mode === 'walk' && state.walkDragging && e.pointerId === state.walkPointerId) {
    const mx = e.clientX - state.lastMouse.x;
    const my = e.clientY - state.lastMouse.y;
    state.lastMouse = { x: e.clientX, y: e.clientY };
    const sens = e.pointerType === 'touch' ? 0.0052 : 0.0042;
    state.walkYaw -= mx * sens;
    state.walkPitch = THREE.MathUtils.clamp(state.walkPitch - my * (sens * 0.9), -Math.PI * 0.44, Math.PI * 0.44);
    applyWalkOrientation();
    return;
  }

  if (e.pointerType === 'touch') return;
  const now = performance.now();
  if (now - lastHoverTime < 45) return;
  lastHoverTime = now;
  if (e.target !== renderer.domElement) {
    if (switchSys) switchSys.setHoveredGang(null);
    return;
  }

  const hit = getSurfaceHit(e.clientX, e.clientY);
  if (!hit && switchSys) switchSys.setHoveredGang(null);
  if (hit) {
    const swGangId = (hit.object && hit.object.userData.switchGangId) ? hit.object.userData.switchGangId : null;
    if (switchSys) switchSys.setHoveredGang(swGangId);
    const swGang = swGangId && switchSys ? switchSys.gangById.get(swGangId) : null;
    const swCir = swGang && circuitMgr ? circuitMgr.get(swGang.circuitId) : null;

    const isDoor = !swGang && hit.object && hit.object.userData.doorId;
    const doorObj = isDoor ? state.doorById.get(hit.object.userData.doorId) : null;
    const coordsEl = document.getElementById('live-coords');
    if (coordsEl) {
      coordsEl.textContent = swGang && swCir
        ? `Legrand ${swGang.stationName} · Gang ${swGang.gangIndex}/${swGang.gangTotal}: ${swGang.label} (${swCir.isOn ? 'ON' : 'OFF'}) — Click to toggle`
        : doorObj
          ? `${doorObj.name} · ${doorObj.hint || 'Click to interact'}`
          : `${detectRoomAt(hit.point.x, hit.point.z)} · Tap any switch, door, cabinet, curtain, or table to interact`;
    }
    renderer.domElement.style.cursor = (swGang || isDoor) ? 'pointer' : 'default';
  }
});

window.addEventListener('pointerup', (e) => {
  const wasMulti = state.multiTouchOccurred;
  state.activePointers.delete(e.pointerId);
  if (e.pointerId === state.walkPointerId) {
    state.walkDragging = false;
    state.walkPointerId = null;
  }
  if (state.activePointers.size === 0) state.multiTouchOccurred = false;

  if (wasMulti || e.target !== renderer.domElement || state.pointerMoved) return;
  if (e.pointerType !== 'touch' && e.button !== 0) return;

  const hit = getSurfaceHit(e.clientX, e.clientY);
  if (!hit) return;

  // Tap any individual Legrand switch gang to toggle its specific light(s), fan, or water heater!
  if (hit.object && hit.object.userData.switchGangId && switchSys && circuitMgr) {
    const gang = switchSys.gangById.get(hit.object.userData.switchGangId);
    if (gang) {
      const cir = circuitMgr.toggle(gang.circuitId);
      switchSys.refreshHoverLabels();
      if (cir) {
        showTapToast(`${gang.label} — ${cir.isOn ? 'ON' : 'OFF'}`);
      }
      return;
    }
  }

  // Tap any interactive door, cabinet, wardrobe, curtain, blind, dining table, or desk!
  if (hit.object && hit.object.userData.doorId) {
    const door = state.doorById.get(hit.object.userData.doorId);
    if (door) {
      door.toggle();
      showTapToast(door.name || 'Interacted');
      return;
    }
  }
});

window.addEventListener('pointercancel', (e) => {
  state.activePointers.delete(e.pointerId);
  if (e.pointerId === state.walkPointerId) {
    state.walkDragging = false;
    state.walkPointerId = null;
  }
  if (state.activePointers.size === 0) state.multiTouchOccurred = false;
});

// Touch Walk D-Pad Controls
document.querySelectorAll('.dpad-btn[data-dir]').forEach((btn) => {
  const dir = btn.dataset.dir;
  const setPressed = (val) => {
    state.touchMove[dir] = val;
    btn.classList.toggle('pressed', val);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.setPointerCapture(e.pointerId);
    setPressed(true);
  });
  btn.addEventListener('pointerup', (e) => { e.stopPropagation(); setPressed(false); });
  btn.addEventListener('pointercancel', () => setPressed(false));
  btn.addEventListener('lostpointercapture', () => setPressed(false));
});

renderer.domElement.addEventListener('dblclick', (e) => {
  if (state.mode !== 'orbit') return;
  const hit = getSurfaceHit(e.clientX, e.clientY);
  if (!hit) return;
  const dir = perspCamera.position.clone().sub(controls.target);
  const dist = Math.min(4.8, Math.max(2.2, dir.length() * 0.65));
  dir.normalize().multiplyScalar(dist);
  const newTarget = hit.point.clone();
  newTarget.y = Math.max(0.4, Math.min(1.8, newTarget.y));
  animateCameraTo(newTarget.clone().add(dir), newTarget, 550);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'Shift') state.shiftHeld = true;
  state.keys.add(e.code);

  if (e.key === '1') setMode('orbit');
  else if (e.key === '2') setMode('walk');
  else if (e.key === '3') setMode('plan');
  else if (e.key === 'l' || e.key === 'L') toggleAirconFocus();
  else if (e.key === 'h' || e.key === 'H') toggleHdbDims();
  else if (e.key === 'f' || e.key === 'F') toggleFloorplanOverlay();
  else if (e.key === 'o' || e.key === 'O') toggleCeiling();
  else if (e.key === 'c' || e.key === 'C') toggleCorridor();
  else if (e.key === 'u' || e.key === 'U') cycleUnit();
  else if (e.key === 'Escape') {
    if (!document.getElementById('ref-modal').classList.contains('hidden')) {
      document.getElementById('ref-modal').classList.add('hidden');
    } else if (state.airconFocus) {
      toggleAirconFocus(false);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') state.shiftHeld = false;
  state.keys.delete(e.code);
});

document.querySelectorAll('.mode-btn').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
document.querySelectorAll('.stab').forEach((btn) => btn.addEventListener('click', () => switchSidebarTab(btn.dataset.tab)));

document.getElementById('btn-aircon').addEventListener('click', () => toggleAirconFocus());
document.getElementById('chk-aircon-focus').addEventListener('change', (e) => toggleAirconFocus(e.target.checked));
document.getElementById('btn-ceiling').addEventListener('click', () => toggleCeiling());
document.getElementById('chk-ceiling').addEventListener('change', (e) => toggleCeiling(e.target.checked));
document.getElementById('btn-corridor').addEventListener('click', () => toggleCorridor());
document.getElementById('chk-corridor').addEventListener('change', (e) => toggleCorridor(e.target.checked));
document.getElementById('tool-banner-close').addEventListener('click', () => {
  if (state.airconFocus) toggleAirconFocus(false);
});

function toggleHdbDims(forceVal) {
  state.showDims = forceVal !== undefined ? forceVal : !state.showDims;
  hdbDimsGroup.visible = state.showDims;
  document.getElementById('btn-dims').classList.toggle('active', state.showDims);
  document.getElementById('chk-hdb-dims').checked = state.showDims;
}
document.getElementById('btn-dims').addEventListener('click', () => toggleHdbDims());
document.getElementById('chk-hdb-dims').addEventListener('change', (e) => toggleHdbDims(e.target.checked));

function toggleFloorplanOverlay(forceVal) {
  state.showFloorplanOverlay = forceVal !== undefined ? forceVal : !state.showFloorplanOverlay;
  fpOverlayMesh.visible = state.showFloorplanOverlay;
  const chk = document.getElementById('chk-floorplan');
  if (chk) chk.checked = state.showFloorplanOverlay;
}
document.getElementById('chk-floorplan').addEventListener('change', (e) => toggleFloorplanOverlay(e.target.checked));

function setUnit(u) {
  state.unit = u;
  document.querySelectorAll('.unit-btn').forEach((b) => b.classList.toggle('active', b.dataset.unit === u));
  updateAllUnitDisplays();
}
function cycleUnit() {
  const order = ['mm', 'cm', 'm', 'ft'];
  setUnit(order[(order.indexOf(state.unit) + 1) % order.length]);
}
document.querySelectorAll('.unit-btn').forEach((b) => b.addEventListener('click', () => setUnit(b.dataset.unit)));

document.getElementById('btn-theme').addEventListener('click', (e) => {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  if (state.theme === 'dark') {
    scene.background = new THREE.Color(0x0f172a);
    groundMat.color.setHex(0x1e293b);
    e.currentTarget.textContent = '☾';
  } else {
    scene.background = new THREE.Color(0xf2ede6);
    groundMat.color.setHex(0xe6dfd6);
    e.currentTarget.textContent = '☀';
  }
});

document.getElementById('btn-sidebar-toggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('collapsed');
});

function setCutaway(mm) {
  state.cutHeightMm = mm;
  cutPlane.constant = mm >= 2700 ? 10.0 : mm / 1000;
  document.getElementById('slider-cutaway').value = mm;
  document.getElementById('val-cutaway').textContent = mm >= 2700 ? `Full (${formatMm(2600)})` : formatMm(mm);
}
document.getElementById('slider-cutaway').addEventListener('input', (e) => setCutaway(Number(e.target.value)));
document.querySelectorAll('.chip[data-cut]').forEach((c) => c.addEventListener('click', () => setCutaway(Number(c.dataset.cut))));

function setEyeHeight(mm) {
  state.eyeHeightMm = THREE.MathUtils.clamp(mm, 850, 2100);
  document.getElementById('slider-eye').value = state.eyeHeightMm;
  document.getElementById('val-eye').textContent = formatMm(state.eyeHeightMm);
  if (state.mode === 'walk') perspCamera.position.y = state.eyeHeightMm / 1000;
}
document.getElementById('slider-eye').addEventListener('input', (e) => setEyeHeight(Number(e.target.value)));
document.querySelectorAll('.eye-chip').forEach((c) => c.addEventListener('click', () => setEyeHeight(Number(c.dataset.eye))));

document.getElementById('slider-exposure').addEventListener('input', (e) => {
  const v = Number(e.target.value);
  renderer.toneMappingExposure = v;
  document.getElementById('val-exposure').textContent = v.toFixed(2);
});

document.getElementById('chk-grid').addEventListener('change', (e) => {
  state.showGrid = e.target.checked;
  gridGroup.visible = state.showGrid;
});
document.getElementById('chk-room-labels').addEventListener('change', (e) => {
  state.showRoomLabels = e.target.checked;
  roomLabelsGroup.visible = state.showRoomLabels && state.mode !== 'walk';
});
document.getElementById('chk-shadows').addEventListener('change', (e) => {
  renderer.shadowMap.enabled = e.target.checked;
  sunLight.castShadow = e.target.checked;
});
document.getElementById('chk-minimap').addEventListener('change', (e) => {
  state.showMinimap = e.target.checked;
  document.getElementById('minimap-wrap').classList.toggle('hidden', !state.showMinimap);
});

// Actual HDB Floorplan Reference Lightbox (Mouse Wheel + Mobile 2-Finger Pinch Zoom & Drag Pan!)
let modalScale = 1, modalX = 0, modalY = 0, modalDrag = false, modalStart = { x: 0, y: 0 };
const modalPointers = new Map();
let modalPinchStartDist = 0, modalPinchStartScale = 1;
const modal = document.getElementById('ref-modal');
const modalImg = document.getElementById('modal-img');
const modalWrap = document.getElementById('modal-img-wrap');

function updateModalTransform() {
  modalImg.style.transform = `translate(${modalX}px, ${modalY}px) scale(${modalScale})`;
  document.getElementById('modal-zoom-reset').textContent = `${Math.round(modalScale * 100)}%`;
}
document.getElementById('btn-ref-modal').addEventListener('click', () => {
  modalScale = 1; modalX = 0; modalY = 0; updateModalTransform();
  modal.classList.remove('hidden');
});
document.getElementById('modal-close').addEventListener('click', () => modal.classList.add('hidden'));
modal.querySelector('.modal-backdrop').addEventListener('click', () => modal.classList.add('hidden'));
document.getElementById('modal-zoom-in').addEventListener('click', () => { modalScale = Math.min(4, modalScale * 1.25); updateModalTransform(); });
document.getElementById('modal-zoom-out').addEventListener('click', () => { modalScale = Math.max(0.5, modalScale / 1.25); updateModalTransform(); });
document.getElementById('modal-zoom-reset').addEventListener('click', () => { modalScale = 1; modalX = 0; modalY = 0; updateModalTransform(); });
modalWrap.addEventListener('wheel', (e) => {
  e.preventDefault();
  modalScale = THREE.MathUtils.clamp(modalScale * (e.deltaY < 0 ? 1.15 : 0.87), 0.5, 5);
  updateModalTransform();
}, { passive: false });
modalWrap.addEventListener('pointerdown', (e) => {
  modalPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (modalPointers.size === 1) {
    modalDrag = true;
    modalStart = { x: e.clientX - modalX, y: e.clientY - modalY };
  } else if (modalPointers.size === 2) {
    modalDrag = false;
    const pts = Array.from(modalPointers.values());
    modalPinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    modalPinchStartScale = modalScale;
  }
});
window.addEventListener('pointermove', (e) => {
  if (!modalPointers.has(e.pointerId)) return;
  modalPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (modalPointers.size === 2 && modalPinchStartDist > 0) {
    const pts = Array.from(modalPointers.values());
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    modalScale = THREE.MathUtils.clamp(modalPinchStartScale * (dist / modalPinchStartDist), 0.5, 5);
    updateModalTransform();
  } else if (modalDrag && modalPointers.size === 1) {
    modalX = e.clientX - modalStart.x;
    modalY = e.clientY - modalStart.y;
    updateModalTransform();
  }
});
window.addEventListener('pointerup', (e) => {
  modalPointers.delete(e.pointerId);
  if (modalPointers.size < 2) modalPinchStartDist = 0;
  if (modalPointers.size === 0) modalDrag = false;
});
window.addEventListener('pointercancel', (e) => {
  modalPointers.delete(e.pointerId);
  modalDrag = false;
  modalPinchStartDist = 0;
});

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  perspCamera.aspect = w / h;
  perspCamera.updateProjectionMatrix();
  updateOrthoFrustum();
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
  const walkPad = document.getElementById('touch-walk-pad');
  if (walkPad) walkPad.classList.toggle('hidden', !(state.mode === 'walk' && (IS_MOBILE || w <= 960)));
});

// ============================================================================
// Main Render, Interactive Door Swing & Navigation Loop
// ============================================================================
const clock = new THREE.Clock();
let lastHudRoomUpdate = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.08);
  const now = performance.now();

  // Smoothly animate EVERY interactive door, bifold, slide-and-swing window, sliding panel, pull-out drawer, & lift-up flap!
  for (const d of state.doors) {
    if (d.type === 'bifold') {
      const target = d.isOpen ? d.openRad : 0;
      const diff = target - d.currentRad;
      if (Math.abs(diff) > 0.001) {
        d.currentRad += diff * Math.min(1, dt * 8.0);
        d.pivot1.rotation.y = d.currentRad;
        d.pivot2.rotation.y = -2 * d.currentRad;
      }
    } else if (d.type === 'slide_swing_window') {
      // 2-Stage Window: Stage 0 = closed (slide=0, swing=0), Stage 1 = stacked (slide=1, swing=0), Stage 2 = swung open (slide=1, swing=1)
      // When closing from Stage 2 -> 0, swing back first, then unstack!
      const targetSwing = d.stage === 2 ? 1 : 0;
      const targetSlide = (d.stage >= 1 || d.swingProgress > 0.05) ? 1 : 0;
      const swDiff = targetSwing - d.swingProgress;
      if (Math.abs(swDiff) > 0.001) {
        d.swingProgress += swDiff * Math.min(1, dt * 7.5);
        d.swingPivot.rotation.y = d.swingProgress * d.openRad;
      }
      const slDiff = targetSlide - d.slideProgress;
      if (Math.abs(slDiff) > 0.001) {
        d.slideProgress += slDiff * Math.min(1, dt * 7.5);
        for (const p of d.panels) {
          p.obj.position.z = THREE.MathUtils.lerp(p.closedZ, p.stackedZ, d.slideProgress);
        }
      }
    } else if (d.type === 'sliding') {
      const target = d.isOpen ? d.slideDistanceX : 0;
      const diff = target - d.currentSlide;
      if (Math.abs(diff) > 0.001) {
        d.currentSlide += diff * Math.min(1, dt * 8.5);
        d.pivot.position.x = d.baseX + d.currentSlide;
      }
    } else if (d.type === 'drawer') {
      const target = d.isOpen ? d.slideDistance : 0;
      const diff = target - d.currentSlide;
      if (Math.abs(diff) > 0.001) {
        d.currentSlide += diff * Math.min(1, dt * 8.5);
        d.pivot.position[d.slideAxis] = d.baseOffset + d.currentSlide;
      }
    } else if (d.type === 'custom') {
      d.update(dt);
    } else if (d.type === 'expandable_table') {
      const target = d.isOpen ? 1 : 0;
      const diff = target - d.progress;
      if (Math.abs(diff) > 0.001) {
        d.progress += diff * Math.min(1, dt * 6.5);
        d.applyProgress(d.progress);
      }
    } else if (d.type === 'flap') {
      const target = d.isOpen ? d.openRad : 0;
      const diff = target - d.currentRad;
      if (Math.abs(diff) > 0.001) {
        d.currentRad += diff * Math.min(1, dt * 8.5);
        d.pivot.rotation[d.rotAxis] = d.currentRad;
      }
    } else {
      const target = d.isOpen ? d.openRad : 0;
      const diff = target - d.currentRad;
      if (Math.abs(diff) > 0.001) {
        d.currentRad += diff * Math.min(1, dt * 8.5);
        d.pivot.rotation.y = d.currentRad;
      }
    }
  }

  if (circuitMgr) circuitMgr.update(dt);
  if (switchSys) switchSys.updateHighlights(dt);

  // Smooth Camera Fly-To Animation
  if (state.camAnim) {
    const a = state.camAnim;
    const t = Math.min(1, (now - a.startTime) / a.duration);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    perspCamera.position.lerpVectors(a.fromPos, a.toPos, ease);
    controls.target.lerpVectors(a.fromTarget, a.toTarget, ease);
    if (t >= 1) state.camAnim = null;
  }

  // Keyboard Movement (Walk Mode + Orbit Mode WASD/Arrows + Q/E!)
  if (state.mode === 'walk') {
    const speed = (state.keys.has('ShiftLeft') || state.keys.has('ShiftRight')) ? 3.8 : 1.75;
    const forward = new THREE.Vector3(-Math.sin(state.walkYaw), 0, -Math.cos(state.walkYaw));
    const right = new THREE.Vector3(Math.cos(state.walkYaw), 0, -Math.sin(state.walkYaw));
    const move = new THREE.Vector3();

    if (state.keys.has('KeyW') || state.keys.has('ArrowUp') || state.touchMove.fwd) move.add(forward);
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown') || state.touchMove.back) move.sub(forward);
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight') || state.touchMove.right) move.add(right);
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft') || state.touchMove.left) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      perspCamera.position.add(move);
      const maxX = state.showCorridor ? 27 : 16;
      const maxZ = state.showCorridor ? 32 : 13;
      perspCamera.position.x = THREE.MathUtils.clamp(perspCamera.position.x, -3, maxX);
      perspCamera.position.z = THREE.MathUtils.clamp(perspCamera.position.z, -3, maxZ);
    }

    if (state.keys.has('KeyE')) setEyeHeight(state.eyeHeightMm + 600 * dt);
    if (state.keys.has('KeyQ')) setEyeHeight(state.eyeHeightMm - 600 * dt);
  } else if (state.mode === 'orbit') {
    const orbitSpeed = (state.keys.has('ShiftLeft') || state.keys.has('ShiftRight')) ? 7.5 : 3.6;
    const forward = new THREE.Vector3();
    perspCamera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-4) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();
    const move = new THREE.Vector3();

    if (state.keys.has('KeyW') || state.keys.has('ArrowUp') || state.touchMove.fwd) move.add(forward);
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown') || state.touchMove.back) move.sub(forward);
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight') || state.touchMove.right) move.add(right);
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft') || state.touchMove.left) move.sub(right);

    if (move.lengthSq() > 0) {
      state.camAnim = null;
      move.normalize().multiplyScalar(orbitSpeed * dt);
      perspCamera.position.add(move);
      controls.target.add(move);
    }
    if (state.keys.has('KeyE')) {
      state.camAnim = null;
      const dy = orbitSpeed * 0.65 * dt;
      perspCamera.position.y += dy;
      controls.target.y = Math.min(4.0, controls.target.y + dy);
    }
    if (state.keys.has('KeyQ')) {
      state.camAnim = null;
      const dy = orbitSpeed * 0.65 * dt;
      perspCamera.position.y = Math.max(0.4, perspCamera.position.y - dy);
      controls.target.y = Math.max(0.0, controls.target.y - dy);
    }
    controls.update();
  } else {
    controls.update();
  }

  if (now - lastHudRoomUpdate > 160) {
    lastHudRoomUpdate = now;
    const refPt = state.mode === 'walk' ? perspCamera.position : controls.target;
    const rm = detectRoomAt(refPt.x, refPt.z);
    document.getElementById('hud-room-status').textContent = state.mode === 'walk'
      ? `${rm} · Eye H ${formatMm(state.eyeHeightMm)}`
      : `${rm} · 12,555 × 9,150 mm`;
  }

  renderer.render(scene, activeCamera);
  labelRenderer.render(scene, activeCamera);
  drawMiniMap();
}

// Boot immediately!
initHouseModel();
animate();
