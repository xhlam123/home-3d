import * as THREE from 'three';
import { createLightHaloTexture } from './materials.js';

const H = 2.60; // Exact 2,600 mm ceiling height

function makeBox(x0, y0, z0, x1, y1, z1, mat, castShadow = true, receiveShadow = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.002, x1 - x0), Math.max(0.002, y1 - y0), Math.max(0.002, z1 - z0)),
    mat
  );
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function addSolidWall(parent, x0, z0, x1, z1, mat, topCapMat, y0 = 0, y1 = H) {
  parent.add(makeBox(x0, y0, z0, x1, y1 - 0.015, z1, mat, true, true));
  if (y1 >= H - 0.01 && topCapMat) {
    parent.add(makeBox(x0, y1 - 0.015, z0, x1, y1, z1, topCapMat, false, true));
  }
}

function addWallX(parent, xStart, xEnd, z0, z1, mat, topCapMat, openings = []) {
  const sorted = [...openings].sort((a, b) => a.start - b.start);
  let cur = xStart;
  for (const op of sorted) {
    if (op.start > cur + 0.005) addSolidWall(parent, cur, z0, op.start, z1, mat, topCapMat, 0, H);
    if (op.y0 > 0.005) addSolidWall(parent, op.start, z0, op.end, z1, mat, null, 0, op.y0);
    if (op.y1 < H - 0.005) addSolidWall(parent, op.start, z0, op.end, z1, mat, topCapMat, op.y1, H);
    cur = Math.max(cur, op.end);
  }
  if (cur < xEnd - 0.005) addSolidWall(parent, cur, z0, xEnd, z1, mat, topCapMat, 0, H);
}

function addWallZ(parent, zStart, zEnd, x0, x1, mat, topCapMat, openings = []) {
  const sorted = [...openings].sort((a, b) => a.start - b.start);
  let cur = zStart;
  for (const op of sorted) {
    if (op.start > cur + 0.005) addSolidWall(parent, x0, cur, x1, op.start, mat, topCapMat, 0, H);
    if (op.y0 > 0.005) addSolidWall(parent, x0, op.start, x1, op.end, mat, null, 0, op.y0);
    if (op.y1 < H - 0.005) addSolidWall(parent, x0, op.start, x1, op.end, mat, topCapMat, op.y1, H);
    cur = Math.max(cur, op.end);
  }
  if (cur < zEnd - 0.005) addSolidWall(parent, x0, cur, x1, zEnd, mat, topCapMat, 0, H);
}

// Exact Singapore HDB 3-column x 3-tier window (bottom fixed panel 550..900, middle casement 900..1900, top fixed panel 1900..2250)
function buildHdb3x3WindowX(x0, x1, zCenter, y0, y1, mats) {
  const grp = new THREE.Group();
  const ft = 0.028, fd = 0.065;
  const zA = zCenter - fd / 2, zB = zCenter + fd / 2;
  const frameMat = mats.carpentryCharcoal;

  // Outer perimeter frame
  grp.add(makeBox(x0, y0, zA, x1, y0 + ft, zB, frameMat));
  grp.add(makeBox(x0, y1 - ft, zA, x1, y1, zB, frameMat));
  grp.add(makeBox(x0, y0, zA, x0 + ft, y1, zB, frameMat));
  grp.add(makeBox(x1 - ft, y0, zA, x1, y1, zB, frameMat));

  // 2 Horizontal transom bars (matching SketchUp Grp[0]: Y=0.899..0.924 and Y=1.876..1.901)
  const yLow = y0 + 0.35;
  const yHigh = y1 - 0.35;
  grp.add(makeBox(x0 + ft, yLow - 0.013, zA + 0.008, x1 - ft, yLow + 0.013, zB - 0.008, frameMat));
  grp.add(makeBox(x0 + ft, yHigh - 0.013, zA + 0.008, x1 - ft, yHigh + 0.013, zB - 0.008, frameMat));

  // 2 Vertical mullions (3 panels: ~588 / 633 / 587 mm)
  const innerW = x1 - x0 - ft * 2;
  for (const frac of [0.325, 0.675]) {
    const mx = x0 + ft + innerW * frac;
    grp.add(makeBox(mx - 0.013, y0 + ft, zA + 0.006, mx + 0.013, y1 - ft, zB - 0.006, frameMat));
  }

  // Clear architectural glass pane
  grp.add(makeBox(x0 + ft, y0 + ft, zCenter - 0.006, x1 - ft, y1 - ft, zCenter + 0.006, mats.windowGlass, false, false));
  return grp;
}

// Bath / WC 1: Interactive 2-Piece HDB Window (Matches actual 4-Room HDB BTO photos!)
// - Top piece (Y=1.88..2.20): Top-hung outward-tilting awning transom (opens outward +Z from bottom)
// - Bottom piece (Y=1.00..1.88): Side-hung outward-swinging casement sash (hinged East, swings outward +Z onto Air-Con Ledge)
function buildInteractiveBath1Window(x0, x1, zCenter, y0, y1, mats, doors) {
  const grp = new THREE.Group();
  const ft = 0.036, fd = 0.092;
  const zA = zCenter - fd / 2, zB = zCenter + fd / 2;
  const fMat = mats.carpentryCharcoal;
  const splitY = y1 - 0.32; // Upper 320mm top-hung transom + Lower 880mm casement sash

  // Outer perimeter frame + horizontal transom divider
  grp.add(makeBox(x0, y0, zA, x1, y0 + ft, zB, fMat));
  grp.add(makeBox(x0, y1 - ft, zA, x1, y1, zB, fMat));
  grp.add(makeBox(x0, y0, zA, x0 + ft, y1, zB, fMat));
  grp.add(makeBox(x1 - ft, y0, zA, x1, y1, zB, fMat));
  grp.add(makeBox(x0 + ft, splitY - 0.018, zA + 0.008, x1 - ft, splitY + 0.018, zB - 0.008, fMat));

  // --- Piece 1: Upper Top-Hung Outward Awning Transom (hinged at top Y = y1 - ft, opens outward +Z from bottom!) ---
  const topW = x1 - x0 - ft * 2;
  const topH = (y1 - ft) - (splitY + 0.018);
  const topPivot = new THREE.Group();
  topPivot.position.set((x0 + x1) / 2, y1 - ft, zCenter);
  const sf = 0.026;
  topPivot.add(makeBox(-topW / 2, -topH, -0.020, topW / 2, -topH + sf, 0.020, fMat));
  topPivot.add(makeBox(-topW / 2, -sf, -0.020, topW / 2, 0, 0.020, fMat));
  topPivot.add(makeBox(-topW / 2, -topH, -0.020, -topW / 2 + sf, 0, 0.020, fMat));
  topPivot.add(makeBox(topW / 2 - sf, -topH, -0.020, topW / 2, 0, 0.020, fMat));
  topPivot.add(makeBox(-topW / 2 + sf, -topH + sf, -0.006, topW / 2 - sf, -sf, 0.006, mats.frostedGlass, false, false));
  // Small center push-out latch on bottom rail
  topPivot.add(makeBox(-0.032, -topH + 0.004, -0.034, 0.032, -topH + 0.022, -0.018, mats.matteBlack));
  topPivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'win_bath1_top'; });
  grp.add(topPivot);
  doors.push({
    id: 'win_bath1_top', name: 'Bath 1 Upper Awning Window', room: 'Bath / WC 1',
    pivot: topPivot, type: 'flap', rotAxis: 'x',
    openRad: THREE.MathUtils.degToRad(-40), // -40° around X pushes bottom edge outward South (+Z)!
    currentRad: 0, isOpen: false,
    hint: 'Click to open/close Bath 1 Upper Window',
    toggle() { this.isOpen = !this.isOpen; },
  });

  // --- Piece 2: Lower Side-Hung Outward Casement Sash (hinged East X = x1 - ft, swings outward +Z over Air-Con Ledge!) ---
  const botW = x1 - x0 - ft * 2;
  const botY0 = y0 + ft;
  const botY1 = splitY - 0.018;
  const botPivot = new THREE.Group();
  botPivot.position.set(x1 - ft, 0, zCenter);
  botPivot.add(makeBox(-botW, botY0, -0.022, 0, botY0 + sf, 0.022, fMat));
  botPivot.add(makeBox(-botW, botY1 - sf, -0.022, 0, botY1, 0.022, fMat));
  botPivot.add(makeBox(-botW, botY0, -0.022, -botW + sf, botY1, 0.022, fMat));
  botPivot.add(makeBox(-sf, botY0, -0.022, 0, botY1, 0.022, fMat));
  botPivot.add(makeBox(-botW + sf, botY0 + sf, -0.006, -sf, botY1 - sf, 0.006, mats.frostedGlass, false, false));
  // Interior casement lever handle on West opening stile (matches Photo 4!)
  const hMidY = (botY0 + botY1) * 0.42;
  botPivot.add(makeBox(-botW + 0.008, hMidY - 0.055, -0.044, -botW + 0.024, hMidY + 0.025, -0.020, mats.matteBlack));
  botPivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'win_bath1_bot'; });
  grp.add(botPivot);
  doors.push({
    id: 'win_bath1_bot', name: 'Bath 1 Casement Window', room: 'Bath / WC 1',
    pivot: botPivot, type: 'hinged',
    openRad: THREE.MathUtils.degToRad(84), // +84° around Y swings West edge outward South (+Z) over Air-Con Ledge!
    currentRad: 0, isOpen: false,
    hint: 'Click to swing open/close Bath 1 Casement Window',
    toggle() { this.isOpen = !this.isOpen; },
  });

  return grp;
}

// Bath / WC 2: Interactive 1-Piece Top-Hung Awning Window (opens outwards +Z from the bottom!)
function buildInteractiveBath2Window(x0, x1, zCenter, y0, y1, mats, doors) {
  const grp = new THREE.Group();
  const ft = 0.036, fd = 0.092;
  const zA = zCenter - fd / 2, zB = zCenter + fd / 2;
  const fMat = mats.carpentryCharcoal;

  // Outer perimeter frame
  grp.add(makeBox(x0, y0, zA, x1, y0 + ft, zB, fMat));
  grp.add(makeBox(x0, y1 - ft, zA, x1, y1, zB, fMat));
  grp.add(makeBox(x0, y0, zA, x0 + ft, y1, zB, fMat));
  grp.add(makeBox(x1 - ft, y0, zA, x1, y1, zB, fMat));

  // Single-piece top-hung sash hinged at TOP edge (Y = y1 - ft), pushing outward (+Z) from bottom!
  const sashW = x1 - x0 - ft * 2;
  const sashH = y1 - y0 - ft * 2;
  const sf = 0.028;
  const pivot = new THREE.Group();
  pivot.position.set((x0 + x1) / 2, y1 - ft, zCenter);
  pivot.add(makeBox(-sashW / 2, -sashH, -0.022, sashW / 2, -sashH + sf, 0.022, fMat));
  pivot.add(makeBox(-sashW / 2, -sf, -0.022, sashW / 2, 0, 0.022, fMat));
  pivot.add(makeBox(-sashW / 2, -sashH, -0.022, -sashW / 2 + sf, 0, 0.022, fMat));
  pivot.add(makeBox(sashW / 2 - sf, -sashH, -0.022, sashW / 2, 0, 0.022, fMat));
  pivot.add(makeBox(-sashW / 2 + sf, -sashH + sf, -0.006, sashW / 2 - sf, -sf, 0.006, mats.frostedGlass, false, false));
  // Bottom interior cam-handle latch
  pivot.add(makeBox(-0.04, -sashH + 0.006, -0.042, 0.04, -sashH + 0.026, -0.020, mats.matteBlack));

  pivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'win_bath2'; });
  grp.add(pivot);
  doors.push({
    id: 'win_bath2', name: 'Bath 2 Top-Hung Window', room: 'Bath / WC 2',
    pivot, type: 'flap', rotAxis: 'x',
    openRad: THREE.MathUtils.degToRad(-45), // -45° around X opens outwards South (+Z) from the bottom!
    currentRad: 0, isOpen: false,
    hint: 'Click to push open/close Bath 2 Window',
    toggle() { this.isOpen = !this.isOpen; },
  });

  return grp;
}

// Official HDB Retractable Stainless-Steel Outdoor Clothes Drying Rack (6 poles, ~1,960 x 460 mm, Interactive!)
function buildHdbOutdoorDryingRack(mats, doors) {
  const grp = new THREE.Group();
  const wallX = 4.167;      // Exterior West face of Service Yard wall
  const z0 = 6.78, z1 = 8.73; // 1,950 mm span right beneath the Service Yard West window (Z=6.761..8.748)
  const yMount = 0.92;      // Mounted cleanly just below the 1,000 mm window sill (matches Photo 1!)
  const ss = mats.brushedSteel;
  const darkBracket = mats.carpentryCharcoal;

  // Heavy-duty wall-mounted vertical stainless bracket tracks at North & South ends
  grp.add(makeBox(wallX - 0.045, yMount - 0.14, z0 - 0.03, wallX, yMount + 0.05, z0 + 0.035, darkBracket));
  grp.add(makeBox(wallX - 0.045, yMount - 0.14, z1 - 0.035, wallX, yMount + 0.05, z1 + 0.03, darkBracket));

  // Retractable Stainless Steel Frame + 6 Horizontal Poles (starts extended 460mm outward; click to retract/extend!)
  const slider = new THREE.Group();
  const proj = 0.46; // Official HDB ~460mm projection
  const xOuter = wallX - proj;

  // Side arms (heavy square stainless-steel tubing)
  slider.add(makeBox(xOuter, yMount - 0.028, z0, wallX - 0.03, yMount + 0.022, z0 + 0.032, ss));
  slider.add(makeBox(xOuter, yMount - 0.028, z1 - 0.032, wallX - 0.03, yMount + 0.022, z1, ss));
  // Front outer stainless rectangular crossbeam + HDB max-load white label plate (just like Photo 1!)
  slider.add(makeBox(xOuter, yMount - 0.030, z0, xOuter + 0.034, yMount + 0.024, z1, ss));
  slider.add(makeBox(xOuter - 0.002, yMount - 0.016, (z0 + z1) / 2 - 0.065, xOuter + 0.002, yMount + 0.010, (z0 + z1) / 2 + 0.065, mats.carpentryWhite, false, false));

  // 6 Grade-304 Brushed Stainless-Steel Horizontal Clothes Drying Poles
  const poleCount = 6;
  const poleLen = z1 - z0 - 0.06;
  const poleCenterZ = (z0 + z1) / 2;
  for (let i = 0; i < poleCount; i++) {
    const px = xOuter + 0.065 + (i / (poleCount - 1)) * (proj - 0.14);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, poleLen, 14), ss);
    pole.rotation.x = Math.PI / 2;
    pole.position.set(px, yMount - 0.002, poleCenterZ);
    pole.castShadow = true;
    pole.receiveShadow = true;
    slider.add(pole);
  }

  slider.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'hdb_drying_rack'; });
  grp.add(slider);

  doors.push({
    id: 'hdb_drying_rack',
    name: 'HDB Outdoor Drying Rack',
    room: 'Service Yard',
    pivot: slider,
    type: 'drawer',
    slideAxis: 'x',
    baseOffset: 0,
    slideDistance: 0.28, // Clicking retracts it +280mm closer to the Service Yard window; clicking again extends full 460mm!
    currentSlide: 0,
    isOpen: false,
    hint: 'Click to retract / extend HDB Outdoor Drying Rack',
    toggle() { this.isOpen = !this.isOpen; },
  });

  return grp;
}

// Service Yard West Window: 2-Stage Interactive Slide-and-Swing Window (3 glass panels!)
// - State 0 (Closed): 3 glass panels span cleanly across Z = 6.761..8.748
// - 1st Click (State 1 - Stacked): North & Center panels slide South (+Z) to stack neatly with South panel
// - 2nd Click (State 2 - Swung Open): All 3 stacked panels swing 88° outward West (-X) for a 100% fully open view!
// - 3rd Click: Swings back and slides closed!
function buildInteractiveYardWindow(z0, z1, xCenter, y0, y1, mats, doors) {
  const grp = new THREE.Group();
  const ft = 0.036, fd = 0.095;
  const xA = xCenter - fd / 2, xB = xCenter + fd / 2;
  const fMat = mats.carpentryCharcoal;

  // Outer perimeter track frame (top, bottom, North & South jambs)
  grp.add(makeBox(xA, y0, z0, xB, y0 + ft, z1, fMat));
  grp.add(makeBox(xA, y1 - ft, z0, xB, y1, z1, fMat));
  grp.add(makeBox(xA, y0, z0, xB, y1, z0 + ft, fMat));
  grp.add(makeBox(xA, y0, z1 - ft, xB, y1, z1, fMat));

  const innerSpan = z1 - z0 - ft * 2;
  const panelW = innerSpan / 3;
  const py0 = y0 + ft + 0.004;
  const py1 = y1 - ft - 0.004;
  const sf = 0.022;

  // Master swing pivot located at South jamb (z1 - ft) — swings all 3 panels outward West (-X) in State 2!
  const swingPivot = new THREE.Group();
  swingPivot.position.set(xCenter, 0, z1 - ft);

  const buildPanelLeaf = (xTrackOffset) => {
    const leaf = new THREE.Group();
    // Leaf spans local Z = -panelW .. 0 (running North from its local origin)
    leaf.add(makeBox(xTrackOffset - 0.012, py0, -panelW, xTrackOffset + 0.012, py0 + sf, 0, fMat));
    leaf.add(makeBox(xTrackOffset - 0.012, py1 - sf, -panelW, xTrackOffset + 0.012, py1, 0, fMat));
    leaf.add(makeBox(xTrackOffset - 0.012, py0, -panelW, xTrackOffset + 0.012, py1, -panelW + sf, fMat));
    leaf.add(makeBox(xTrackOffset - 0.012, py0, -sf, xTrackOffset + 0.012, py1, 0, fMat));
    leaf.add(makeBox(xTrackOffset - 0.005, py0 + sf, -panelW + sf, xTrackOffset + 0.005, py1 - sf, -sf, mats.windowGlass, false, false));
    // Slim interior pull handle bar
    leaf.add(makeBox(xTrackOffset + 0.012, (py0 + py1) * 0.45, -panelW + 0.03, xTrackOffset + 0.026, (py0 + py1) * 0.58, -panelW + 0.055, mats.matteBlack));
    return leaf;
  };

  // Panel 0 (South anchor panel — stays at Z=0 in swingPivot, swings in State 2)
  const p0 = buildPanelLeaf(-0.024);
  p0.position.z = 0;
  // Panel 1 (Middle panel — slides +panelW to stack beside p0 in State 1)
  const p1 = buildPanelLeaf(0.0);
  p1.position.z = -panelW;
  // Panel 2 (North panel — slides +2*panelW to stack beside p0/p1 in State 1)
  const p2 = buildPanelLeaf(0.024);
  p2.position.z = -panelW * 2;

  swingPivot.add(p0, p1, p2);
  swingPivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'yard_win_slide_swing'; });
  grp.add(swingPivot);

  const ctrl = {
    id: 'yard_win_slide_swing',
    name: 'Service Yard Slide & Swing Window',
    room: 'Service Yard',
    type: 'slide_swing_window',
    swingPivot,
    panels: [
      { obj: p1, closedZ: -panelW,     stackedZ: -0.008 },
      { obj: p2, closedZ: -panelW * 2, stackedZ: -0.016 },
    ],
    stage: 0,           // 0 = closed, 1 = stacked to South side, 2 = swung 88° outward fully open
    slideProgress: 0,   // 0..1
    swingProgress: 0,   // 0..1
    openRad: THREE.MathUtils.degToRad(88), // +88° around Y swings North-pointing panels outward West (-X)!
    get hint() {
      if (this.stage === 0) return 'Click (1/2) to slide Service Yard window panels to one side';
      if (this.stage === 1) return 'Click (2/2) to swing stacked Service Yard panels fully open';
      return 'Click to close Service Yard window panels';
    },
    toggle() {
      this.stage = (this.stage + 1) % 3;
    },
  };
  doors.push(ctrl);

  return grp;
}

// Interactive Kitchen-to-Service-Yard Accordion Bifold Glass Door
// Mounted inside Z = 7.26..8.20 (940 mm wide x 2,140 mm tall) — hinges at North jamb (Z=7.26) & folds neatly toward the Fixed Glass Panel!
function buildInteractiveBifoldDoor({ id, name, room, xCenter, zNorth, width = 0.94, height = 2.14, mats, doors }) {
  const grp = new THREE.Group();
  const fMat = mats.matteBlack;
  const ft = 0.032;

  // Outer perimeter matte-black aluminium doorway frame & top guide track
  grp.add(makeBox(xCenter - 0.045, height - ft, zNorth, xCenter + 0.045, height, zNorth + width, fMat));
  grp.add(makeBox(xCenter - 0.045, 0, zNorth, xCenter + 0.045, height, zNorth + ft, fMat));
  grp.add(makeBox(xCenter - 0.045, 0, zNorth + width - ft, xCenter + 0.045, height, zNorth + width, fMat));

  // Real accordion bifold hierarchy: pivot1 (North jamb) -> pivot2 (center fold hinge)
  // Leaves extend South (+Z). Rotating pivot1 by -82° (West into Yard) and pivot2 by +164° keeps the free edge locked along X = xCenter!
  const makeLeafMeshes = (parentLeaf, w, withHandle = false) => {
    const r = 0.036;
    const h0 = 0.012, h1 = height - ft - 0.006;
    parentLeaf.add(makeBox(-0.018, h0, 0, 0.018, h0 + r, w, fMat));
    parentLeaf.add(makeBox(-0.018, h1 - r, 0, 0.018, h1, w, fMat));
    parentLeaf.add(makeBox(-0.018, h0, 0, 0.018, h1, r, fMat));
    parentLeaf.add(makeBox(-0.018, h0, w - r, 0.018, h1, w, fMat));
    parentLeaf.add(makeBox(-0.006, h0 + r, r, 0.006, h1 - r, w - r, mats.frostedGlass, false, false));
    if (withHandle) {
      // Slim matte-black pull handle near the South opening edge
      parentLeaf.add(makeBox(-0.032, 0.92, w - 0.075, 0.032, 1.18, w - 0.055, fMat));
    }
  };

  const innerW = width - ft * 2;
  const halfW = innerW / 2;
  const pivot1 = new THREE.Group();
  pivot1.position.set(xCenter, 0, zNorth + ft);
  makeLeafMeshes(pivot1, halfW, false);

  const pivot2 = new THREE.Group();
  pivot2.position.set(0, 0, halfW);
  makeLeafMeshes(pivot2, halfW, true);
  pivot1.add(pivot2);

  pivot1.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = id; });
  grp.add(pivot1);

  doors.push({
    id, name, room,
    type: 'bifold',
    pivot1, pivot2,
    isOpen: false,
    openRad: THREE.MathUtils.degToRad(-82), // pivot1 = -82° (folds North toward Fixed Glass Panel), pivot2 = +164° (stays on track!)
    currentRad: 0,
    hint: 'Click to fold open / close Service Yard Bifold Door',
    toggle() { this.isOpen = !this.isOpen; },
  });

  return grp;
}

// Half-Wall (with recessed shampoo niche on shower side!) + Half-Glass Separator for Toilets
// Exact match to SketchUp Grp[5] (Bath 1) & Grp[11] (Bath 2)
function buildHalfWallHalfGlassSeparator({
  x0, x1, z0, z1,
  halfWallH = 1.00,
  nicheDepth, nicheZ0, nicheZ1, nicheY0 = 0.595, nicheY1 = 0.895,
  glassX0, glassX1,
  wetMat = null,
  dryMat = null,
  topMat = null,
  mats,
}) {
  const grp = new THREE.Group();
  wetMat = wetMat || mats.bathDarkStoneWall;  // Default Bath 1: Dark stone on wet shower side & shampoo niche!
  dryMat = dryMat || mats.bathWallTile;       // Default Bath 1: Light marble on dry vanity/WC side!
  topMat = topMat || mats.bathDarkStoneWall;  // Default Bath 1: Dark stone coping cap

  // Dry-side (East) backing slab clad in Light Marble; Wet-side (West) niche walls clad in Dark Stone!
  const nicheBackX = x0 + nicheDepth;
  const splitX = Math.min(x1 - 0.012, nicheBackX + 0.014);
  grp.add(makeBox(nicheBackX, 0.0, z0, splitX, halfWallH - 0.018, z1, wetMat));       // Dark stone back inside shower niche
  grp.add(makeBox(splitX, 0.0, z0, x1, halfWallH - 0.018, z1, dryMat));               // Light marble face toward dry zone!

  // Front shower-side thickness (x0 .. nicheBackX) clad in Dark Stone around the recessed shampoo niche!
  grp.add(makeBox(x0, 0.0, z0, nicheBackX, nicheY0, z1, wetMat));
  grp.add(makeBox(x0, nicheY1, z0, nicheBackX, halfWallH - 0.018, z1, wetMat));
  if (nicheZ0 > z0 + 0.005) grp.add(makeBox(x0, nicheY0, z0, nicheBackX, nicheY1, nicheZ0, wetMat));
  if (z1 > nicheZ1 + 0.005) grp.add(makeBox(x0, nicheY0, nicheZ1, nicheBackX, nicheY1, z1, wetMat));
  // Subtle warm recessed waterproof LED strip inside top of dark-stone shampoo niche!
  grp.add(makeBox(x0 + 0.018, nicheY1 - 0.012, nicheZ0 + 0.02, x0 + 0.036, nicheY1 - 0.002, nicheZ1 - 0.02, mats.warmLed, false, false));

  // Sleek dark-stone coping ledge on top of the 1,000mm half-wall (Y = halfWallH - 0.018 .. halfWallH)
  grp.add(makeBox(x0 - 0.004, halfWallH - 0.018, z0, x1 + 0.004, halfWallH, z1, topMat));

  // Upper HALF-GLASS REEDED SEPARATOR sitting atop the 1,000mm half-wall cleanly up to Y = 2.285m
  // (tucks neatly beneath the 2,300mm HDB BTO toilet partial ceiling box-up — ZERO clipping!)
  // Framed cleanly on ALL FOUR EDGES (bottom, top, South wall edge, AND North free edge!) in matte black!
  const gTop = 2.285;
  grp.add(makeBox(glassX0 - 0.010, halfWallH, z0, glassX1 + 0.010, halfWallH + 0.026, z1, mats.matteBlack));        // Bottom rail
  grp.add(makeBox(glassX0 - 0.010, gTop - 0.026, z0, glassX1 + 0.010, gTop, z1, mats.matteBlack));                  // Top rail
  grp.add(makeBox(glassX0 - 0.010, halfWallH, z1 - 0.026, glassX1 + 0.010, gTop, z1, mats.matteBlack));             // South wall stile
  grp.add(makeBox(glassX0 - 0.010, halfWallH, z0, glassX1 + 0.010, gTop, z0 + 0.026, mats.matteBlack));             // North free edge stile (4th edge!)
  // Vertical Reeded / Fluted Architectural Glass Pane + subtle tactile physical vertical flutes!
  const gZ0 = z0 + 0.026, gZ1 = z1 - 0.026;
  const gY0 = halfWallH + 0.026, gY1 = gTop - 0.026;
  grp.add(makeBox(glassX0, gY0, gZ0, glassX1, gY1, gZ1, mats.reededGlass, false, false));
  const reedPitch = 0.024;
  const reedMidX = (glassX0 + glassX1) / 2;
  const reedGeo = new THREE.CylinderGeometry(0.006, 0.006, gY1 - gY0, 8);
  for (let rz = gZ0 + reedPitch * 0.5; rz < gZ1 - 0.008; rz += reedPitch) {
    const flute = new THREE.Mesh(reedGeo, mats.reededGlass);
    flute.position.set(reedMidX, (gY0 + gY1) / 2, rz);
    grp.add(flute);
  }

  return grp;
}

function buildInteractiveDoor({
  id, name, room,
  hingeX, hingeZ,
  width, height = 2.10, thickness = 0.044,
  axis = 'x', leafDir = 1, openAngleDeg = 82,
  initiallyOpen = false,
  doorMat, frameMat, handleMat,
  style = 'timber',
  skipFrame = false,
  mats,
}) {
  const container = new THREE.Group();
  const frameDepth = style === 'shelter_concealed' ? 0.06 : 0.12;
  const ft = 0.036;

  if (!skipFrame && style !== 'gate' && style !== 'shelter_concealed') {
    if (axis === 'x') {
      const xA = Math.min(hingeX, hingeX + leafDir * width);
      const xB = Math.max(hingeX, hingeX + leafDir * width);
      container.add(makeBox(xA - ft, 0, hingeZ - frameDepth / 2, xA, height + ft, hingeZ + frameDepth / 2, frameMat));
      container.add(makeBox(xB, 0, hingeZ - frameDepth / 2, xB + ft, height + ft, hingeZ + frameDepth / 2, frameMat));
      container.add(makeBox(xA - ft, height, hingeZ - frameDepth / 2, xB + ft, height + ft, hingeZ + frameDepth / 2, frameMat));
    } else {
      const zA = Math.min(hingeZ, hingeZ + leafDir * width);
      const zB = Math.max(hingeZ, hingeZ + leafDir * width);
      container.add(makeBox(hingeX - frameDepth / 2, 0, zA - ft, hingeX + frameDepth / 2, height + ft, zA, frameMat));
      container.add(makeBox(hingeX - frameDepth / 2, 0, zB, hingeX + frameDepth / 2, height + ft, zB + ft, frameMat));
      container.add(makeBox(hingeX - frameDepth / 2, height, zA - ft, hingeX + frameDepth / 2, height + ft, zB + ft, frameMat));
    }
  }

  const pivot = new THREE.Group();
  pivot.position.set(hingeX, 0, hingeZ);

  const lx0 = axis === 'x' ? (leafDir > 0 ? 0 : -width) : -thickness / 2;
  const lx1 = axis === 'x' ? (leafDir > 0 ? width : 0) : thickness / 2;
  const lz0 = axis === 'z' ? (leafDir > 0 ? 0 : -width) : -thickness / 2;
  const lz1 = axis === 'z' ? (leafDir > 0 ? width : 0) : thickness / 2;

  if (style === 'frosted') {
    const rail = 0.055;
    if (axis === 'x') {
      pivot.add(makeBox(lx0, 0.01, lz0, lx1, rail, lz1, mats.matteBlack));
      pivot.add(makeBox(lx0, height - rail, lz0, lx1, height, lz1, mats.matteBlack));
      pivot.add(makeBox(lx0, 0.01, lz0, lx0 + rail, height, lz1, mats.matteBlack));
      pivot.add(makeBox(lx1 - rail, 0.01, lz0, lx1, height, lz1, mats.matteBlack));
      pivot.add(makeBox(lx0 + rail, rail, -0.008, lx1 - rail, height - rail, 0.008, mats.frostedGlass, false, false));
    } else {
      pivot.add(makeBox(lx0, 0.01, lz0, lx1, rail, lz1, mats.matteBlack));
      pivot.add(makeBox(lx0, height - rail, lz0, lx1, height, lz1, mats.matteBlack));
      pivot.add(makeBox(lx0, 0.01, lz0, lx1, height, lz0 + rail, mats.matteBlack));
      pivot.add(makeBox(lx0, 0.01, lz1 - rail, lx1, height, lz1, mats.matteBlack));
      pivot.add(makeBox(-0.008, rail, lz0 + rail, 0.008, height - rail, lz1 - rail, mats.frostedGlass, false, false));
    }
  } else if (style === 'gate_big' || style === 'gate_small') {
    // Modern Singapore HDB Matte Charcoal-Black Angled-Louver Privacy Mild Steel Gate (Exact match to Photo 1!)
    const gMat = mats.gateSteel || mats.matteBlack;
    const gDark = mats.matteBlack;
    const st = 0.028; // Perimeter rectangular steel tube width
    const yBot = 0.020;

    // Outer perimeter rectangular steel frame
    pivot.add(makeBox(lx0, yBot, lz0, lx1, yBot + st, lz1, gMat));
    pivot.add(makeBox(lx0, height - st, lz0, lx1, height, lz1, gMat));
    pivot.add(makeBox(lx0, yBot, lz0, lx0 + st, height, lz1, gMat));
    pivot.add(makeBox(lx1 - st, yBot, lz0, lx1, height, lz1, gMat));

    // 3 Cylindrical mild-steel hinge barrels on the outer jamb edge (X = 0 in pivot local coords!)
    const hBarrelX = leafDir > 0 ? 0.002 : -0.002;
    for (const hy of [0.24, 1.05, 1.88]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.095, 12), gMat);
      barrel.position.set(hBarrelX, hy, 0);
      pivot.add(barrel);
    }

    // Helper: add vertical angled privacy louver slats across [xStart..xEnd] and [yStart..yEnd]
    const addAngledLouvers = (xStart, xEnd, yStart, yEnd) => {
      const span = xEnd - xStart;
      const pitch = 0.044;
      const count = Math.max(2, Math.floor(span / pitch));
      const actualPitch = span / count;
      const slatGeo = new THREE.BoxGeometry(0.028, yEnd - yStart, 0.005);
      for (let i = 0; i < count; i++) {
        const sx = xStart + (i + 0.5) * actualPitch;
        const slat = new THREE.Mesh(slatGeo, gMat);
        slat.position.set(sx, (yStart + yEnd) / 2, 0);
        slat.rotation.y = THREE.MathUtils.degToRad(36); // Angled vertical privacy louver blade!
        slat.castShadow = true;
        slat.receiveShadow = true;
        pivot.add(slat);
      }
    };

    if (style === 'gate_small') {
      // SMALL LEAF (Exact match to Photo 1 left leaf):
      // - Top solid steel header plate (Y = 1.90..height)
      // - Upper angled louvers (Y = 1.38..1.90)
      // - Twin stacked middle solid steel box panels (Y = 1.15..1.38 & Y = 0.90..1.13)
      // - Lower angled louvers (Y = 0.048..0.90)
      pivot.add(makeBox(lx0 + st, 1.90, -0.007, lx1 - st, height - st, 0.007, gMat));
      pivot.add(makeBox(lx0 + st, 1.885, lz0, lx1 - st, 1.910, lz1, gMat));
      addAngledLouvers(lx0 + st + 0.006, lx1 - st - 0.006, 1.385, 1.885);

      // Middle twin solid steel rectangular box plates with crisp framing rails
      pivot.add(makeBox(lx0 + st, 1.365, lz0, lx1 - st, 1.388, lz1, gMat));
      pivot.add(makeBox(lx0 + st, 1.132, lz0, lx1 - st, 1.155, lz1, gMat));
      pivot.add(makeBox(lx0 + st, 0.895, lz0, lx1 - st, 0.918, lz1, gMat));
      // Solid recessed plates inside upper & lower middle boxes
      pivot.add(makeBox(lx0 + st, 1.155, -0.008, lx1 - st, 1.365, 0.008, gMat));
      pivot.add(makeBox(lx0 + st, 0.918, -0.008, lx1 - st, 1.132, 0.008, gMat));
      // Crisp inner reveal borders on both boxes
      pivot.add(makeBox(lx0 + st + 0.012, 1.168, -0.011, lx1 - st - 0.012, 1.352, 0.011, gDark, false, false));
      pivot.add(makeBox(lx0 + st + 0.018, 1.174, -0.012, lx1 - st - 0.018, 1.346, 0.012, gMat, false, false));
      pivot.add(makeBox(lx0 + st + 0.012, 0.930, -0.011, lx1 - st - 0.012, 1.120, 0.011, gDark, false, false));
      pivot.add(makeBox(lx0 + st + 0.018, 0.936, -0.012, lx1 - st - 0.018, 1.114, 0.012, gMat, false, false));

      addAngledLouvers(lx0 + st + 0.006, lx1 - st - 0.006, yBot + st, 0.895);
    } else {
      // BIG LEAF (Exact match to Photo 1 right leaf + Sleek Digital Gate Lock!):
      // - Upper angled vertical privacy louvers (Y = 1.18..height-st)
      // - Horizontal solid steel privacy lock-band plate (Y = 0.895..1.18) with recessed trim frame
      // - Lower angled vertical privacy louvers (Y = yBot+st..0.895)
      addAngledLouvers(lx0 + st + 0.006, lx1 - st - 0.006, 1.182, height - st);

      // Horizontal lock-band bounding rails & full-width solid steel privacy plate
      pivot.add(makeBox(lx0 + st, 1.160, lz0, lx1 - st, 1.184, lz1, gMat));
      pivot.add(makeBox(lx0 + st, 0.895, lz0, lx1 - st, 0.919, lz1, gMat));
      pivot.add(makeBox(lx0 + st, 0.919, -0.008, lx1 - st, 1.160, 0.008, gMat));
      // Signature inset rectangular panel trim to the right of the lock (matches Photo 1!)
      const insetX0 = lx0 + 0.115;
      const insetX1 = lx1 - st - 0.014;
      pivot.add(makeBox(insetX0, 0.932, -0.012, insetX1, 1.147, 0.012, gDark, false, false));
      pivot.add(makeBox(insetX0 + 0.008, 0.940, -0.013, insetX1 - 0.008, 1.139, 0.013, gMat, false, false));

      addAngledLouvers(lx0 + st + 0.006, lx1 - st - 0.006, yBot + st, 0.895);

      // Matching Rim Digital Gate Lock mounted cleanly on the solid lock-band plate (exterior +Z & interior -Z!)
      const lockX = lx0 + 0.072;
      const lockY0 = 0.928, lockY1 = 1.152;
      const bodyMat = mats.digitalLockGunmetal || mats.matteBlack;
      const keyMat = mats.digitalLockKeypad || mats.matteBlack;
      // Exterior (+Z) sleek backlit digital gate lock housing
      pivot.add(makeBox(lockX - 0.032, lockY0, 0.008, lockX + 0.032, lockY1, 0.030, bodyMat));
      pivot.add(makeBox(lockX - 0.026, lockY0 + 0.012, 0.029, lockX + 0.026, lockY1 - 0.012, 0.033, keyMat, false, false));
      // Compact horizontal matte-black lever handle on exterior & interior
      pivot.add(makeBox(lockX - 0.012, 1.028, 0.030, lockX + 0.012, 1.052, 0.062, bodyMat));
      pivot.add(makeBox(lockX - 0.012, 1.032, 0.052, lockX + 0.105, 1.048, 0.064, bodyMat));
      // Interior (-Z) matching rim digital gate lock receiver + thumb-turn lever
      pivot.add(makeBox(lockX - 0.034, lockY0, -0.036, lockX + 0.034, lockY1, -0.008, bodyMat));
      pivot.add(makeBox(lockX - 0.024, lockY0 + 0.020, -0.039, lockX + 0.024, lockY1 - 0.020, -0.035, gDark, false, false));
      pivot.add(makeBox(lockX - 0.012, 1.028, -0.064, lockX + 0.012, 1.052, -0.036, bodyMat));
      pivot.add(makeBox(lockX - 0.012, 1.032, -0.066, lockX + 0.105, 1.048, -0.054, bodyMat));
    }
  } else if (style === 'main_stone_big' || style === 'main_stone_small') {
    // Weathered Grey Concrete / Stone Laminate Main Door (Exact match to Photo 2!) + Flagship Push-Pull Digital Lock!
    const sMat = mats.mainDoorStone || doorMat;
    const grooveMat = mats.matteBlack;
    const y0 = 0.006;
    const doorH = height - y0;

    // Solid-core fire-rated laminate door leaf
    pivot.add(makeBox(lx0, y0, lz0, lx1, height, lz1, sMat));
    // Crisp matte-black architectural edge banding along vertical meeting stile (creates the sharp vertical split line!)
    if (style === 'main_stone_big') {
      pivot.add(makeBox(lx0 - 0.002, y0, lz0 - 0.001, lx0 + 0.006, height, lz1 + 0.001, grooveMat, false, false));
    } else {
      pivot.add(makeBox(lx1 - 0.006, y0, lz0 - 0.001, lx1 + 0.002, height, lz1 + 0.001, grooveMat, false, false));
    }

    if (style === 'main_stone_big') {
      // Exact 4 Geometric Matte-Black Diagonal Groove Inlays from Photo 2 (on BOTH interior -Z & exterior +Z faces!)
      // Local big leaf spans x in [-width .. 0]. Viewed from Foyer looking South (+Z):
      // u = 0 is LEFT (hinge x = 0), u = 1 is RIGHT (meeting split x = -width); v in [0..1] bottom-to-top!
      const addDiagonalGroove = (u0, v0, u1, v1) => {
        const xA = -u0 * width, yA = y0 + v0 * doorH;
        const xB = -u1 * width, yB = y0 + v1 * doorH;
        const dx = xB - xA, dy = yB - yA;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const mx = (xA + xB) / 2, my = (yA + yB) / 2;
        const gGeo = new THREE.BoxGeometry(len, 0.007, 0.003);
        for (const zFace of [lz0 - 0.0012, lz1 + 0.0012]) {
          const strip = new THREE.Mesh(gGeo, grooveMat);
          strip.position.set(mx, my, zFace);
          strip.rotation.z = ang;
          pivot.add(strip);
        }
      };
      // 1. Primary long diagonal from mid-left (u=0, v=0.38) up-right to upper-right split (u=1, v=0.83)
      addDiagonalGroove(0.00, 0.38, 1.00, 0.83);
      // 2. Upper-left diagonal from top edge (u=0.22, v=1.00) down-right into primary diagonal (u=0.77, v=0.726)
      addDiagonalGroove(0.22, 1.00, 0.77, 0.726);
      // 3. Mid-lower diagonal branching off primary diagonal (u=0.16, v=0.452) down-right to lower-right split (u=1.0, v=0.16)
      addDiagonalGroove(0.16, 0.452, 1.00, 0.16);
      // 4. Bottom-left diagonal from left edge (u=0.00, v=0.18) down-right to bottom edge (u=0.72, v=0.00)
      addDiagonalGroove(0.00, 0.18, 0.72, 0.00);

      // Flagship Push-Pull Smart Digital Door Lock (Exact match to Photo 2 — sleek vertical matte-black & gunmetal!)
      const dlX = lx0 + 0.092; // Positioned neatly beside the vertical big/small leaf meeting line
      const dlY0 = 0.915, dlY1 = 1.295; // 380 mm tall modern push-pull mortise digital lock
      const dlW = 0.076;
      const bodyMat = mats.digitalLockGunmetal || mats.matteBlack;
      const keyMat = mats.digitalLockKeypad || mats.matteBlack;

      const buildPushPullUnit = (zDir) => {
        const zBase = zDir > 0 ? lz1 : lz0;
        const zOut = (d) => zBase + zDir * d;
        const zMin = (a, b) => Math.min(zOut(a), zOut(b));
        const zMax = (a, b) => Math.max(zOut(a), zOut(b));

        // Sculpted main dark gunmetal backplate housing (76mm W x 380mm H x 22mm D)
        pivot.add(makeBox(dlX - dlW / 2, dlY0, zMin(0, 0.022), dlX + dlW / 2, dlY1, zMax(0, 0.022), bodyMat));
        // Sleek chamfered top & bottom accent caps
        pivot.add(makeBox(dlX - dlW / 2 + 0.004, dlY1 - 0.024, zMin(0.018, 0.030), dlX + dlW / 2 - 0.004, dlY1 + 0.004, zMax(0.018, 0.030), grooveMat));
        pivot.add(makeBox(dlX - dlW / 2 + 0.004, dlY0 - 0.004, zMin(0.018, 0.030), dlX + dlW / 2 - 0.004, dlY0 + 0.022, zMax(0.018, 0.030), grooveMat));
        // Glossy upper backlit touch keypad & fingerprint panel (Y = 1.105..1.272)
        pivot.add(makeBox(dlX - 0.031, 1.105, zMin(0.021, 0.026), dlX + 0.031, 1.272, zMax(0.021, 0.026), keyMat, false, false));
        // Integrated lower vertical Push-Pull ergonomic handle bar (standing proud with real finger recess!)
        pivot.add(makeBox(dlX - 0.024, 0.942, zMin(0.020, 0.056), dlX + 0.024, 0.956, zMax(0.020, 0.056), bodyMat)); // Bottom neck
        pivot.add(makeBox(dlX - 0.024, 1.076, zMin(0.020, 0.056), dlX + 0.024, 1.090, zMax(0.020, 0.056), bodyMat)); // Top neck
        pivot.add(makeBox(dlX - 0.028, 0.938, zMin(0.044, 0.060), dlX + 0.028, 1.094, zMax(0.044, 0.060), bodyMat)); // Vertical pull grip
        pivot.add(makeBox(dlX - 0.021, 0.950, zMin(0.059, 0.062), dlX + 0.021, 1.082, zMax(0.059, 0.062), grooveMat, false, false)); // Matte center grip inlay
        // Small brushed metallic emergency mechanical key cylinder detail just under bottom cap
        const keyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.010, 12), mats.brushedSteel);
        keyCap.rotation.x = Math.PI / 2;
        keyCap.position.set(dlX, dlY0 - 0.024, zOut(0.004));
        pivot.add(keyCap);
      };

      buildPushPullUnit(-1); // Interior Foyer face (-Z)
      buildPushPullUnit(1);  // Exterior Corridor face (+Z)
    }
  } else if (style === 'shelter_concealed') {
    // Seamless Modern Luxury Smooth Cashmere-Greige Concealed Door (ZERO fluted panels!)
    // Includes standard HDB BTO louvered ventilation grille built cleanly into the TOP of the door (Y=2.16..2.48)!
    pivot.add(makeBox(lx0 - 0.012, 0.005, lz0, lx1, 2.155, lz1, mats.carpentryGreige));
    pivot.add(makeBox(lx0 - 0.012, 2.485, lz0, lx1, height - 0.005, lz1, mats.carpentryGreige));
    const vStart = lz0 + 0.19, vEnd = lz1 - 0.19; // Centered 455mm vent zone on the 835mm door leaf!
    pivot.add(makeBox(lx0 - 0.012, 2.155, lz0, lx1, 2.485, vStart, mats.carpentryGreige));
    pivot.add(makeBox(lx0 - 0.012, 2.155, vEnd, lx1, 2.485, lz1, mats.carpentryGreige));
    // Crisp matte-charcoal architectural perimeter reveal shadow lines on smooth flat panel
    pivot.add(makeBox(lx0 - 0.015, 0.005, lz0, lx0 - 0.010, height - 0.005, lz0 + 0.006, mats.carpentryCharcoal));
    pivot.add(makeBox(lx0 - 0.015, 0.005, lz1 - 0.006, lx0 - 0.010, height - 0.005, lz1, mats.carpentryCharcoal));
    // Recessed dark ventilation housing + sleek matte-charcoal horizontal louver slats at top of shelter door!
    pivot.add(makeBox(lx0 - 0.006, 2.165, vStart, lx1, 2.475, vEnd, mats.matteBlack));
    for (let vy = 2.185; vy <= 2.455; vy += 0.036) {
      pivot.add(makeBox(lx0 - 0.015, vy, vStart + 0.012, lx0 + 0.004, vy + 0.014, vEnd - 0.012, mats.carpentryCharcoal));
    }
    // Sleek vertical recessed matte-black pull groove near North latch edge
    const pullOff = leafDir > 0 ? width - 0.065 : -width + 0.045;
    pivot.add(makeBox(lx0 - 0.019, 0.86, pullOff, lx0 + 0.004, 1.42, pullOff + 0.022, mats.matteBlack));
  } else {
    pivot.add(makeBox(lx0, 0.006, lz0, lx1, height, lz1, doorMat));
    const hDist = leafDir * (width - 0.09);
    if (axis === 'x') pivot.add(makeBox(hDist - 0.06, 0.98, -0.055, hDist + 0.02, 1.005, 0.055, handleMat));
    else pivot.add(makeBox(-0.055, 0.98, hDist - 0.06, 0.055, 1.005, hDist + 0.02, handleMat));
  }

  const targetRad = THREE.MathUtils.degToRad(openAngleDeg);
  pivot.rotation.y = initiallyOpen ? targetRad : 0;
  pivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = id; });
  container.add(pivot);

  return {
    group: container,
    doorCtrl: {
      id, name, room, pivot,
      type: 'hinged',
      isOpen: initiallyOpen,
      openRad: targetRad,
      currentRad: initiallyOpen ? targetRad : 0,
      toggle() { this.isOpen = !this.isOpen; },
    },
  };
}

// Interactive Sliding Glass Door (slides smoothly along X when clicked!)
function buildInteractiveSlidingDoor({
  id, name, room,
  closedX0, width, height = 2.55,
  zCenter, thickness = 0.042,
  slideDistanceX = 0.92,
  trackX0, trackX1,
  initiallyOpen = false,
  mats,
}) {
  const container = new THREE.Group();

  // Sleek top matte-black sliding rail track spanning closed + open runway (slim 58mm rail height directly over leaf!)
  container.add(makeBox(trackX0, height + 0.004, zCenter - 0.028, trackX1, Math.min(H, height + 0.062), zCenter + 0.028, mats.matteBlack));

  // Sliding door leaf group (moves along X)
  const leaf = new THREE.Group();
  const baseX = closedX0;
  leaf.position.set(initiallyOpen ? baseX + slideDistanceX : baseX, 0, zCenter);

  const rail = 0.048;
  // Matte-black perimeter frame around frosted architectural glass
  leaf.add(makeBox(0, 0.012, -thickness / 2, width, rail, thickness / 2, mats.matteBlack));
  leaf.add(makeBox(0, height - rail, -thickness / 2, width, height, thickness / 2, mats.matteBlack));
  leaf.add(makeBox(0, 0.012, -thickness / 2, rail, height, thickness / 2, mats.matteBlack));
  leaf.add(makeBox(width - rail, 0.012, -thickness / 2, width, height, thickness / 2, mats.matteBlack));
  // Full-height continuous frosted glass panel
  leaf.add(makeBox(rail, rail, -0.008, width - rail, height - rail, 0.008, mats.frostedGlass, false, false));
  // Slim vertical matte-black pull handle on both sides near left edge
  leaf.add(makeBox(0.075, 0.90, -thickness / 2 - 0.022, 0.098, 1.38, thickness / 2 + 0.022, mats.matteBlack));

  leaf.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = id; });
  container.add(leaf);

  return {
    group: container,
    doorCtrl: {
      id, name, room,
      pivot: leaf,
      type: 'sliding',
      baseX,
      slideDistanceX,
      isOpen: initiallyOpen,
      currentSlide: initiallyOpen ? slideDistanceX : 0,
      toggle() { this.isOpen = !this.isOpen; },
    },
  };
}

// Quarter-round extruded curved display corner matching the user's SketchUp Bomb Shelter NW corner (X=10.703..10.940, Z=5.104..5.341)
function makeQuarterCylinder(cx, cz, radius, y0, y1, mat, segments = 20) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-radius, 0);
  // Arc in Shape XY (which maps to XZ after rotating X by +PI/2: X'=X, Z'=Y)
  // Wait: after rotateX(-PI/2): (sx, sy, sz) -> (sx, sz, -sy).
  // We want quarter circle from (-R, 0) to (0, -R) in XZ -> in shape XY that is (-R, 0) to (0, +R)!
  shape.absarc(0, 0, radius, Math.PI, Math.PI / 2, true);
  shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: segments });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(cx, y0, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ============================================================================
// Solid Architectural Shell + Glass Panel Behind Sofa + Right-of-TV Cabinets
// + Bomb Shelter Carpentry & Interactive Concealed Door
// Aligned to the SINGLE MILLIMETER with every furniture item in the SketchUp layout!
// ============================================================================
export function buildArchitecture(mats, circuits = null) {
  const entries = [];
  const doors = [];

  const regEmissive = (cid, mesh, offMat = null) => { if (circuits && cid) circuits.registerEmissive(cid, mesh, offMat); return mesh; };
  const regVis = (cid, obj) => { if (circuits && cid) circuits.registerVisible(cid, obj); return obj; };
  const regAnchor = (cid, pos, radius = 0.24, label = null) => { if (circuits && cid) circuits.registerAnchor(cid, pos, radius, label); };

  const register = (name, category, room, group, isArch = true) => {
    group.name = name;
    entries.push({ name, category, room, group, isArch });
  };

  // --------------------------------------------------------------------------
  // 1. FLOOR SLABS (Room-accurate HDB finishes at Y = -0.06..0.00 m)
  // --------------------------------------------------------------------------
  const floorsGroup = new THREE.Group();

  // Bedrooms — Natural Warm Oak Timber (Main Bedroom extends into jutted-out corridor foyer up to X=4.06!)
  floorsGroup.add(makeBox(0.10, -0.06, 0.08, 3.18, 0.0, 4.75, mats.floorBedroom, false, true));   // Main Bedroom main area
  floorsGroup.add(makeBox(3.15, -0.06, 3.55, 4.08, 0.0, 4.75, mats.floorBedroom, false, true));   // Main Bedroom jutted foyer
  floorsGroup.add(makeBox(3.18, -0.06, 0.08, 6.18, 0.0, 3.55, mats.floorBedroom, false, true));   // Bedroom 2
  floorsGroup.add(makeBox(6.18, -0.06, 0.08, 9.20, 0.0, 3.55, mats.floorBedroom, false, true));   // Bedroom 3

  // Living / Dining, Corridor & Foyer — Large-format Warm Limestone/Porcelain
  floorsGroup.add(makeBox(4.06, -0.06, 3.55, 9.24, 0.0, 4.75, mats.floorLiving, false, true));    // Corridor (starts East of Master door!)
  floorsGroup.add(makeBox(9.20, -0.06, 1.42, 12.60, 0.0, 5.15, mats.floorLiving, false, true));   // Living / Dining
  floorsGroup.add(makeBox(5.68, -0.06, 4.75, 9.24, 0.0, 6.42, mats.floorLiving, false, true));    // Open Kitchen / Dining hall
  floorsGroup.add(makeBox(9.20, -0.06, 5.10, 10.98, 0.0, 7.65, mats.floorLiving, false, true));   // Foyer

  // Bath / WC 1 & Bath / WC 2 — Two-Tone Luxury Tiles:
  // Dark Stone Tiles inside Wet Shower Zones + Light Marble Tiles across Dry Vanity/WC Areas!
  // Bath 1 (X=1.10..3.48, Z=4.75..6.62): Wet shower zone X=1.10..2.04, Z=5.568..6.62
  floorsGroup.add(makeBox(1.10, -0.06, 5.568, 2.04, -0.010, 6.62, mats.bathFloorDarkStone, false, true));   // Bath 1 Wet Shower Floor
  floorsGroup.add(makeBox(1.10, -0.06, 4.75, 2.04, -0.006, 5.568, mats.bathFloorLightMarble, false, true)); // Bath 1 Dry North Floor
  floorsGroup.add(makeBox(2.04, -0.06, 4.75, 3.48, -0.006, 6.62, mats.bathFloorLightMarble, false, true));  // Bath 1 Dry Vanity/WC Floor
  // Bath 2 (X=3.48..5.65, Z=4.75..6.62): Warm Creamy Terrazzo shower floor + Light Champagne Marble dry floor!
  floorsGroup.add(makeBox(3.48, -0.06, 5.863, 4.54, -0.010, 6.62, mats.bath2TerrazzoFloor, false, true));   // Bath 2 Wet Shower Floor (Warm Creamy Terrazzo!)
  floorsGroup.add(makeBox(3.48, -0.06, 4.75, 4.54, -0.006, 5.863, mats.bathFloorLightMarble, false, true)); // Bath 2 Dry North Floor (Light Marble)
  floorsGroup.add(makeBox(4.54, -0.06, 4.75, 5.65, -0.006, 6.62, mats.bathFloorLightMarble, false, true));  // Bath 2 Dry Vanity/WC Floor (Light Marble)

  // Kitchen & Service Yard — Matte Stone Kitchen Tiles
  floorsGroup.add(makeBox(5.68, -0.06, 6.38, 9.15, 0.0, 9.05, mats.floorKitchen, false, true));
  floorsGroup.add(makeBox(4.22, -0.06, 6.62, 5.68, -0.008, 9.05, mats.floorKitchen, false, true));

  // Household Shelter Concrete Floor
  floorsGroup.add(makeBox(10.95, -0.06, 5.15, 12.65, 0.0, 7.85, mats.floorShelter, false, true));

  // Air-Con Ledge — Exact ~3.0 m² (2,660 mm x 1,130 mm = 3.01 m², X=0.858..3.52, Z=6.661..7.79)
  // Matches Photo 2, Photo 3 & Actual Floorplan.jpeg — leaves the open recess at X=3.52..4.167 clear for the HDB Outdoor Drying Rack!
  const acX0 = 0.858, acX1 = 3.520, acZ0 = 6.661, acZ1 = 7.790;
  floorsGroup.add(makeBox(acX0, -0.10, acZ0, acX1, -0.02, acZ1, mats.floorOutdoor, false, true)); // Concrete cantilevered slab
  floorsGroup.add(makeBox(acX0, -0.02, acZ1 - 0.08, acX1, 0.08, acZ1, mats.wallExterior, true, true)); // Concrete outer kerb
  floorsGroup.add(makeBox(acX0, -0.02, acZ0, acX0 + 0.08, 0.08, acZ1, mats.wallExterior, true, true)); // Concrete west kerb

  // Brushed Aluminium / Steel Horizontal Safety Railing (1,050 mm tall — matches Photo 2!)
  const railMat = mats.brushedSteel;
  const railZ = acZ1 - 0.045;
  // 3 Vertical posts along South edge + West corner return
  for (const rx of [acX0 + 0.05, (acX0 + acX1) / 2, acX1 - 0.05]) {
    floorsGroup.add(makeBox(rx - 0.022, 0.06, railZ - 0.022, rx + 0.022, 1.05, railZ + 0.022, railMat));
  }
  floorsGroup.add(makeBox(acX0 + 0.03, 0.06, acZ0 + 0.04, acX0 + 0.07, 1.05, acZ0 + 0.08, railMat));
  // 4 Horizontal safety rails along South + West return
  for (const ry of [0.22, 0.48, 0.74, 1.02]) {
    floorsGroup.add(makeBox(acX0 + 0.03, ry, railZ - 0.018, acX1 - 0.03, ry + 0.032, railZ + 0.018, railMat));
    floorsGroup.add(makeBox(acX0 + 0.03, ry, acZ0 + 0.04, acX0 + 0.066, ry + 0.032, railZ, railMat));
  }
  // Top vertical picket detail on right half of top rail (distinctive detail visible in Photo 2!)
  for (let px = (acX0 + acX1) / 2 + 0.08; px < acX1 - 0.08; px += 0.085) {
    floorsGroup.add(makeBox(px, 0.88, railZ - 0.010, px + 0.020, 1.02, railZ + 0.010, railMat));
  }

  // Multi-Split Outdoor Air-Con Condenser Unit (left/West side of Air-Con Ledge, leaving Bath 1 window access clear!)
  const cuX0 = 1.04, cuX1 = 1.94, cuZ0 = 7.12, cuZ1 = 7.46;
  floorsGroup.add(makeBox(cuX0, 0.02, cuZ0, cuX1, 0.76, cuZ1, mats.carpentryWhite, true, true));
  const fanGrille = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 24), mats.carpentryCharcoal);
  fanGrille.rotation.x = Math.PI / 2;
  fanGrille.position.set(cuX0 + 0.34, 0.40, cuZ1 + 0.005);
  floorsGroup.add(fanGrille);
  floorsGroup.add(makeBox(cuX0 + 0.08, -0.02, cuZ0 + 0.04, cuX0 + 0.14, 0.02, cuZ1 - 0.04, mats.matteBlack));
  floorsGroup.add(makeBox(cuX1 - 0.14, -0.02, cuZ0 + 0.04, cuX1 - 0.08, 0.02, cuZ1 - 0.04, mats.matteBlack));

  register('Flooring & Architectural Slabs', 'Architecture', 'Whole Unit', floorsGroup, true);

  // --------------------------------------------------------------------------
  // 2. 100% SOLID, OPAQUE STRUCTURAL & PARTITION WALLS (Exact SketchUp Alignment)
  // --------------------------------------------------------------------------
  const wallsGroup = new THREE.Group();
  const W = mats.wallInterior;
  const CAP = mats.wallTopCap;

  // --- North Exterior Wall of 3 Bedrooms (Z = 0.000..0.160, X = 0.000..9.236) ---
  addWallX(wallsGroup, 0.000, 9.236, 0.000, 0.160, W, CAP, [
    { start: 0.908, end: 2.815, y0: 0.55, y1: 2.25 }, // Main Bedroom Window
    { start: 3.867, end: 5.759, y0: 0.55, y1: 2.25 }, // Bedroom 2 Window
    { start: 6.561, end: 8.477, y0: 0.55, y1: 2.25 }, // Bedroom 3 Window
  ]);

  // --- West Exterior Structural Wall of Main Bedroom (X = 0.000..0.308, Z = 0.160..5.014) ---
  addSolidWall(wallsGroup, 0.000, 0.160, 0.308, 5.014, W, CAP);

  // --- Main Bedroom South-West Corner Step to Bath 1 (X = 0.308..1.165, Z = 4.701..5.014) ---
  addSolidWall(wallsGroup, 0.308, 4.701, 1.165, 5.014, W, CAP);

  // --- Bath 1 West Structural Wall (X = 0.858..1.165, Z = 5.014..6.661) ---
  addSolidWall(wallsGroup, 0.858, 5.014, 1.165, 6.661, W, CAP);

  // --- Main Bedroom | Bedroom 2 Wall + Jutted-Out Master Bedroom Doorway at X = 4.006..4.126 ---
  addSolidWall(wallsGroup, 3.109, 0.160, 3.418, 2.304, W, CAP); // Thick North RC shear wall
  addSolidWall(wallsGroup, 3.109, 2.304, 3.220, 3.595, W, CAP); // South partition (open below Z=3.595 into Master foyer!)
  // Jutted-out Master Bedroom entrance wall across corridor at X = 4.006..4.126 (matches SketchUp Face[174/177/179/199/208/212]!)
  addWallZ(wallsGroup, 3.595, 4.701, 4.006, 4.126, W, CAP, [
    { start: 3.635, end: 4.635, y0: 0, y1: 2.12 }, // Master Bedroom doorway opening (1,000 mm wide)
  ]);

  // --- Bedroom 2 | Bedroom 3 Partition Wall (X = 6.114..6.229, Z = 0.160..3.595) ---
  addSolidWall(wallsGroup, 6.114, 0.160, 6.229, 3.595, W, CAP);

  // --- Bedroom 3 | Living Wall (with L-SHAPED GLASS PANEL BEHIND THE SOFA!!) ---
  // North thick RC structural column/wall behind Scanteak bed (X = 8.911..9.246, Z = 0.160..2.299)
  addSolidWall(wallsGroup, 8.911, 0.160, 9.246, 2.299, W, CAP);
  // East wall behind Minotti Sofa (X = 9.122..9.246, Z = 2.299..3.595):
  // Solid 1,000mm half-wall below + GLASS PANEL (Y=1.00..2.10) + solid header beam (Y=2.10..2.60)
  addWallZ(wallsGroup, 2.299, 3.595, 9.122, 9.246, W, CAP, [
    { start: 2.32, end: 3.54, y0: 1.00, y1: 2.10 },
  ]);

  // --- Bedroom 2 & Bedroom 3 South Corridor Wall (Z = 3.487..3.595, X = 3.220..9.122) ---
  // Includes Bed 2 Door, Bed 3 Door, AND the South half of the L-shaped Glass Panel (X=7.509..9.122, Y=1.00..2.10)!
  addWallX(wallsGroup, 3.220, 9.122, 3.487, 3.595, W, CAP, [
    { start: 5.123, end: 6.002, y0: 0, y1: 2.12 },   // Bedroom 2 Door
    { start: 6.327, end: 7.209, y0: 0, y1: 2.12 },   // Bedroom 3 Door
    { start: 7.509, end: 9.122, y0: 1.00, y1: 2.10 }, // South return of L-shaped Glass Panel above Expedit_low!
  ]);

  // --- Bath 1 & Bath 2 Walls (100% Solid + Interior Tiling) ---
  // Bath 1 sliding doorway (X=2.053..2.949) matches Bath 2 doorway height (Y=0..2.10m)!
  addWallX(wallsGroup, 1.165, 5.743, 4.701, 4.806, W, CAP, [
    { start: 2.053, end: 2.949, y0: 0, y1: 2.10 }, // Bath 1 Sliding Doorway (matches Bath 2 height!)
    { start: 4.276, end: 5.302, y0: 0, y1: 2.10 }, // Bath 2 Hinged Doorway
  ]);
  addSolidWall(wallsGroup, 3.417, 4.806, 3.517, 6.562, W, CAP); // Bath 1 | Bath 2 divider
  addSolidWall(wallsGroup, 5.371, 4.806, 5.743, 6.661, W, CAP); // Bath 2 East structural RC wall
  addWallX(wallsGroup, 1.165, 5.743, 6.562, 6.661, W, CAP, [
    { start: 2.008, end: 2.794, y0: 1.00, y1: 2.20 }, // Bath 1 Window
    { start: 3.581, end: 4.167, y0: 1.60, y1: 2.20 }, // Bath 2 Window
  ]);
  // Two-Tone Luxury Interior Bathroom Wall Cladding:
  // DARK STONE tiles strictly inside Wet Shower Zones + LIGHT MARBLE tiles across Dry Vanity/WC walls!
  const addWallTile = (x0, y0, z0, x1, y1, z1, mat) => wallsGroup.add(makeBox(x0, y0, z0, x1, y1, z1, mat, false, true));
  const H_TILE = H - 0.016;
  // --- BATH 1 (X=1.165..3.417, Z=4.806..6.562; Shower Zone: X=1.165..2.008, Z=5.568..6.562) ---
  addWallTile(1.166, 0, 5.568, 1.174, H_TILE, 6.560, mats.bathDarkStoneWall);  // West Wet Shower Wall (Dark Stone!)
  addWallTile(1.174, 0, 6.552, 2.008, H_TILE, 6.561, mats.bathDarkStoneWall);  // South Wet Shower Wall (Dark Stone!)
  addWallTile(1.166, 0, 4.808, 1.174, H_TILE, 5.568, mats.bathWallTile);       // West Dry Entrance Wall (Light Marble)
  addWallTile(3.408, 0, 4.808, 3.416, H_TILE, 6.560, mats.bathWallTile);       // East Dry Vanity Wall (Light Marble)
  addWallTile(1.174, 0, 4.807, 2.052, H_TILE, 4.815, mats.bathWallTile);       // North Dry Wall West of Door (Light Marble)
  addWallTile(2.950, 0, 4.807, 3.408, H_TILE, 4.815, mats.bathWallTile);       // North Dry Wall East of Door (Light Marble)
  addWallTile(2.052, 2.102, 4.807, 2.950, H_TILE, 4.815, mats.bathWallTile);   // North Dry Door Lintel (Light Marble)
  addWallTile(2.008, 0, 6.552, 2.794, 0.998, 6.561, mats.bathWallTile);        // South Dry Wall below Window (Light Marble)
  addWallTile(2.008, 2.202, 6.552, 2.794, H_TILE, 6.561, mats.bathWallTile);   // South Dry Wall above Window (Light Marble)
  addWallTile(2.794, 0, 6.552, 3.408, H_TILE, 6.561, mats.bathWallTile);       // South Dry Wall East of Window (Light Marble)

  // --- BATH 2 (X=3.517..5.371, Z=4.806..6.562): Warm Creamy Terrazzo Shower Walls + Light Champagne Marble Dry Walls! ---
  addWallTile(3.518, 0, 5.863, 3.526, H_TILE, 6.560, mats.bath2TerrazzoWall);    // West Wet Shower Wall (Warm Creamy Terrazzo!)
  addWallTile(3.526, 0, 6.552, 3.581, H_TILE, 6.561, mats.bath2TerrazzoWall);    // South Wet Shower Corner (Warm Creamy Terrazzo!)
  addWallTile(3.581, 0, 6.552, 4.167, 1.598, 6.561, mats.bath2TerrazzoWall);     // South Wet Below Window (Warm Creamy Terrazzo!)
  addWallTile(3.581, 2.202, 6.552, 4.167, H_TILE, 6.561, mats.bath2TerrazzoWall);// South Wet Above Window (Warm Creamy Terrazzo!)
  addWallTile(4.167, 0, 6.552, 4.545, H_TILE, 6.561, mats.bath2TerrazzoWall);    // South Wet East of Window up to shifted glass!
  addWallTile(3.518, 0, 4.808, 3.526, H_TILE, 5.863, mats.bathWallTile);         // West Dry Entrance Wall (Light Marble)
  addWallTile(5.362, 0, 4.808, 5.370, H_TILE, 6.560, mats.bathWallTile);         // East Dry Towel Wall (Light Marble)
  addWallTile(3.526, 0, 4.807, 4.275, H_TILE, 4.815, mats.bathWallTile);         // North Dry Wall West of Door (Light Marble)
  addWallTile(5.303, 0, 4.807, 5.362, H_TILE, 4.815, mats.bathWallTile);         // North Dry Wall East of Door (Light Marble)
  addWallTile(4.275, 2.102, 4.807, 5.303, H_TILE, 4.815, mats.bathWallTile);     // North Dry Door Lintel (Light Marble)
  addWallTile(4.562, 0, 6.552, 5.362, H_TILE, 6.561, mats.bathWallTile);         // South Dry Vanity Wall (Light Marble)

  // --- Service Yard & Kitchen Walls (100% Solid!) ---
  // Kitchen-to-Service-Yard Partition (from Kitchen looking West into Yard):
  //   - LEFT (South Z=8.20..8.848): Full solid wall (0..2.60m) next to Kitchen sink carpentry!
  //   - CENTER (Z=7.26..8.20): Interactive Matte-Black Fluted Glass Bifold Door (0..2.14m) + solid lintel above!
  //   - RIGHT (North Z=6.661..7.26): Solid half-wall (0..0.90m) + Fixed Matte-Black Framed Glass Panel (0.90..2.14m) + solid lintel above!
  addWallZ(wallsGroup, 6.661, 8.848, 4.167, 4.295, W, CAP, [
    { start: 6.761, end: 8.748, y0: 1.00, y1: 2.20 }, // Service Yard West Interactive Slide-and-Swing Window
  ]);
  addWallZ(wallsGroup, 6.661, 8.848, 5.635, 5.750, W, CAP, [
    { start: 6.661, end: 7.260, y0: 0.915, y1: 2.14 }, // Right side (North): Fixed glass panel above 915mm peninsula counter!
    { start: 7.260, end: 8.200, y0: 0.00, y1: 2.14 },  // Center: Interactive bifold glass door opening
    // Left side (South Z=8.200..8.848): FULL SOLID WALL (0..2.60m)!
  ]);
  // Solid South exterior wall from Service Yard through Kitchen
  addSolidWall(wallsGroup, 4.167, 8.848, 9.234, 9.174, W, CAP);
  // Kitchen East Structural Wall (X = 8.900..9.234, Z = 6.399..8.848)
  addSolidWall(wallsGroup, 8.900, 6.399, 9.234, 8.848, W, CAP);

  // --- Living Room North & East Exterior Walls ---
  addWallX(wallsGroup, 9.236, 12.718, 1.370, 1.516, W, CAP, [
    { start: 9.957, end: 11.865, y0: 0.55, y1: 2.25 }, // Living Room Panoramic Window
  ]);
  // Living East wall behind TV Feature Wall (X = 12.427..12.718, Z = 1.516..3.339)
  addSolidWall(wallsGroup, 12.427, 1.516, 12.718, 3.339, W, CAP);
  // Living East structural wall behind Right-of-TV Built-In Cabinets (X = 12.528..12.718, Z = 3.339..5.104)
  addSolidWall(wallsGroup, 12.528, 3.339, 12.718, 5.104, W, CAP);

  // --- Main Entrance Foyer Wall (Exact SketchUp white wall vertices: X=9.234..9.402 & X=10.656..10.940!) ---
  // Opening X = 9.402..10.656 (1,254 mm wide) for Big + Small Main Timber Door & Big + Small Metal Gate!
  addSolidWall(wallsGroup, 9.234, 7.556, 9.402, 7.909, W, CAP);                  // West Entrance Pier (Face[94/101/113])
  addSolidWall(wallsGroup, 10.656, 7.562, 10.940, 7.920, W, CAP);                // East Entrance Pier (Face[127/141])
  addSolidWall(wallsGroup, 9.402, 7.562, 10.656, 7.920, W, CAP, 2.14, H);        // Doorway Header Lintel above 2,140mm

  // --- HOUSEHOLD SHELTER (BOMB SHELTER) REINFORCED CONCRETE CORE (Exact SketchUp Right-Angle Stepped Rebates!) ---
  addSolidWall(wallsGroup, 10.940, 5.104, 12.718, 5.368, mats.wallConcreteRC, CAP); // Shelter North RC
  addSolidWall(wallsGroup, 12.446, 5.368, 12.718, 7.652, mats.wallConcreteRC, CAP); // Shelter East RC
  addSolidWall(wallsGroup, 10.940, 7.652, 12.718, 7.920, mats.wallConcreteRC, CAP); // Shelter South RC
  // West RC Blast Wall with EXACT right-angle stepped rebates on BOTH sides of the shelter doorway!
  // North Side of Shelter Door: outer step ends at Z=5.923 (X=10.940..11.000), inner step juts 44mm South to Z=5.967 (X=11.000..11.222)!
  addSolidWall(wallsGroup, 10.940, 5.368, 11.000, 5.923, mats.wallConcreteRC, CAP);
  addSolidWall(wallsGroup, 11.000, 5.368, 11.222, 5.967, mats.wallConcreteRC, CAP);
  // South Side of Shelter Door: outer step starts at Z=6.710 (X=10.940..11.000), inner step juts 64mm North to Z=6.646 (X=11.000..11.222)!
  addSolidWall(wallsGroup, 10.940, 6.710, 11.000, 7.652, mats.wallConcreteRC, CAP);
  addSolidWall(wallsGroup, 11.000, 6.646, 11.222, 7.652, mats.wallConcreteRC, CAP);
  // Concrete lintel above the 2,020 mm blast doorway opening
  addSolidWall(wallsGroup, 10.940, 5.923, 11.222, 6.710, mats.wallConcreteRC, CAP, 2.02, H);
  // Stepped SCDF Steel Blast Door Frame Lining hugging BOTH right-angle concrete rebates + HDB vent sleeve!
  wallsGroup.add(makeBox(10.940, 0, 5.915, 11.005, 2.03, 5.932, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(10.996, 0, 5.923, 11.012, 2.03, 5.972, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(11.000, 0, 5.960, 11.224, 2.03, 5.976, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(10.940, 0, 6.702, 11.005, 2.03, 6.718, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(10.996, 0, 6.642, 11.012, 2.03, 6.710, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(11.000, 0, 6.638, 11.224, 2.03, 6.654, mats.shelterSteelDoor));
  wallsGroup.add(makeBox(10.940, 2.008, 5.915, 11.224, 2.045, 6.718, mats.shelterSteelDoor));
  // SCDF circular ventilation sleeve positioned directly ABOVE the Bomb Shelter blast door (standard HDB BTO design!)
  const ventSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.30, 24), mats.shelterSteelDoor);
  ventSleeve.rotation.z = Math.PI / 2;
  ventSleeve.position.set(11.08, 2.32, 6.32);
  wallsGroup.add(ventSleeve);
  // Dark interior duct ring so the circular vent reads crisply when the concealed door is swung open!
  const ventCore = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.31, 20), mats.carpentryCharcoal);
  ventCore.rotation.z = Math.PI / 2;
  ventCore.position.set(11.08, 2.32, 6.32);
  wallsGroup.add(ventCore);

  register('Structural & Interior Walls', 'Architecture', 'Whole Unit', wallsGroup, true);

  // --------------------------------------------------------------------------
  // 3. SINGLE COHESIVE L-SHAPED GLASS PANEL BEHIND SOFA (Seamless Mitred Corner, NO center mullions!)
  //    + Bath 1 & Bath 2 Half-Wall / Half-Glass Shower Separators
  // --------------------------------------------------------------------------
  const glassGroup = new THREE.Group();

  // Seamless L-shaped single cohesive glass panel wrapping Bedroom 3 SE corner (Y = 1.00..2.10)
  // Only slim perimeter top/bottom & wall-end channels — unbroken glass right through the 90° corner!
  const gx = 9.184, gz = 3.541;
  // Top & bottom slim U-channels wrapping seamlessly around the 90° corner
  glassGroup.add(makeBox(gx - 0.024, 1.00, 2.32, gx + 0.024, 1.028, gz + 0.024, mats.matteBlack));
  glassGroup.add(makeBox(gx - 0.024, 2.072, 2.32, gx + 0.024, 2.10, gz + 0.024, mats.matteBlack));
  glassGroup.add(makeBox(7.509, 1.00, gz - 0.024, gx + 0.024, 1.028, gz + 0.024, mats.matteBlack));
  glassGroup.add(makeBox(7.509, 2.072, gz - 0.024, gx + 0.024, 2.10, gz + 0.024, mats.matteBlack));
  // Slim wall-end abutment channels only (North end Z=2.32 and West end X=7.509)
  glassGroup.add(makeBox(gx - 0.024, 1.00, 2.32, gx + 0.024, 2.10, 2.346, mats.matteBlack));
  glassGroup.add(makeBox(7.509, 1.00, gz - 0.024, 7.535, 2.10, gz + 0.024, mats.matteBlack));
  // Continuous unbroken glass panes meeting cleanly at a frameless mitred 90° silicone glass corner!
  glassGroup.add(makeBox(gx - 0.007, 1.028, 2.346, gx + 0.007, 2.072, gz + 0.007, mats.windowGlass, false, false));
  glassGroup.add(makeBox(7.535, 1.028, gz - 0.007, gx - 0.007, 2.072, gz + 0.007, mats.windowGlass, false, false));

  // C) Bath 1 & Bath 2 Half-Wall (with Recessed Shampoo Niche) + Half-Glass Shower Separators
  // Exact match to SketchUp Grp[5] (Bath 1) & Grp[11] (Bath 2): 1,000mm tiled half-wall + 1,600mm glass panel to ceiling!
  glassGroup.add(buildHalfWallHalfGlassSeparator({
    x0: 1.957, x1: 2.127, z0: 5.568, z1: 6.562,
    halfWallH: 1.00,
    nicheDepth: 0.140, nicheZ0: 5.725, nicheZ1: 6.405, nicheY0: 0.595, nicheY1: 0.895,
    glassX0: 1.970, glassX1: 1.984,
    mats,
  }));
  // Bath 2: Fixed reeded glass separator shifted to EAST edge + Previous Dark Stone half-wall separator!
  glassGroup.add(buildHalfWallHalfGlassSeparator({
    x0: 4.391, x1: 4.561, z0: 5.863, z1: 6.562,
    halfWallH: 1.00,
    nicheDepth: 0.100, nicheZ0: 5.974, nicheZ1: 6.452, nicheY0: 0.595, nicheY1: 0.895,
    glassX0: 4.534, glassX1: 4.548,
    wetMat: mats.bathDarkStoneWall,
    dryMat: mats.bathDarkStoneWall,
    topMat: mats.bathDarkStoneWall,
    mats,
  }));

  // D) Right-of-Bifold Fixed Matte-Black Framed Fluted/Frosted Glass Panel (Z=6.661..7.260, Y=0.915..2.14, X=5.692)
  // Sits seamlessly atop the extruded 915mm Kitchen Peninsula quartz countertop!
  const kpx = 5.692;
  glassGroup.add(makeBox(kpx - 0.036, 0.915, 6.661, kpx + 0.036, 0.949, 7.260, mats.matteBlack));
  glassGroup.add(makeBox(kpx - 0.036, 2.106, 6.661, kpx + 0.036, 2.140, 7.260, mats.matteBlack));
  glassGroup.add(makeBox(kpx - 0.036, 0.915, 6.661, kpx + 0.036, 2.140, 6.695, mats.matteBlack));
  glassGroup.add(makeBox(kpx - 0.036, 0.915, 7.226, kpx + 0.036, 2.140, 7.260, mats.matteBlack));
  glassGroup.add(makeBox(kpx - 0.008, 0.949, 6.695, kpx + 0.008, 2.106, 7.226, mats.frostedGlass, false, false));

  register('Glass Panel Behind Sofa, Yard Partition & Toilet Separators', 'Architecture & Millwork', 'Living / Dining', glassGroup, true);

  // --------------------------------------------------------------------------
  // 4. BOMB SHELTER FEATURE CARPENTRY + CURVED DISPLAY CORNER + LIVING MIRROR
  //    + INTERACTIVE CONCEALED DOOR + INTERIOR METAL RACKS
  //    (Right-of-TV interactive 4-door wardrobe is now in interactiveMillwork.js!)
  // --------------------------------------------------------------------------
  const shelterCarpentry = new THREE.Group();

  // A) Living-Facing North Wall: ENTIRE FLOOR-TO-CEILING EDGE-TO-EDGE TINTED MIRROR (Zero wood panel!)
  //    Spans X = 10.940..12.528, Y = 0..2.60, flush on Z = 5.104 (with subtle luxury vertical panel hairline seams!)
  shelterCarpentry.add(makeBox(10.940, 0.0, 5.086, 12.528, H, 5.104, mats.tintedMirror));
  for (const mx of [11.469, 11.998]) {
    shelterCarpentry.add(makeBox(mx - 0.002, 0.0, 5.084, mx + 0.002, H, 5.088, mats.carpentryCharcoal, false, false));
  }

  // B) North-West Smooth Curved Quarter-Round Corner + SEAMLESS 3-TIER NICHE SYSTEM (ZERO Fluted Panels!)
  //    - Sleek seamless matte Cashmere-Greige curved lacquer base (Modern Luxury!)
  //    - Tier 1 (Y = 1.05..1.50 m): OPEN backlit curved-to-flat Key & Catchall Niche (sintered stone shelf!)
  //    - Tier 2 (Y = 1.52..2.02 m) & Tier 3 (Y = 2.04..2.58 m): Illuminated tinted-glass display niches!
  const cornerCx = 10.940, cornerCz = 5.341, R = 0.237;

  // Lower Smooth Curved Base (Y = 0..1.032 m): Sleek seamless matte cashmere-greige + recessed matte-black plinth!
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R - 0.018, 0.0, 0.06, mats.carpentryCharcoal));
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R, 0.06, 1.032, mats.carpentryGreige));
  // Crisp honed sintered stone continuous shelf slabs for all 3 full-depth curved-to-flat niches!
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R, 1.032, 1.054, mats.sinteredStoneKitchen)); // Tier 1 open key shelf
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R, 1.494, 1.520, mats.sinteredStoneKitchen)); // Tier 1 ceiling / Tier 2 floor
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R - 0.022, 2.010, 2.034, mats.carpentryCharcoal)); // Tier 2/3 divider
  shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R, 2.575, H, mats.carpentryGreige)); // Top ceiling cap

  // C) West Foyer-Facing Smooth Luxury Carpentry Cladding (X = 10.703..10.940, Z = 5.341..5.915 — ZERO Flutes!)
  shelterCarpentry.add(makeBox(10.722, 0.0, 5.341, 10.940, 0.06, 5.915, mats.carpentryCharcoal)); // Recessed plinth
  shelterCarpentry.add(makeBox(10.703, 0.06, 5.341, 10.940, 1.032, 5.915, mats.carpentryGreige)); // Smooth cashmere-greige base!
  // Clean full-height light cashmere-stone back liner (14 mm thick against RC wall) & South side cheek
  shelterCarpentry.add(makeBox(10.926, 1.054, 5.104, 10.940, 2.575, 5.915, mats.carpentryCharcoal));
  shelterCarpentry.add(makeBox(10.703, 1.054, 5.895, 10.940, H, 5.915, mats.carpentryGreige));
  // Continuous flat-to-curved horizontal shelves & top cap (Z = 5.341..5.915)
  shelterCarpentry.add(makeBox(10.703, 1.032, 5.341, 10.940, 1.054, 5.915, mats.sinteredStoneKitchen)); // Tier 1 Open Key Ledge
  shelterCarpentry.add(makeBox(10.703, 1.494, 5.341, 10.940, 1.520, 5.915, mats.sinteredStoneKitchen)); // Tier 1 Top / Tier 2 Floor
  shelterCarpentry.add(makeBox(10.725, 2.010, 5.341, 10.940, 2.034, 5.895, mats.carpentryCharcoal));    // Tier 2 Top / Tier 3 Floor
  shelterCarpentry.add(makeBox(10.703, 2.575, 5.341, 10.940, H, 5.915, mats.carpentryGreige));          // Top Ceiling Cap

  // Warm recessed LED cove strips inside ALL 3 tiers (curving cleanly into the NW corner!)
  for (const ly of [1.482, 1.998, 2.562]) {
    shelterCarpentry.add(makeBox(10.765, ly, 5.341, 10.790, ly + 0.012, 5.890, mats.warmLed, false, false));
    shelterCarpentry.add(makeQuarterCylinder(cornerCx, cornerCz, R * 0.72, ly, ly + 0.012, mats.warmLed));
  }

  // Tier 1 Open Key & Catchall Niche Props (Y = 1.054 m — generous open full-depth ledge!)
  shelterCarpentry.add(makeBox(10.75, 1.054, 5.56, 10.89, 1.076, 5.82, mats.leatherTan));         // Leather key valet tray
  shelterCarpentry.add(makeBox(10.79, 1.076, 5.62, 10.85, 1.092, 5.68, mats.matteBlack));         // Car key fob
  shelterCarpentry.add(makeBox(10.78, 1.076, 5.71, 10.86, 1.088, 5.78, mats.brushedBrass));       // House keys
  const diffJar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.095, 14), mats.ceramicWhite);
  diffJar.position.set(10.82, 1.102, 5.32);
  shelterCarpentry.add(diffJar);
  for (let r = -1; r <= 1; r++) {
    const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 6), mats.walnutWood);
    reed.position.set(10.82 + r * 0.010, 1.18, 5.32 + r * 0.008);
    reed.rotation.z = r * 0.18;
    shelterCarpentry.add(reed);
  }

  // Tier 2 & Tier 3 Concealed Storage Contents (revealed cleanly when interactive J-curved fluted doors open!)
  // Middle concealed niche (Y = 1.52..2.01): Mail/document organizer, tissue box & everyday grab-and-go basket
  shelterCarpentry.add(makeBox(10.76, 1.520, 5.54, 10.90, 1.66, 5.82, mats.carpentryWhite));
  shelterCarpentry.add(makeBox(10.76, 1.520, 5.28, 10.90, 1.72, 5.48, mats.carpentrySage));
  // Upper concealed niche (Y = 2.034..2.575): Extra household supplies & compact storage boxes
  shelterCarpentry.add(makeBox(10.76, 2.034, 5.48, 10.90, 2.26, 5.84, mats.rugWoven));
  shelterCarpentry.add(makeBox(10.76, 2.034, 5.24, 10.90, 2.22, 5.44, mats.travertine));

  // INTERACTIVE J-CURVED SMOKED-GLASS DISPLAY DOORS FOR TIER 2 (Middle) & TIER 3 (Top) NICHES!
  // Hinged at South-West edge (10.708, 5.908), wrapping seamlessly around the flat + R=237mm curved corner in slim-framed tinted glass,
  // with sleek brushed-brass vertical pull handles right on the curved North-East end beside the tinted mirror wall!
  const curvedNicheGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x4c433c,
    transparent: true,
    opacity: 0.40,
    roughness: 0.08,
    metalness: 0.18,
    depthWrite: false,
    clippingPlanes: mats.carpentryCharcoal.clippingPlanes,
  });

  const addJCurvedGlassDoor = (id, name, y0, y1) => {
    const pivot = new THREE.Group();
    pivot.position.set(10.708, 0, 5.908);
    const localFlatLen = 5.908 - 5.341; // 567 mm flat run North (-Z)
    const localCx = cornerCx - 10.708;  // +0.232 m
    const localCz = cornerCz - 5.908;   // -0.567 m
    const fH = 0.022;                   // Slim 22 mm matte-charcoal aluminium rail height
    const fMat = mats.carpentryCharcoal;

    // Helper: Build curved quarter-arc ribbon extruded from ya..yb between rIn..rOut
    const makeArcStrip = (rIn, rOut, ya, yb, mat, cast = true) => {
      const arcSh = new THREE.Shape();
      arcSh.absarc(0, 0, rOut, Math.PI, Math.PI / 2, true);
      arcSh.lineTo(0, rIn);
      arcSh.absarc(0, 0, rIn, Math.PI / 2, Math.PI, false);
      arcSh.closePath();
      const geo = new THREE.ExtrudeGeometry(arcSh, { depth: Math.max(0.004, yb - ya), bevelEnabled: false, curveSegments: 28 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(localCx, ya, localCz);
      m.castShadow = cast;
      m.receiveShadow = cast;
      return m;
    };

    // Slim Top & Bottom J-Curved Aluminium Rails (flat + quarter-arc!)
    for (const [ry0, ry1] of [[y0, y0 + fH], [y1 - fH, y1]]) {
      pivot.add(makeBox(-0.004, ry0, -localFlatLen, 0.014, ry1, 0.0, fMat));
      pivot.add(makeArcStrip(R - 0.022, R - 0.004, ry0, ry1, fMat, true));
    }
    // Vertical Hinge Stile (South end z = -0.022..0) & Vertical Latch Stile (Curved North-East end beside tinted mirror!)
    pivot.add(makeBox(-0.004, y0, -0.022, 0.014, y1, 0.0, fMat));
    pivot.add(makeBox(localCx - 0.022, y0, localCz - R + 0.004, localCx, y1, localCz - R + 0.022, fMat));

    // Continuous J-Curved Smoked/Bronze Architectural Glass Panel (flat pane + seamless curved quarter-arc glass!)
    pivot.add(makeBox(0.002, y0 + fH, -localFlatLen, 0.010, y1 - fH, -0.022, mats.tintedWardrobeGlass, false, false));
    pivot.add(makeArcStrip(R - 0.017, R - 0.009, y0 + fH, y1 - fH, mats.tintedWardrobeGlass, false));

    // Sleek Vertical Brushed-Gunmetal Pull Handle RIGHT ON THE CURVED END (just beside the North tinted mirror wall!)
    const hMid = (y0 + y1) / 2;
    const hHalf = Math.min(0.095, (y1 - y0) * 0.28);
    pivot.add(makeBox(localCx - 0.036, hMid - hHalf, localCz - R - 0.014, localCx - 0.018, hMid + hHalf, localCz - R + 0.006, mats.brushedGunmetal));

    pivot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = id; });
    shelterCarpentry.add(pivot);
    doors.push({
      id, name, room: 'Foyer / Entrance', pivot,
      type: 'hinged',
      openRad: THREE.MathUtils.degToRad(95), // Swings smoothly outward West (-X) into open Foyer!
      currentRad: 0, isOpen: false,
      hint: `Click to open / close ${name}`,
      toggle() { this.isOpen = !this.isOpen; },
    });
  };
  addJCurvedGlassDoor('shelter_niche_mid', 'Curved Glass Niche Door (Middle)', 1.522, 2.012);
  addJCurvedGlassDoor('shelter_niche_top', 'Curved Glass Niche Door (Upper)',  2.036, 2.572);

  //    2. Exact 115 mm smooth cashmere-greige pier between Concealed Shelter Door (Z=6.750) & Dedicated DB Box Recess (Z=6.865)!
  shelterCarpentry.add(makeBox(10.703, 0.06, 6.750, 10.940, H, 6.865, mats.carpentryGreige));
  shelterCarpentry.add(makeBox(10.722, 0.0, 6.750, 10.940, 0.06, 6.865, mats.carpentryCharcoal));
  //    3. Smooth Cashmere-Greige Header Above DB Box (Y = 2.18..2.60, Z = 6.865..7.562 — ZERO Fluted Panels!)
  shelterCarpentry.add(makeBox(10.708, 2.58, 5.915, 10.940, H, 6.755, mats.carpentryCharcoal));
  shelterCarpentry.add(makeBox(10.703, 2.18, 6.865, 10.940, H, 7.562, mats.carpentryGreige));
  // Warm LED toe-kick strip along Foyer DB Box base
  shelterCarpentry.add(makeBox(10.699, 0.015, 6.87, 10.709, 0.032, 7.55, mats.warmLed, false, false));

  // D) Bomb Shelter Interior Heavy-Duty L-Shaped Metal Racks (Bottom 2 rows REMOVED below Y=1.28m for Road Bike Parking!)
  for (const ry of [1.28, 1.80, 2.26]) {
    shelterCarpentry.add(makeBox(12.00, ry, 5.42, 12.42, ry + 0.03, 7.60, mats.brushedSteel));
    shelterCarpentry.add(makeBox(11.28, ry, 7.20, 12.00, ry + 0.03, 7.60, mats.brushedSteel));
  }
  for (const [ux, uz] of [[12.02, 5.44], [12.40, 5.44], [12.02, 7.58], [12.40, 7.58], [11.30, 7.22], [11.30, 7.58]]) {
    shelterCarpentry.add(makeBox(ux - 0.018, 0, uz - 0.018, ux + 0.018, 2.30, uz + 0.018, mats.carpentryCharcoal));
  }
  // Storage boxes neatly organized on the upper shelves (Y >= 1.28 m) well above the Road Bike!
  shelterCarpentry.add(makeBox(12.05, 1.31, 5.60, 12.36, 1.66, 6.12, mats.carpentryWhite));
  shelterCarpentry.add(makeBox(12.05, 1.31, 6.20, 12.36, 1.66, 6.72, mats.carpentryTaupe));
  shelterCarpentry.add(makeBox(11.36, 1.31, 7.26, 11.92, 1.64, 7.54, mats.carpentrySage));
  shelterCarpentry.add(makeBox(12.05, 1.83, 5.65, 12.36, 2.16, 6.25, mats.rugWoven));

  register('Bomb Shelter Feature Carpentry & Mirror', 'Architecture & Millwork', 'Household Shelter', shelterCarpentry, false);

  // --------------------------------------------------------------------------
  // 6. EXACT SKETCHUP & HDB 4-Room HDB WINDOWS (7 Windows Only!)
  //    - 4x HDB 3x3 grid windows (Main Bed, Bed 2, Bed 3, Living)
  //    - Bath 1: Interactive 2-piece window (upper top-hung transom + lower side-hung casement)
  //    - Bath 2: Interactive 1-piece top-hung awning window (opens outwards from bottom)
  //    - 1x Service Yard West window + Interactive HDB Retractable Outdoor Clothes Drying Rack!
  // --------------------------------------------------------------------------
  const windowsGroup = new THREE.Group();
  windowsGroup.add(buildHdb3x3WindowX(0.908, 2.815, 0.08, 0.55, 2.25, mats));  // Main Bedroom North
  windowsGroup.add(buildHdb3x3WindowX(3.867, 5.759, 0.08, 0.55, 2.25, mats));  // Bedroom 2 North
  windowsGroup.add(buildHdb3x3WindowX(6.561, 8.477, 0.08, 0.55, 2.25, mats));  // Bedroom 3 North
  windowsGroup.add(buildHdb3x3WindowX(9.957, 11.865, 1.44, 0.55, 2.25, mats)); // Living Room North
  windowsGroup.add(buildInteractiveBath1Window(2.008, 2.794, 6.61, 1.00, 2.20, mats, doors)); // Bath 1 Interactive 2-Piece
  windowsGroup.add(buildInteractiveBath2Window(3.581, 4.167, 6.61, 1.60, 2.20, mats, doors)); // Bath 2 Interactive 1-Piece Top-Hung
  windowsGroup.add(buildInteractiveYardWindow(6.761, 8.748, 4.23, 1.00, 2.20, mats, doors));  // Service Yard 2-Stage Slide & Swing Window!
  register('HDB Windows (Interactive Bath & Yard)', 'Architecture & Millwork', 'Whole Unit', windowsGroup, true);

  // Official HDB Retractable Stainless-Steel Outdoor Clothes Drying Rack (6 poles, 1,950 x 460 mm, interactive!)
  const dryingRackGroup = buildHdbOutdoorDryingRack(mats, doors);
  register('HDB Outdoor Drying Rack (Service Yard)', 'Architecture & Millwork', 'Service Yard', dryingRackGroup, true);

  // --------------------------------------------------------------------------
  // 7. INTERACTIVE DOORS (Click any door in 3D or press O for Bomb Shelter Door!)
  // --------------------------------------------------------------------------
  const doorsGroup = new THREE.Group();
  const doorSpecs = [
    // Concealed Fluted Bomb Shelter Carpentry Door (swings outward West into foyer!)
    {
      id: 'door_shelter',
      name: 'Bomb Shelter Concealed Door',
      room: 'Household Shelter',
      hingeX: 10.725, hingeZ: 6.75,
      width: 0.835, height: 2.58, thickness: 0.044,
      axis: 'z', leafDir: -1,
      openAngleDeg: 82, // +82° swings outward West (-X) into Foyer!
      initiallyOpen: false,
      doorMat: mats.oakWood, frameMat: mats.carpentryCharcoal, handleMat: mats.matteBlack,
      style: 'shelter_concealed',
    },
    // Shared Main Entrance Frame (X = 9.402..10.656, 1,254 mm opening) + Interactive BIG + SMALL Stone Doors & Angled-Louver Metal Gates!
    // Big Leaf (East side, 858 mm) + Small Leaf (West side, 318 mm) — Weathered Stone Laminate + Push-Pull Digital Locks!
    {
      id: 'door_main_big', name: 'Main Stone Door (Big Leaf · Digital Lock)', room: 'Foyer / Entrance',
      hingeX: 10.618, hingeZ: 7.62, width: 0.858, height: 2.12, thickness: 0.050,
      axis: 'x', leafDir: -1, openAngleDeg: -85, initiallyOpen: false,
      doorMat: mats.mainDoorStone, frameMat: mats.matteBlack, handleMat: mats.matteBlack, style: 'main_stone_big', skipFrame: true,
    },
    {
      id: 'door_main_small', name: 'Main Stone Door (Small Leaf)', room: 'Foyer / Entrance',
      hingeX: 9.440, hingeZ: 7.62, width: 0.318, height: 2.12, thickness: 0.050,
      axis: 'x', leafDir: 1, openAngleDeg: 85, initiallyOpen: false,
      doorMat: mats.mainDoorStone, frameMat: mats.matteBlack, handleMat: mats.matteBlack, style: 'main_stone_small', skipFrame: true,
    },
    {
      id: 'door_gate_big', name: 'Main Metal Gate (Big Leaf · Digital Lock)', room: 'Foyer / Entrance',
      hingeX: 10.618, hingeZ: 7.88, width: 0.858, height: 2.10, thickness: 0.036,
      axis: 'x', leafDir: -1, openAngleDeg: 88, initiallyOpen: false,
      doorMat: mats.gateSteel, frameMat: mats.gateSteel, handleMat: mats.matteBlack, style: 'gate_big', skipFrame: true,
    },
    {
      id: 'door_gate_small', name: 'Main Metal Gate (Small Leaf)', room: 'Foyer / Entrance',
      hingeX: 9.440, hingeZ: 7.88, width: 0.318, height: 2.10, thickness: 0.036,
      axis: 'x', leafDir: 1, openAngleDeg: -88, initiallyOpen: false,
      doorMat: mats.gateSteel, frameMat: mats.gateSteel, handleMat: mats.matteBlack, style: 'gate_small', skipFrame: true,
    },
    // Master Bedroom Door positioned at the jutted-out corridor wall (X = 4.066, Z = 3.635..4.635)!
    {
      id: 'door_main_bed', name: 'Main Bedroom Door', room: 'Main Bedroom',
      hingeX: 4.066, hingeZ: 3.66, width: 0.94, height: 2.10, thickness: 0.044,
      axis: 'z', leafDir: 1, openAngleDeg: -82, initiallyOpen: true,
      doorMat: mats.carpentryGreige, frameMat: mats.carpentryGreige, handleMat: mats.matteBlack, style: 'timber',
    },
    {
      id: 'door_bed2', name: 'Bedroom 2 Door', room: 'Bedroom 2',
      hingeX: 5.98, hingeZ: 3.54, width: 0.84, height: 2.10, thickness: 0.044,
      axis: 'x', leafDir: -1, openAngleDeg: -82, initiallyOpen: true,
      doorMat: mats.carpentryGreige, frameMat: mats.carpentryGreige, handleMat: mats.matteBlack, style: 'timber',
    },
    {
      id: 'door_bath2', name: 'Bath / WC 2 Door', room: 'Bath / WC 2',
      hingeX: 5.26, hingeZ: 4.75, width: 0.88, height: 2.08, thickness: 0.038,
      axis: 'x', leafDir: -1, openAngleDeg: 78, initiallyOpen: false,
      doorMat: mats.matteBlack, frameMat: mats.matteBlack, handleMat: mats.matteBlack, style: 'frosted',
    },
  ];

  for (const spec of doorSpecs) {
    const built = buildInteractiveDoor({ ...spec, mats });
    doorsGroup.add(built.group);
    doors.push(built.doorCtrl);
  }
  // Shared outer matte-black perimeter frame for Big + Small Main Entrance Door (X = 9.402..10.656)
  doorsGroup.add(makeBox(9.402, 0, 7.560, 9.440, 2.156, 7.680, mats.matteBlack));
  doorsGroup.add(makeBox(10.618, 0, 7.560, 10.656, 2.156, 7.680, mats.matteBlack));
  doorsGroup.add(makeBox(9.402, 2.120, 7.560, 10.656, 2.156, 7.680, mats.matteBlack));
  // Subtle center astragal meet strip & gate outer jamb posts at Z = 7.88
  doorsGroup.add(makeBox(9.402, 0, 7.855, 9.440, 2.13, 7.905, mats.matteBlack));
  doorsGroup.add(makeBox(10.618, 0, 7.855, 10.656, 2.13, 7.905, mats.matteBlack));

  // Master Bedroom Toilet (Bath / WC 1) Interactive Sliding Glass Door (height 2,080 mm — exact match to Bath 2 Door!)
  // Closed: covers X=2.04..2.97; Click to slide smoothly East along the jutted foyer wall to X=2.96..3.89!
  const bath1Slider = buildInteractiveSlidingDoor({
    id: 'door_bath1',
    name: 'Master Toilet Sliding Door',
    room: 'Bath / WC 1',
    closedX0: 2.04,
    width: 0.93,
    height: 2.08,
    zCenter: 4.668,
    thickness: 0.042,
    slideDistanceX: 0.92,
    trackX0: 2.02,
    trackX1: 3.96,
    initiallyOpen: false,
    mats,
  });
  doorsGroup.add(bath1Slider.group);
  doors.push(bath1Slider.doorCtrl);

  // Bedroom 3 (Study + Guest Room) Interactive Top-Hung Corridor Sliding Door!
  // Frees up the entire South-West interior floor swing so both standing desks fit comfortably!
  // Closed: covers X = 6.31..7.23; Click to slide smoothly East along corridor rail to X = 7.21..8.13!
  {
    const bed3SlideContainer = new THREE.Group();
    const sZ = 3.628, sH = 2.14, sW = 0.92, sT = 0.040;
    const closedX0 = 6.31, slideDist = 0.90;
    // Slim top matte-black overhead sliding track (zero floor track to trip on!)
    bed3SlideContainer.add(makeBox(6.28, sH + 0.006, sZ - 0.026, 8.18, sH + 0.062, sZ + 0.026, mats.matteBlack));
    // Crisp doorway jamb trim inside opening (X=6.327..7.209)
    bed3SlideContainer.add(makeBox(6.327, 0, 3.487, 6.352, 2.12, 3.595, mats.oakWood));
    bed3SlideContainer.add(makeBox(7.184, 0, 3.487, 7.209, 2.12, 3.595, mats.oakWood));
    bed3SlideContainer.add(makeBox(6.327, 2.095, 3.487, 7.209, 2.12, 3.595, mats.oakWood));

    // Solid-core warm oak acoustic sliding door leaf with slim matte-black perimeter trim & recessed flush pulls!
    const leaf = new THREE.Group();
    leaf.position.set(closedX0, 0, sZ);
    leaf.add(makeBox(0, 0.010, -sT / 2, sW, sH, sT / 2, mats.oakWood));
    // Subtle vertical matte-black edge stiles & acoustic brush seal line
    leaf.add(makeBox(0, 0.010, -sT / 2 - 0.002, 0.024, sH, sT / 2 + 0.002, mats.matteBlack));
    leaf.add(makeBox(sW - 0.024, 0.010, -sT / 2 - 0.002, sW, sH, sT / 2 + 0.002, mats.matteBlack));
    // Slim recessed vertical matte-black pulls on both Corridor (+Z) and Room (-Z) faces
    leaf.add(makeBox(0.065, 0.88, -sT / 2 - 0.012, 0.095, 1.32, sT / 2 + 0.012, mats.matteBlack));
    // Upper carriage hanger rollers connecting to top rail
    leaf.add(makeBox(0.12, sH, -0.010, 0.16, sH + 0.035, 0.010, mats.matteBlack));
    leaf.add(makeBox(sW - 0.16, sH, -0.010, sW - 0.12, sH + 0.035, 0.010, mats.matteBlack));

    leaf.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'door_bed3'; });
    bed3SlideContainer.add(leaf);
    doorsGroup.add(bed3SlideContainer);

    doors.push({
      id: 'door_bed3',
      name: 'Bedroom 3 Acoustic Sliding Door',
      room: 'Bedroom 3 (Study)',
      pivot: leaf,
      type: 'sliding',
      baseX: closedX0,
      slideDistanceX: slideDist,
      isOpen: false,
      currentSlide: 0,
      hint: 'Click to slide open / close Bedroom 3 Sliding Door',
      toggle() { this.isOpen = !this.isOpen; },
    });
  }

  // Kitchen-to-Service-Yard Interactive Accordion Bifold Glass Door (Z=7.26..8.20, X=5.692 — folds North to Glass Panel side!)
  const yardBifold = buildInteractiveBifoldDoor({
    id: 'door_yard_bifold',
    name: 'Service Yard Bifold Glass Door',
    room: 'Service Yard',
    xCenter: 5.692,
    zNorth: 7.26,
    width: 0.94,
    height: 2.14,
    mats,
    doors,
  });
  doorsGroup.add(yardBifold);

  register('Interactive Interior & Shelter Doors', 'Architecture & Millwork', 'Whole Unit', doorsGroup, true);

  // --------------------------------------------------------------------------
  // 8. HDB BTO 4-Room HDB CEILING, L-BOX COVE & ARCHITECTURAL LIGHTING
  //    (Toggleable via 'O' key or 'Ceiling O' toolbar button for top-down viewing!)
  //    Official HDB BTO 4-Room HDB Specifications & Regulations Applied:
  //    - Structural RC ceiling underside at exact 2,600 mm (Y = 2.600..2.700 m)
  //    - False ceiling / perimeter L-box coves strictly preserve >= 2,400 mm clear
  //      headroom (built at Y = 2.460..2.600 m -> 2,460 mm clear headroom!)
  //    - Non-combustible gypsum plaster finish in Living/Dining/Bedrooms/Corridor
  //    - NO false ceiling inside Household Shelter (bare RC concrete slab per SCDF),
  //      Bath 1, Bath 2, Kitchen, or Service Yard (exposed 2,600 mm painted slab per HDB!)
  //    - Air-Con Ledge (outdoor) remains completely open to the sky!
  // --------------------------------------------------------------------------
  const ceilingGroup = new THREE.Group();

  // Helper: Two-layer ceiling slab (clean matte interior underside Y=2.600..2.684 + crisp architectural roof top Y=2.684..2.700)
  // castShadow = false so daylight still illuminates the interior naturally in Walk mode!
  const addCeilingSlab = (x0, z0, x1, z1, underMat = mats.ceilingPlaster) => {
    ceilingGroup.add(makeBox(x0, H, z0, x1, H + 0.084, z1, underMat, false, true));
    ceilingGroup.add(makeBox(x0, H + 0.084, z0, x1, H + 0.100, z1, mats.ceilingTopSlab, false, true));
  };

  // Exact non-overlapping indoor roof footprint matching outer wall perimeters to 1 mm (Air-Con Ledge left open!)
  addCeilingSlab(0.000, 0.000, 9.236, 4.701, mats.ceilingPlaster);   // Main Bed, Bed 2, Bed 3 & Corridor
  addCeilingSlab(0.000, 4.701, 0.858, 5.014, mats.ceilingPlaster);   // Main Bed SW structural corner cap
  addCeilingSlab(0.858, 4.701, 5.743, 6.661, mats.ceilingPlaster);   // Bath / WC 1 & Bath / WC 2 (exposed 2,600 mm slab)
  addCeilingSlab(5.743, 4.701, 9.236, 5.104, mats.ceilingPlaster);   // Open Dining Hall (North strip)
  addCeilingSlab(5.743, 5.104, 9.234, 6.661, mats.ceilingPlaster);   // Open Dining Hall (Main)
  addCeilingSlab(4.167, 6.661, 9.234, 9.174, mats.ceilingPlaster);   // Service Yard & Kitchen (exposed 2,600 mm slab)
  addCeilingSlab(9.236, 1.370, 12.718, 5.104, mats.ceilingPlaster);  // Living Room
  addCeilingSlab(9.234, 5.104, 10.940, 7.920, mats.ceilingPlaster);  // Main Entrance Foyer
  addCeilingSlab(10.940, 5.104, 12.718, 7.920, mats.ceilingConcrete);// Household Shelter (bare RC concrete ceiling per SCDF!)

  // Subtle exterior parapet trim border around top perimeter (gives clean architectural crispness in Orbit mode!)
  const addParapetEdge = (x0, z0, x1, z1) => {
    ceilingGroup.add(makeBox(x0, H + 0.100, z0, x1, H + 0.122, z1, mats.wallTopCap, false, true));
  };
  addParapetEdge(0.000, 0.000, 9.236, 0.045);    // North bedrooms edge
  addParapetEdge(9.236, 1.370, 12.718, 1.415);   // North living edge
  addParapetEdge(12.673, 1.370, 12.718, 7.920);  // East living + shelter edge
  addParapetEdge(9.234, 7.875, 12.718, 7.920);   // South foyer + shelter edge
  addParapetEdge(4.167, 9.129, 9.234, 9.174);    // South kitchen + yard edge
  addParapetEdge(4.167, 6.661, 4.212, 9.174);    // West service yard edge
  addParapetEdge(0.858, 6.616, 4.212, 6.661);    // South baths edge
  addParapetEdge(0.858, 4.701, 0.903, 6.661);    // West bath 1 edge
  addParapetEdge(0.000, 0.000, 0.045, 5.014);    // West main bed edge
  addParapetEdge(0.000, 4.969, 0.903, 5.014);    // Main bed SW return
  addParapetEdge(9.191, 0.000, 9.236, 1.415);    // Bed 3 / Living step
  addParapetEdge(9.189, 7.875, 9.234, 9.174);    // Kitchen / Foyer step

  // --- HDB-Compliant Perimeter Gypsum L-Box Coves (Y = 2.460..2.600 m -> 2,460 mm Clear Headroom >= 2,400 mm HDB Min!) ---
  const addLBoxX = (x0, x1, z0, z1, ledSide) => {
    const yBot = 2.460;
    // Main soffit drop box
    ceilingGroup.add(makeBox(x0, yBot, z0, x1, H, z1, mats.ceilingPlaster, false, true));
    // Cove light lip + recessed warm LED channel facing room center!
    const lipZ0 = ledSide > 0 ? z1 : z0 - 0.055;
    const lipZ1 = ledSide > 0 ? z1 + 0.055 : z0;
    ceilingGroup.add(makeBox(x0, yBot, lipZ0, x1, yBot + 0.036, lipZ1, mats.ceilingPlaster, false, true));
    const ledZ0 = ledSide > 0 ? z1 + 0.008 : z0 - 0.042;
    const ledZ1 = ledSide > 0 ? z1 + 0.042 : z0 - 0.008;
    ceilingGroup.add(makeBox(x0 + 0.02, yBot + 0.036, ledZ0, x1 - 0.02, yBot + 0.050, ledZ1, mats.warmLed, false, false));
  };
  const addLBoxZ = (z0, z1, x0, x1, ledSide) => {
    const yBot = 2.460;
    ceilingGroup.add(makeBox(x0, yBot, z0, x1, H, z1, mats.ceilingPlaster, false, true));
    const lipX0 = ledSide > 0 ? x1 : x0 - 0.055;
    const lipX1 = ledSide > 0 ? x1 + 0.055 : x0;
    ceilingGroup.add(makeBox(lipX0, yBot, z0, lipX1, yBot + 0.036, z1, mats.ceilingPlaster, false, true));
    const ledX0 = ledSide > 0 ? x1 + 0.008 : x0 - 0.042;
    const ledX1 = ledSide > 0 ? x1 + 0.042 : x0 - 0.008;
    ceilingGroup.add(makeBox(ledX0, yBot + 0.036, z0 + 0.02, ledX1, yBot + 0.050, z1 - 0.02, mats.warmLed, false, false));
  };

  // Helper: True HOLLOW Recessed Curtain Pelmet along North Window Wall (hides curtain track completely inside ceiling pocket!)
  // Creates an open ceiling recess (zWall..zApron0) + front gypsum pelmet apron (zApron0..zApron1, yBot..H) + optional cove lip!
  const addRecessedPelmetX = (x0, x1, zApron0, zApron1, yBot = 2.420, withSouthCove = false) => {
    // Front vertical gypsum pelmet apron wall
    ceilingGroup.add(makeBox(x0, yBot, zApron0, x1, H, zApron1, mats.ceilingPlaster, false, true));
    // Soft concealed warm LED curtain-wash grazing strip tucked inside the hollow pocket behind the pelmet!
    ceilingGroup.add(makeBox(x0 + 0.04, yBot + 0.018, zApron0 - 0.014, x1 - 0.04, yBot + 0.032, zApron0, mats.warmLed, false, false));
    if (withSouthCove) {
      // Continuous Living Room L-box cove lip + warm LED channel facing South into the room!
      ceilingGroup.add(makeBox(x0, yBot, zApron1, x1, yBot + 0.036, zApron1 + 0.055, mats.ceilingPlaster, false, true));
      ceilingGroup.add(makeBox(x0 + 0.02, yBot + 0.036, zApron1 + 0.008, x1 - 0.02, yBot + 0.050, zApron1 + 0.042, mats.warmLed, false, false));
    }
  };

  // Living Room Sculpted Organic Curvy Cove Lighting (Inspired by User Reference Photo!)
  // Strictly limited to North Window Wall + East TV & Wardrobe Wall:
  //   - Start end: Left corner of Window Wall (X = 9.25, Z = 1.84)
  //   - End end:   Right corner of Right-of-TV Wardrobe (X = 12.20..12.528, Z = 5.08)
  //   - Preserves hollow recessed Day-Curtain Pelmet pocket (Z = 1.516..1.72) along North Window Wall!
  //   - Preserves HDB-compliant 2,460 mm clear headroom (Y = 2.460..2.600) & flush coverage over shortened wardrobe!
  {
    const yBot = 2.460;
    const coveHeight = H - yBot; // 140 mm drop

    // Subtle concealed warm LED grazing strip tucked inside the hollow North day-curtain pocket (Z=1.52..1.72)
    const northPelmetLed = makeBox(9.28, yBot + 0.018, 1.706, 12.38, yBot + 0.032, 1.720, mats.warmLed, false, false);
    ceilingGroup.add(northPelmetLed);
    regEmissive('living_cove', northPelmetLed);

    // Smooth organic inner edge spline in world (X, Z) from Left Window Corner -> NE Sweeping Curve -> Right Wardrobe Corner!
    // Clears Living Room 52" ceiling fan blades (center 10.82, 3.12, max X = 11.46) with comfortable breathing room!
    const coveCtrlPts = [
      new THREE.Vector2(9.25,  1.84), // Left corner of Window Wall (Start!)
      new THREE.Vector2(10.05, 1.84), // Clean straight pelmet span along window
      new THREE.Vector2(10.85, 1.85), // Beginning gentle sweep
      new THREE.Vector2(11.45, 1.94), // Sweeping gracefully away from window wall
      new THREE.Vector2(11.80, 2.22), // Lush organic corner curve around NE Living
      new THREE.Vector2(11.62, 2.66), // Signature sculptural inward bow above TV feature wall!
      new THREE.Vector2(11.78, 3.24), // Flowing S-wave transition from TV to Wardrobe
      new THREE.Vector2(11.98, 3.88), // Slim graceful arc gliding over 300mm-deep Wardrobe
      new THREE.Vector2(11.88, 4.52), // Gentle secondary sculptural curve
      new THREE.Vector2(12.18, 5.08), // Right corner of Wardrobe flush with South mirror wall (End!)
    ];
    const spline2D = new THREE.SplineCurve(coveCtrlPts);
    const curveSamples = spline2D.getPoints(96);

    // Helper: compute unit outward normal pointing INTO the Living Room (-X / +Z side of the curve)
    const getRoomNormal = (idx) => {
      const prev = curveSamples[Math.max(0, idx - 1)];
      const next = curveSamples[Math.min(curveSamples.length - 1, idx + 1)];
      const tx = next.x - prev.x;
      const tz = next.y - prev.y;
      const len = Math.hypot(tx, tz) || 1;
      // Tangent goes roughly +X then +Z -> room center is to the RIGHT of tangent: (-tz, +tx)
      return new THREE.Vector2(-tz / len, tx / len);
    };

    // 1. Main Dropped Curvy Gypsum Bulkhead (Y = 2.460..2.600)
    // Remember ExtrudeGeometry + rotateX(-PI/2) maps Shape(sx, sy) -> World(sx, y, -sy), so sy = -z!
    const mainShape = new THREE.Shape();
    mainShape.moveTo(9.25, -1.72);      // North pelmet front wall, Left corner
    mainShape.lineTo(12.528, -1.72);    // NE outer corner
    mainShape.lineTo(12.528, -5.08);    // SE outer corner (Right corner of Wardrobe!)
    for (let i = curveSamples.length - 1; i >= 0; i--) {
      mainShape.lineTo(curveSamples[i].x, -curveSamples[i].y);
    }
    mainShape.closePath();

    const mainGeo = new THREE.ExtrudeGeometry(mainShape, { depth: coveHeight, bevelEnabled: false });
    mainGeo.rotateX(-Math.PI / 2);
    const mainMesh = new THREE.Mesh(mainGeo, mats.ceilingPlaster);
    mainMesh.position.y = yBot;
    mainMesh.receiveShadow = true;
    ceilingGroup.add(mainMesh);

    // 2. Sculpted Curvy Cove Light Lip (56 mm proud lower shelf, Y = 2.460..2.494) following the exact organic curve!
    const lipWidth = 0.056;
    const lipOuterPts = curveSamples.map((p, i) => {
      const n = getRoomNormal(i);
      const tap = (i === 0 || i === curveSamples.length - 1) ? 0.0 : lipWidth;
      return new THREE.Vector2(p.x + n.x * tap, p.y + n.y * tap);
    });
    const lipShape = new THREE.Shape();
    lipShape.moveTo(curveSamples[0].x, -curveSamples[0].y);
    for (let i = 1; i < curveSamples.length; i++) lipShape.lineTo(curveSamples[i].x, -curveSamples[i].y);
    for (let i = lipOuterPts.length - 1; i >= 0; i--) lipShape.lineTo(lipOuterPts[i].x, -lipOuterPts[i].y);
    lipShape.closePath();

    const lipGeo = new THREE.ExtrudeGeometry(lipShape, { depth: 0.034, bevelEnabled: false });
    lipGeo.rotateX(-Math.PI / 2);
    const lipMesh = new THREE.Mesh(lipGeo, mats.ceilingPlaster);
    lipMesh.position.y = yBot;
    lipMesh.receiveShadow = true;
    ceilingGroup.add(lipMesh);

    // 3. Continuous Warm 3000K Concealed LED Tube tucked smoothly inside the curved cove channel!
    const ledPts3D = [];
    for (let i = 1; i < curveSamples.length - 1; i++) {
      const p = curveSamples[i];
      const n = getRoomNormal(i);
      ledPts3D.push(new THREE.Vector3(p.x + n.x * 0.026, yBot + 0.044, p.y + n.y * 0.026));
    }
    const ledCurve3D = new THREE.CatmullRomCurve3(ledPts3D);
    const ledTube = new THREE.Mesh(new THREE.TubeGeometry(ledCurve3D, 96, 0.011, 8, false), mats.warmLed);
    ceilingGroup.add(ledTube);
    regEmissive('living_cove', ledTube);

    // 4. Soft Buttery Warm Ceiling-Wash Glow Ribbon hugging the ceiling directly along the curved cove edge!
    const washCanvas = document.createElement('canvas');
    washCanvas.width = 64;
    washCanvas.height = 128;
    const wctx = washCanvas.getContext('2d');
    const wg = wctx.createLinearGradient(0, 0, 0, 128);
    wg.addColorStop(0.0, 'rgba(255, 224, 168, 0.72)');
    wg.addColorStop(0.28, 'rgba(255, 210, 140, 0.36)');
    wg.addColorStop(0.65, 'rgba(255, 198, 120, 0.10)');
    wg.addColorStop(1.0, 'rgba(255, 190, 110, 0.0)');
    wctx.fillStyle = wg;
    wctx.fillRect(0, 0, 64, 128);
    const washTex = new THREE.CanvasTexture(washCanvas);
    washTex.colorSpace = THREE.SRGBColorSpace;
    const washMat = new THREE.MeshBasicMaterial({
      map: washTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      clippingPlanes: mats.ceilingPlaster.clippingPlanes,
    });
    const washPositions = [];
    const washUvs = [];
    const washIndices = [];
    const washSpan = 0.42;
    for (let i = 0; i < curveSamples.length; i++) {
      const p = curveSamples[i];
      const n = getRoomNormal(i);
      const u = i / (curveSamples.length - 1);
      washPositions.push(p.x, H - 0.004, p.y);
      washPositions.push(p.x + n.x * washSpan, H - 0.004, p.y + n.y * washSpan);
      washUvs.push(u, 1.0, u, 0.0);
      if (i < curveSamples.length - 1) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        washIndices.push(a, b, c, b, d, c);
      }
    }
    const washGeo = new THREE.BufferGeometry();
    washGeo.setAttribute('position', new THREE.Float32BufferAttribute(washPositions, 3));
    washGeo.setAttribute('uv', new THREE.Float32BufferAttribute(washUvs, 2));
    washGeo.setIndex(washIndices);
    const washMesh = new THREE.Mesh(washGeo, washMat);
    ceilingGroup.add(washMesh);
    regVis('living_cove', washMesh);
    regAnchor('living_cove', [10.45, 2.50, 1.88], 0.34, 'Living Curvy Cove Light');
    regAnchor('living_cove', [11.68, 2.50, 2.66], 0.34);
    regAnchor('living_cove', [11.96, 2.50, 4.18], 0.34);
  }

  // All 3 Bedrooms: True Hollow Recessed Curtain Pelmets along North Window Walls (Y = 2.420..2.600 m -> 2,420 mm clear headroom!)
  addRecessedPelmetX(0.308, 3.109, 0.345, 0.400, 2.420, false); // Main Bedroom Blackout Curtain Pelmet (pocket Z=0.16..0.345)
  addRecessedPelmetX(3.418, 6.114, 0.335, 0.390, 2.420, false); // Bedroom 2 Curtain Pelmet (pocket Z=0.16..0.335)
  addRecessedPelmetX(6.229, 8.911, 0.315, 0.365, 2.420, false); // Bedroom 3 Curtain Pelmet (hides existing Bed 3 ceiling track!)

  // --- Architectural Ceiling Lighting, Soft Warm Halos & Modern Slim DC Fans (all hide cleanly with Ceiling 'O'!) ---
  const haloTex = createLightHaloTexture();
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: 0xffdfad,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const addLightHalo = (x, y, z, scale = 0.28, circuitId = null) => {
    const sp = new THREE.Sprite(haloMat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    ceilingGroup.add(sp);
    regVis(circuitId, sp);
    return sp;
  };

  // Helper: Recessed architectural LED pin-downlight with warm real-life lens halo!
  const addDownlight = (x, z, outerR = 0.050, trimMat = mats.carpentryWhite, yBase = H, circuitId = null) => {
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR, 0.014, 20), trimMat);
    trim.position.set(x, yBase - 0.007, z);
    ceilingGroup.add(trim);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(outerR * 0.72, outerR * 0.72, 0.008, 18), mats.warmLed);
    lens.position.set(x, yBase - 0.013, z);
    ceilingGroup.add(lens);
    regEmissive(circuitId, lens);
    addLightHalo(x, yBase - 0.025, z, outerR * 5.2, circuitId);
    regAnchor(circuitId, [x, yBase - 0.04, z], 0.16);
  };

  // Helper: Modern surface-mounted architectural cylindrical LED spotlight (matches Kitchen/Yard inspiration photo!)
  const addSurfaceSpot = (x, z, r = 0.044, h = 0.085, bodyMat = mats.carpentryWhite, circuitId = null) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), bodyMat);
    body.position.set(x, H - h / 2, z);
    ceilingGroup.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.76, r * 0.76, 0.008, 18), mats.warmLed);
    lens.position.set(x, H - h - 0.002, z);
    ceilingGroup.add(lens);
    regEmissive(circuitId, lens);
    addLightHalo(x, H - h - 0.016, z, r * 5.5, circuitId);
    regAnchor(circuitId, [x, H - h, z], 0.18);
  };

  // Helper: Modern Slim Flush-Mount Warm LED Ceiling Disc Light (Bed 2, Bed 3, Baths, Shelter)
  const addFlushCeilingLight = (x, z, r = 0.20, h = 0.042, ringMat = mats.carpentryWhite, circuitId = null) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, h, 28), ringMat);
    base.position.set(x, H - h / 2, z);
    ceilingGroup.add(base);
    const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.012, 28), mats.warmLed);
    diffuser.position.set(x, H - h - 0.003, z);
    ceilingGroup.add(diffuser);
    regEmissive(circuitId, diffuser);
    addLightHalo(x, H - h - 0.02, z, r * 2.8, circuitId);
    regAnchor(circuitId, [x, H - h, z], Math.max(0.18, r * 1.3));
  };

  // Helper: Slim Singapore HDB Hugger DC Ceiling Fan with Spinning Blade Rotor + Switchable Warm LED Light!
  const addModernCeilingFan = (x, z, bladeRadius = 0.62, hubMat = mats.matteBlack, bladeMat = mats.walnutWood, fanCircuitId = null, lightCircuitId = null) => {
    const fan = new THREE.Group();
    fan.position.set(x, H, z);
    // Ceiling canopy + short 110 mm hugger downrod
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.045, 20), hubMat);
    canopy.position.y = -0.022;
    fan.add(canopy);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 14), hubMat);
    rod.position.y = -0.10;
    fan.add(rod);
    // Slim cylindrical DC motor housing
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.068, 24), hubMat);
    motor.position.y = -0.195;
    fan.add(motor);
    // Warm integrated bottom LED luminaire disc
    const ledDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.086, 0.024, 24), mats.warmLed);
    ledDisc.position.y = -0.240;
    fan.add(ledDisc);
    regEmissive(lightCircuitId, ledDisc);
    // 3 Sculpted Aerodynamic Blades mounted on a spinning rotor hub (controlled by fan switch!)
    const bladeRotor = new THREE.Group();
    bladeRotor.position.y = -0.195;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.4;
      const bWrap = new THREE.Group();
      bWrap.rotation.y = a;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(bladeRadius - 0.08, 0.010, 0.115), bladeMat);
      blade.position.set(0.09 + (bladeRadius - 0.08) / 2, 0, 0);
      blade.rotation.x = 0.10; // Subtle aerodynamic pitch
      bWrap.add(blade);
      bladeRotor.add(bWrap);
    }
    fan.add(bladeRotor);
    ceilingGroup.add(fan);
    if (circuits && fanCircuitId) {
      circuits.registerFan(fanCircuitId, { rotor: bladeRotor, axis: 'y', speed: -5.8 });
      circuits.registerAnchor(fanCircuitId, [x, H - 0.20, z], bladeRadius * 0.85);
    }
    regAnchor(lightCircuitId, [x, H - 0.25, z], 0.20);
  };

  // 1) Living Room: 52" Matte-Black & Gunmetal DC Ceiling Fan with Integrated Warm LED Light ONLY (4 spotlights removed!)
  addModernCeilingFan(10.82, 3.12, 0.64, mats.matteBlack, mats.carpentryCharcoal, 'living_fan', 'living_fan_light');
  addLightHalo(10.82, H - 0.255, 3.12, 0.54, 'living_fan_light');

  // 2) Dining Area: Sleek Modern Architectural Linear LED Tube Pendant Light centered over Dining Table (X=7.90, Z=5.30)
  {
    const px = 7.90, pz = 5.30, yTube = 1.90, tubeLen = 1.24, tubeR = 0.019;
    // Slim matte-black ceiling canopy + 2 slender matte-black suspension rods
    ceilingGroup.add(makeBox(px - 0.46, H - 0.024, pz - 0.028, px + 0.46, H, pz + 0.028, mats.matteBlack, false, false));
    for (const dx of [-0.42, 0.42]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, H - (yTube + tubeR), 10), mats.matteBlack);
      rod.position.set(px + dx, (H + yTube + tubeR) / 2, pz);
      ceilingGroup.add(rod);
      // Slim matte-black suspension collar ring hugging the glowing tube
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(tubeR + 0.004, tubeR + 0.004, 0.024, 20), mats.matteBlack);
      collar.rotation.z = Math.PI / 2;
      collar.position.set(px + dx, yTube, pz);
      ceilingGroup.add(collar);
    }
    // Frosted glowing architectural cylindrical LED glass/acrylic tube (Ø38mm x 1,240mm!)
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 24), mats.pendantGlowWhite);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(px, yTube, pz);
    ceilingGroup.add(tube);
    regEmissive('dining_light', tube);
    // Matte-black machined cylindrical end caps on both tips of the tube light
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(tubeR + 0.002, tubeR + 0.002, 0.028, 20), mats.matteBlack);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(px + side * (tubeLen / 2 + 0.012), yTube, pz);
      ceilingGroup.add(cap);
    }
    // Soft continuous warm ambient glow halos along the tube length
    for (const hx of [-0.42, 0.0, 0.42]) {
      addLightHalo(px + hx, yTube - 0.02, pz, 0.44, 'dining_light');
    }
    regAnchor('dining_light', [px, yTube, pz], 0.36);
    // 2 Warm Accent Pin-Downlights washing the Coffee Bar Counter
    addDownlight(6.48, 5.25, 0.042, mats.carpentryWhite, H, 'coffee_lights');
    addDownlight(6.48, 6.12, 0.042, mats.carpentryWhite, H, 'coffee_lights');
  }

  // 3) Corridor & Main Entrance Foyer Recessed Downlights
  for (const cx of [4.95, 6.70, 8.45]) addDownlight(cx, 4.15, 0.050, mats.matteBlack, H, 'corridor_lights');
  addDownlight(10.02, 5.78, 0.052, mats.matteBlack, H, 'foyer_lights');
  addDownlight(10.02, 6.95, 0.052, mats.matteBlack, H, 'foyer_lights');

  // 4) Kitchen Sleek Matte-Black Linear Track Light (Parallel to Kitchen Sink & Induction Hob — old spotlights removed!)
  //    + Service Yard Light + Switch-Controlled Oscillating Corner Ceiling Fan!
  {
    const trackZ = 7.82; // Centered cleanly along Kitchen work aisle, parallel to Sink (X=5.90..6.66) & Induction Hob (X=7.27..7.87)!
    const trackX0 = 5.90, trackX1 = 8.15;
    // Sleek matte-black aluminium ceiling track rail + power feed end-cap
    ceilingGroup.add(makeBox(trackX0, H - 0.026, trackZ - 0.018, trackX1, H, trackZ + 0.018, mats.matteBlack, false, true));
    ceilingGroup.add(makeBox(trackX0 + 0.01, H - 0.028, trackZ - 0.008, trackX1 - 0.01, H - 0.022, trackZ + 0.008, mats.carpentryCharcoal, false, false));

    // 4 Adjustable Matte-Black Cylindrical LED Track Spotlights aimed gently downward toward Sink, Prep Counter & Induction Hob!
    const trackHeads = [
      { x: 6.18, tiltX: -0.30, tiltZ:  0.04 }, // Aimed at Undermount Sink
      { x: 6.78, tiltX: -0.26, tiltZ:  0.00 }, // Aimed at Prep Countertop
      { x: 7.45, tiltX: -0.32, tiltZ:  0.00 }, // Aimed at Induction Hob
      { x: 7.98, tiltX: -0.28, tiltZ: -0.06 }, // Aimed at Right Counter & Oven Tower
    ];
    for (const hd of trackHeads) {
      const hGrp = new THREE.Group();
      hGrp.position.set(hd.x, H - 0.026, trackZ);
      // Track adapter block + short vertical stem
      hGrp.add(makeBox(-0.018, -0.016, -0.016, 0.018, 0.002, 0.016, mats.matteBlack, false, false));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.036, 10), mats.matteBlack);
      stem.position.y = -0.032;
      hGrp.add(stem);
      // Tilted cylindrical LED spotlight head
      const canWrap = new THREE.Group();
      canWrap.position.y = -0.056;
      canWrap.rotation.x = hd.tiltX; // Negative X rotation tilts bottom face toward +Z (Kitchen Sink & Hob!)
      canWrap.rotation.z = hd.tiltZ;
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.105, 20), mats.matteBlack);
      can.position.y = -0.022;
      canWrap.add(can);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18), mats.warmLed);
      lens.position.y = -0.075;
      canWrap.add(lens);
      regEmissive('kitchen_track', lens);
      hGrp.add(canWrap);
      ceilingGroup.add(hGrp);
      addLightHalo(hd.x, H - 0.145, trackZ + 0.035, 0.24, 'kitchen_track');
      regAnchor('kitchen_track', [hd.x, H - 0.10, trackZ], 0.16);
    }
  }
  // 4B) Service Yard Ceiling-Mounted Interactive Automated Laundry Rack (Steigen/GoodWife Style!)
  //     - Mounted flush to the 2,600 mm Service Yard ceiling (X = 4.94, Z = 6.82..8.06 — clears North wall, Tall Cabinet & Bifold Door!)
  //     - Houses the integrated wide frosted Service Yard LED Light Panel (still controlled by the wall switch 'yard_light'!)
  //     - Click ANYWHERE on the rack to smoothly lower it 920 mm down to ergonomic loading height (Y = 1.49 m) and click again to raise!
  //     - Mechanically accurate dual 2-stage X-scissor pantograph lift arms + 4 stainless hoisting cables + 4 anodized drying poles!
  {
    const rackRoot = new THREE.Group();
    const rackX = 4.94;
    const rackZ = 7.44; // Centered cleanly between North wall (6.661) & South cabinetry (8.215)!
    const yHostBot = H - 0.082; // 2.518 m ceiling host underside
    const hStowed = 0.108;      // Carriage at Y = 2.410 m when stowed flush near ceiling
    const hLowered = 1.028;     // Carriage at Y = 1.490 m when lowered (920 mm travel -> ergonomic chest height!)
    const armLen = 0.56;        // Exact length of each X-scissor link bar
    rackRoot.position.set(rackX, yHostBot, rackZ);

    const hostMat = mats.carpentryWhite;
    const trimMat = mats.matteBlack;
    const poleMat = mats.brushedSteel;
    const accentMat = mats.carpentryCharcoal;

    // A) Sleek Ceiling-Mounted Motorized Host Body (320 mm W x 1,240 mm L x 82 mm H, flush at Y = 2.518..2.600 m!)
    rackRoot.add(makeBox(-0.160, 0.000, -0.620, 0.160, 0.082, 0.620, hostMat, true, true));
    // Recessed dark-graphite bevel trim ring around bottom edge of host
    rackRoot.add(makeBox(-0.164, 0.000, -0.624, 0.164, 0.014, 0.624, trimMat, false, true));
    // Dual Solar-Heat / Warm-Air Drying Blower Louver Grilles at North & South ends of host
    for (const endSign of [-1, 1]) {
      const gz = endSign * 0.44;
      rackRoot.add(makeBox(-0.110, -0.003, gz - 0.110, 0.110, 0.002, gz + 0.110, accentMat, false, false));
      for (let s = -0.085; s <= 0.086; s += 0.034) {
        rackRoot.add(makeBox(-0.095, -0.005, gz + s - 0.006, 0.095, -0.001, gz + s + 0.006, trimMat, false, false));
      }
    }
    // Integrated Wide Frosted LED Ceiling Light Panel in center of host (wired directly to 'yard_light' switch!)
    const rackLedPanel = makeBox(-0.105, -0.005, -0.275, 0.105, 0.002, 0.275, mats.warmLed, false, false);
    rackRoot.add(rackLedPanel);
    regEmissive('yard_light', rackLedPanel);
    addLightHalo(rackX, yHostBot - 0.03, rackZ, 0.48, 'yard_light');
    regAnchor('yard_light', [rackX, yHostBot - 0.02, rackZ], 0.34);

    // Subtle status indicator LED dot on front face of host
    rackRoot.add(makeBox(-0.030, 0.022, -0.626, 0.030, 0.032, -0.620, mats.warmLed, false, false));

    // B) Mechanically Linked Dual 2-Stage X-Scissor Pantograph Lift Arms (West & East sides, X = ±0.145 m)
    const scissorSets = [];
    for (const side of [-1, 1]) {
      const sx = side * 0.145;
      const makeArm = (xOff) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.018, armLen), poleMat);
        bar.position.x = sx + xOff;
        bar.castShadow = true;
        rackRoot.add(bar);
        return bar;
      };
      const upA = makeArm(-0.006);
      const upB = makeArm(0.006);
      const loC = makeArm(-0.006);
      const loD = makeArm(0.006);
      // Pivot joint pins
      const makePin = () => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.026, 10), trimMat);
        p.rotation.z = Math.PI / 2;
        p.position.x = sx;
        rackRoot.add(p);
        return p;
      };
      scissorSets.push({
        upA, upB, loC, loD,
        pinUp: makePin(),
        pinLo: makePin(),
        pinMidN: makePin(),
        pinMidS: makePin(),
      });
    }

    // C) 4 Stainless Steel Hoisting Cables connecting motorized host drums straight down to drying carriage
    const hoistCables = [];
    const cableGeo = new THREE.CylinderGeometry(0.0022, 0.0022, 1.0, 8);
    for (const cx of [-0.155, 0.155]) {
      for (const cz of [-0.47, 0.47]) {
        const cable = new THREE.Mesh(cableGeo, poleMat);
        cable.position.set(cx, -hStowed / 2, cz);
        cable.scale.y = hStowed;
        rackRoot.add(cable);
        hoistCables.push(cable);
      }
    }

    // D) Lowerable 4-Pole Anodized Drying Carriage (Width 540 mm across X: ±0.27 m; Length 1,360 mm along Z: ±0.68 m)
    //    Clears West window wall (375 mm), East wall (425 mm), & folded Bifold Door (48 mm clear even when fully lowered!)
    const carriage = new THREE.Group();
    carriage.position.y = -hStowed;
    rackRoot.add(carriage);

    // 2 Sleek Anodized Transverse Crossbars + Matte-Black End Caps (at Z = ±0.47 m)
    for (const cz of [-0.47, 0.47]) {
      carriage.add(makeBox(-0.275, -0.014, cz - 0.016, 0.275, 0.014, cz + 0.016, trimMat, true, true));
      // Longitudinal scissor slider channel rail under each side
      carriage.add(makeBox(-0.155, 0.006, -0.34, -0.135, 0.022, 0.34, accentMat, false, false));
      carriage.add(makeBox(0.135, 0.006, -0.34, 0.155, 0.022, 0.34, accentMat, false, false));
    }
    // 4 Parallel Brushed-Silver Drying Poles (Outer 2 clothes hanger poles w/ windproof notch rings + Inner 2 quilt/towel poles!)
    const poleXs = [-0.265, -0.092, 0.092, 0.265];
    for (const px of poleXs) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.36, 16), poleMat);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(px, -0.012, 0);
      pole.castShadow = true;
      carriage.add(pole);
      // Matte-black rounded end caps on North & South tips of each pole
      for (const endZ of [-0.685, 0.685]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 12), trimMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(px, -0.012, endZ);
        carriage.add(cap);
      }
    }
    // Subtle Horizontal Clip-Bar Rails between inner poles for socks / small delicates
    for (const cz of [-0.24, 0.0, 0.24]) {
      carriage.add(makeBox(-0.092, -0.015, cz - 0.004, 0.092, -0.009, cz + 0.004, trimMat, false, false));
    }

    // Tasteful Modern-Luxury Laundry Props (2 Draped Neutral Spa Towels + 3 Slim Matte-Black Clothes Hangers)
    // Compact drop (~340 mm below poles -> clears head height at Y=2.07 m when stowed & clears 0.98 m coffee bar when lowered!)
    const addDrapedTowel = (px, pz, lenZ, dropH, mat) => {
      carriage.add(makeBox(px - 0.019, -0.022, pz - lenZ / 2, px + 0.019, 0.004, pz + lenZ / 2, mat, true, true)); // Fold over pole
      carriage.add(makeBox(px - 0.021, -dropH, pz - lenZ / 2, px - 0.011, -0.012, pz + lenZ / 2, mat, true, true));
      carriage.add(makeBox(px + 0.011, -dropH + 0.018, pz - lenZ / 2, px + 0.021, -0.012, pz + lenZ / 2, mat, true, true));
    };
    addDrapedTowel(-0.265, -0.24, 0.34, 0.32, mats.bedLinenWhite);  // Crisp ivory spa towel on outer West pole
    addDrapedTowel(-0.265,  0.18, 0.30, 0.29, mats.carpentryTaupe); // Warm taupe hand towel on outer West pole

    // 3 Slim Matte-Black Hangers along inner East pole (X = +0.092 -> world X=5.032, stays 100% clear of open Bifold Door!)
    for (const [hz, hasShirt] of [[-0.36, true], [-0.12, false], [0.08, false]]) {
      const hGrp = new THREE.Group();
      hGrp.position.set(0.092, -0.012, hz);
      // Hook neck + angled shoulders + bottom trouser bar (hanging across X so shirts face North/South cleanly!)
      hGrp.add(makeBox(-0.004, -0.065, -0.004, 0.004, 0.008, 0.004, trimMat, false, false));
      const sL = makeBox(-0.095, -0.005, -0.004, 0.095, 0.005, 0.004, trimMat, false, false);
      sL.position.set(-0.082, -0.088, 0); sL.rotation.z = 0.28; hGrp.add(sL);
      const sR = makeBox(-0.095, -0.005, -0.004, 0.095, 0.005, 0.004, trimMat, false, false);
      sR.position.set(0.082, -0.088, 0); sR.rotation.z = -0.28; hGrp.add(sR);
      hGrp.add(makeBox(-0.172, -0.118, -0.004, 0.172, -0.110, 0.004, trimMat, false, false));
      if (hasShirt) {
        // Neat tailored warm-sage cotton tee hanging cleanly on hanger (compact 330 mm height)
        hGrp.add(makeBox(-0.145, -0.355, -0.018, 0.145, -0.092, 0.018, mats.carpentrySage, true, true));
        hGrp.add(makeBox(-0.195, -0.195, -0.016, -0.135, -0.102, 0.016, mats.carpentrySage, true, true));
        hGrp.add(makeBox(0.135, -0.195, -0.016, 0.195, -0.102, 0.016, mats.carpentrySage, true, true));
      }
      carriage.add(hGrp);
    }

    // Update exact scissor pantograph kinematics & cable lengths for any progress p in [0, 1]
    const applyRackProgress = (p) => {
      const h = THREE.MathUtils.lerp(hStowed, hLowered, p);
      const hStage = h / 2;
      const sinT = THREE.MathUtils.clamp(hStage / armLen, 0.02, 0.995);
      const theta = Math.asin(sinT);
      const wZ = Math.sqrt(Math.max(0.0001, armLen * armLen - hStage * hStage));

      carriage.position.y = -h;
      for (const c of hoistCables) {
        c.position.y = -h / 2;
        c.scale.y = h;
      }
      for (const s of scissorSets) {
        s.upA.position.y = -hStage * 0.5;
        s.upA.rotation.x = theta;
        s.upB.position.y = -hStage * 0.5;
        s.upB.rotation.x = -theta;

        s.loC.position.y = -hStage * 1.5;
        s.loC.rotation.x = theta;
        s.loD.position.y = -hStage * 1.5;
        s.loD.rotation.x = -theta;

        s.pinUp.position.set(s.pinUp.position.x, -hStage * 0.5, 0);
        s.pinLo.position.set(s.pinLo.position.x, -hStage * 1.5, 0);
        s.pinMidN.position.set(s.pinMidN.position.x, -hStage, -wZ * 0.5);
        s.pinMidS.position.set(s.pinMidS.position.x, -hStage, wZ * 0.5);
      }
    };
    applyRackProgress(0);

    // Tag entire rack (host, scissor arms, poles, towels) so clicking ANY part smoothly raises/lowers it!
    rackRoot.traverse((ch) => { if (ch.isMesh) ch.userData.doorId = 'yard_auto_laundry_rack'; });
    ceilingGroup.add(rackRoot);

    doors.push({
      id: 'yard_auto_laundry_rack',
      name: 'Automated Ceiling Laundry Rack',
      room: 'Service Yard',
      type: 'expandable_table', // Smooth 0..1 eased motion in app.js animation loop!
      isOpen: false,
      progress: 0,
      get hint() {
        return this.isOpen
          ? 'Click to RAISE Automated Laundry Rack back to ceiling'
          : 'Click to LOWER Automated Laundry Rack (drops 920 mm to loading height)';
      },
      toggle() { this.isOpen = !this.isOpen; },
      applyProgress: applyRackProgress,
    });
  }

  // Interactive 16" Matte-Black & Walnut 3-Blade Oscillating Corner Ceiling Fan (exact match to user's attached photo!)
  // Mounted at X = 5.96, Z = 6.96 (just above the Kitchen-to-Service-Yard fixed glass panel Z=6.66..7.26!)
  // Oscillates smoothly +/-55° sweeping BOTH the Dining Area (NE) and Kitchen (SE) when air-con is off! Click to toggle ON/OFF!
  {
    const fanRoot = new THREE.Group();
    fanRoot.position.set(5.96, H, 6.96);

    // Matte-black circular ceiling mount canopy (Ø116mm x 52mm)
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.052, 24), mats.matteBlack);
    canopy.position.y = -0.026;
    fanRoot.add(canopy);

    // Oscillating swivel head assembly (rotates smoothly around Y axis from base heading East +X = PI/2!)
    const swivelHead = new THREE.Group();
    swivelHead.position.y = -0.052;
    swivelHead.rotation.y = Math.PI / 2; // Local +Z faces East (+X) out from fixed window panel!
    fanRoot.add(swivelHead);

    // Matte-black cylindrical oscillation motor neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.132, 20), mats.matteBlack);
    neck.position.y = -0.066;
    swivelHead.add(neck);

    // Curved matte-black U-yoke bracket supporting the tilted motor pod (matches photo's side curved arm!)
    const yokeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.125, 0),
      new THREE.Vector3(0.068, -0.155, 0),
      new THREE.Vector3(0.072, -0.235, 0),
      new THREE.Vector3(0.020, -0.265, 0),
    ]);
    swivelHead.add(new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 18, 0.009, 10, false), mats.matteBlack));

    // Tilted Motor Pod + Spinning 3-Blade Walnut Propeller (tilted 36° downward toward Dining & Kitchen!)
    const tiltPod = new THREE.Group();
    tiltPod.position.set(0, -0.245, 0);
    tiltPod.rotation.x = THREE.MathUtils.degToRad(36); // Aims forward (+Z) & downward 36°!
    swivelHead.add(tiltPod);

    // Matte-black bullet-back fan motor housing
    const motorCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.095, 22), mats.matteBlack);
    motorCyl.rotation.x = Math.PI / 2;
    motorCyl.position.z = -0.015;
    tiltPod.add(motorCyl);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.052, 20), mats.matteBlack);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.z = -0.086;
    tiltPod.add(tailCone);

    // Spinning Blade Rotor Hub + 3 Sculpted Wide-Paddle Dark Walnut Wooden Blades (exact silhouette from photo!)
    const rotor = new THREE.Group();
    rotor.position.z = 0.046;
    tiltPod.add(rotor);

    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.024, 18), mats.matteBlack);
    hubCap.rotation.x = Math.PI / 2;
    rotor.add(hubCap);

    // Wide rounded paddle blade geometry (narrow bolted root -> broad rounded walnut tip!)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.018, 0.028);
    bladeShape.quadraticCurveTo(-0.058, 0.105, -0.052, 0.175);
    bladeShape.quadraticCurveTo(-0.042, 0.205, 0.0, 0.210);
    bladeShape.quadraticCurveTo(0.042, 0.205, 0.052, 0.175);
    bladeShape.quadraticCurveTo(0.058, 0.105, 0.018, 0.028);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 14,
    });
    const walnutBladeMat = new THREE.MeshPhysicalMaterial({
      color: 0x5c3c28, roughness: 0.42, metalness: 0.04, clearcoat: 0.22,
      clippingPlanes: mats.carpentryWhite.clippingPlanes, clipShadows: true,
    });

    for (let i = 0; i < 3; i++) {
      const armWrap = new THREE.Group();
      armWrap.rotation.z = (i * Math.PI * 2) / 3 + 0.35;
      // Matte-black bolted root bracket plate
      const bracket = makeBox(-0.016, 0.015, -0.002, 0.016, 0.068, 0.010, mats.matteBlack, false, false);
      armWrap.add(bracket);
      // Pitched walnut wooden paddle blade
      const bMesh = new THREE.Mesh(bladeGeo, walnutBladeMat);
      bMesh.rotation.y = 0.28; // Aerodynamic airflow pitch!
      bMesh.castShadow = true;
      armWrap.add(bMesh);
      rotor.add(armWrap);
    }

    // Controlled strictly via Dining/Kitchen Legrand Wall Switch (Gang 4) — NOT by clicking the fan directly!
    ceilingGroup.add(fanRoot);
    if (circuits) {
      circuits.registerFan('kitchen_fan', {
        rotor,
        swivelHead,
        axis: 'z',
        speed: -11.5,
        oscAmp: THREE.MathUtils.degToRad(52),
        oscFreq: 0.55,
        baseYaw: Math.PI / 2,
      });
      circuits.registerAnchor('kitchen_fan', [5.96, H - 0.28, 6.96], 0.30);
    }
  }

  // 5) ALL 3 BEDROOMS: Modern Matte-White Hugger DC Ceiling Fans with Warm Integrated LED + Downlights!
  addModernCeilingFan(1.68, 1.48, 0.56, mats.carpentryWhite, mats.carpentryWhite, 'mbr_fan', 'mbr_fan_light'); // Main Bedroom 46" DC Fan
  addLightHalo(1.68, H - 0.255, 1.48, 0.45, 'mbr_fan_light');
  addDownlight(2.55, 3.65, 0.048, mats.carpentryWhite, H, 'mbr_aisle_lights'); // Master wardrobe aisle light
  addDownlight(3.55, 4.15, 0.046, mats.carpentryWhite, 2.220, 'mbr_aisle_lights'); // Flush recessed downlight integrated smoothly into Master Foyer soffit!
  addModernCeilingFan(4.75, 1.85, 0.53, mats.carpentryWhite, mats.carpentryWhite, 'bed2_fan', 'bed2_fan_light'); // Bedroom 2 44" DC Fan
  addLightHalo(4.75, H - 0.255, 1.85, 0.42, 'bed2_fan_light');
  addModernCeilingFan(7.55, 1.88, 0.50, mats.carpentryWhite, mats.carpentryWhite, 'bed3_fan', 'bed3_fan_light'); // Bedroom 3 42" DC Fan
  addLightHalo(7.55, H - 0.255, 1.88, 0.42, 'bed3_fan_light');
  addDownlight(7.15, 0.92, 0.044, mats.carpentryWhite, H, 'bed3_desk_lights'); // Bedroom 3 PC desk spotlight
  addDownlight(8.30, 0.92, 0.044, mats.carpentryWhite, H, 'bed3_desk_lights'); // Bedroom 3 Laptop desk spotlight

  // 6) Bath / WC 1 & Bath / WC 2 — Authentic 4-Room HDB HDB BTO PBU L-Shaped Partial Ceiling Box-Ups
  //    Upgraded with Smooth Backlit Frosted Acrylic Diffuser Panels + Warm Concealed LED Lighting!
  {
    const yBoxBot = 2.300;
    const acrylicH = 0.016;
    const addAcrylicBoxArm = (x0, z0, x1, z1, wallWashSide, circuitId) => {
      // Moisture-resistant calcium-silicate upper side bulkhead matching warm cashmere-taupe ceiling tone
      ceilingGroup.add(makeBox(x0, yBoxBot + acrylicH, z0, x1, H, z1, mats.carpentryTaupe, false, true));
      // Smooth seamless backlit frosted-white acrylic soffit panel replacing industrial PBU nesting panels!
      const panel = makeBox(x0 + 0.004, yBoxBot, z0 + 0.004, x1 - 0.004, yBoxBot + acrylicH, z1 - 0.004, mats.acrylicLightPanel, false, false);
      ceilingGroup.add(panel);
      regEmissive(circuitId, panel, mats.acrylicOff);
      // Sleek concealed warm LED wall-grazing light strip tucked cleanly along the tiled wall edge!
      let strip = null;
      if (wallWashSide === 'east') {
        strip = makeBox(x1 - 0.022, yBoxBot - 0.005, z0 + 0.01, x1 - 0.004, yBoxBot + 0.004, z1 - 0.01, mats.warmLed, false, false);
      } else if (wallWashSide === 'west') {
        strip = makeBox(x0 + 0.004, yBoxBot - 0.005, z0 + 0.01, x0 + 0.022, yBoxBot + 0.004, z1 - 0.01, mats.warmLed, false, false);
      } else if (wallWashSide === 'south') {
        strip = makeBox(x0 + 0.01, yBoxBot - 0.005, z1 - 0.022, x1 - 0.01, yBoxBot + 0.004, z1 - 0.004, mats.warmLed, false, false);
      }
      if (strip) {
        ceilingGroup.add(strip);
        regEmissive(circuitId, strip);
      }
    };

    // --- BATH / WC 1 L-Shaped Backlit Acrylic Box-Up (East Vanity/WC Wall + South Window/Shower Wall) ---
    addAcrylicBoxArm(3.080, 4.815, 3.408, 6.235, 'east', 'bath1_lights');
    addAcrylicBoxArm(1.174, 6.235, 3.408, 6.552, 'south', 'bath1_lights');
    addFlushCeilingLight(2.26, 5.48, 0.12, 0.028, mats.carpentryWhite, 'bath1_lights');

    // --- BATH / WC 2 L-Shaped Backlit Acrylic Box-Up (West Shared WC/Shower Wall + South Vanity/Window Wall) ---
    addAcrylicBoxArm(3.526, 4.815, 3.854, 6.235, 'west', 'bath2_lights');
    addAcrylicBoxArm(3.526, 6.235, 5.362, 6.552, 'south', 'bath2_lights');
    addFlushCeilingLight(4.56, 5.48, 0.12, 0.028, mats.carpentryWhite, 'bath2_lights');
  }

  // 7) Household Shelter (Bomb Shelter): Standard HDB Surface-Mounted Round Bulkhead LED on bare RC slab
  addFlushCeilingLight(11.78, 6.42, 0.13, 0.052, mats.carpentryWhite, 'shelter_light');

  // 8) SMOOTH SEAMLESS ARCHITECTURAL CEILING SOFFIT & TRUNKING BULKHEADS (ZERO awkward gaps or holes!)
  //    (Placed in ceilingGroup so pressing 'O' removes them with the ceiling, while pressing 'L' X-rays right through them!)
  //    - Master Foyer Full Wall-to-Wall Smooth Entry Soffit (X=3.109..4.006, Z=3.595..4.701, Y=2.220..2.600):
  //      Spans completely flush from the Main Bedroom aisle all the way to the Main Bedroom door wall (X=4.006) —
  //      eliminating the ugly gap/hole while seamlessly hiding ALL air-con trunking & condensate drains!
  ceilingGroup.add(makeBox(3.109, 2.220, 3.595, 4.006, H, 4.701, mats.ceilingPlaster, false, true));
  //    - Main Bedroom East Wall Slim Trunking Box-Up: flush with Master Foyer soffit (Y=2.220..2.600), runs cleanly into Main Bed FCU at Z=3.08!
  ceilingGroup.add(makeBox(2.980, 2.220, 3.075, 3.109, H, 3.595, mats.wallInterior, false, true));
  //    - Corridor North Wall Continuous Perimeter Box-Up Bulkhead (X=4.006..7.685, Z=3.595..3.725, Y=2.220..2.600):
  //      Flows smoothly from the Master Foyer door wall straight into the West side of the Dining/Living FCU at X=7.685!
  ceilingGroup.add(makeBox(4.006, 2.220, 3.595, 7.685, H, 3.725, mats.wallInterior, false, true));
  //    - Bath 2 Warm Creamy Terrazzo Corner Drain Chase: conceals the vertical Ø22mm condensate drop in Bath 2 wet shower corner!
  ceilingGroup.add(makeBox(3.526, 0.000, 6.435, 3.645, 2.300, 6.552, mats.bath2TerrazzoWall, false, true));

  register('HDB Ceiling, L-Box & Lighting', 'Architecture', 'Whole Unit', ceilingGroup, true);

  // --------------------------------------------------------------------------
  // 9. SYSTEM 4 INVERTER AIR-CON UNITS + EFFICIENT HDB BTO TRUNKING & DRAINAGE
  //    (Highlightable & Focusable with 'L' key — replaces Laser 'L'!)
  //    - 4 Sleek Modern Wall-Mounted Fan Coil Units (FCUs):
  //      1. Main Bedroom (9k BTU): East wall X=3.109, Z=1.05..1.85, Y=2.22..2.505 (blows West across bed)
  //      2. Bedroom 2 (9k BTU):    South wall Z=3.487, X=3.85..4.65, Y=2.22..2.505 (blows North, back-to-back tap!)
  //      3. Bedroom 3 (9k BTU):    South wall Z=3.487, X=7.62..8.42, Y=2.22..2.505 (above L-glass, back-to-back tap!)
  //      4. Living / Dining (18k BTU): West wall X=9.246, Z=2.42..3.46, Y=2.19..2.485 (blows East across Living & Dining!)
  //    - Efficient Zero-Beam-Hacking Trunking Spine:
  //      Condenser (Air-Con Ledge X=1.62, Z=7.12) -> South exterior riser -> concealed inside Bath 1 South & East
  //      ceiling box-up -> splits North to Main Bed FCU & East along Corridor North wall (Z=3.63, Y=2.44)
  //      feeding Bed 2 & Bed 3 back-to-back and turning cleanly into Living Room FCU!
  //    - Dedicated Gravity-Sloped Condensate Drain Pipes (-> Bath 1 & Bath 2 floor traps!)
  // --------------------------------------------------------------------------
  const airconGroup = new THREE.Group();
  const clipPlanes = mats.carpentryWhite.clippingPlanes;

  // Normal architectural materials vs. Vibrant X-Ray Highlight materials when 'L' Air-Con Focus is ON!
  const acMatNormalBody = new THREE.MeshPhysicalMaterial({
    color: 0xf7f5f0, roughness: 0.24, metalness: 0.04, clearcoat: 0.55, clearcoatRoughness: 0.16,
    clippingPlanes: clipPlanes, clipShadows: true,
  });
  const acMatNormalTrunk = new THREE.MeshStandardMaterial({
    color: 0xf2eee7, roughness: 0.42, metalness: 0.02,
    clippingPlanes: clipPlanes, clipShadows: true,
  });
  const acMatNormalDrain = new THREE.MeshStandardMaterial({
    color: 0xe6e3dc, roughness: 0.48, metalness: 0.02,
    clippingPlanes: clipPlanes, clipShadows: true,
  });

  const acMatHighlightBody = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.95, roughness: 0.22, metalness: 0.15,
    depthTest: false, transparent: true, opacity: 0.95, clippingPlanes: clipPlanes,
  });
  const acMatHighlightTrunk = new THREE.MeshStandardMaterial({
    color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 1.05, roughness: 0.25, metalness: 0.1,
    depthTest: false, transparent: true, opacity: 0.92, clippingPlanes: clipPlanes,
  });
  const acMatHighlightDrain = new THREE.MeshStandardMaterial({
    color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.0, roughness: 0.28, metalness: 0.1,
    depthTest: false, transparent: true, opacity: 0.90, clippingPlanes: clipPlanes,
  });

  const acBodyMeshes = [];
  const acTrunkMeshes = [];
  const acDrainMeshes = [];

  const registerAcMesh = (mesh, bucket, renderOrder) => {
    mesh.userData.acRenderOrder = renderOrder;
    bucket.push(mesh);
    return mesh;
  };

  // Helper: Build a sleek modern curved-front Wall-Mounted Inverter Air-Con FCU
  // facing: 'west' (-X), 'east' (+X), 'north' (-Z), 'south' (+Z)
  const addWallFcu = ({ cx, cz, yBot, width, height, depth, facing }) => {
    const fcu = new THREE.Group();
    fcu.position.set(cx, yBot, cz);
    // Local space: back flush at local z = 0, protrudes toward local +Z (front face at +depth), width along local X!
    if (facing === 'north') fcu.rotation.y = Math.PI;
    else if (facing === 'east') fcu.rotation.y = Math.PI / 2;
    else if (facing === 'west') fcu.rotation.y = -Math.PI / 2;

    // Main curved-profile matte-white casing (upper body + slightly angled sleek front fascia)
    const body = registerAcMesh(makeBox(-width / 2, 0.025, 0, width / 2, height, depth - 0.015, acMatNormalBody), acBodyMeshes, 902);
    fcu.add(body);
    const fascia = registerAcMesh(makeBox(-width / 2 + 0.008, 0.055, depth - 0.018, width / 2 - 0.008, height - 0.012, depth, acMatNormalBody), acBodyMeshes, 902);
    fcu.add(fascia);
    // Subtle dark horizontal intake slot on top & bottom discharge mouth
    fcu.add(makeBox(-width / 2 + 0.05, height - 0.006, 0.04, width / 2 - 0.05, height + 0.004, depth - 0.05, mats.carpentryCharcoal, false, false));
    fcu.add(makeBox(-width / 2 + 0.04, 0.012, depth - 0.065, width / 2 - 0.04, 0.052, depth - 0.012, mats.carpentryCharcoal, false, false));
    // Motorized air-deflector louver blade slightly open for realism!
    const louver = registerAcMesh(makeBox(-width / 2 + 0.045, 0.016, depth - 0.032, width / 2 - 0.045, 0.034, depth + 0.006, acMatNormalBody, false, false), acBodyMeshes, 903);
    louver.rotation.x = 0.28;
    fcu.add(louver);
    // Tiny minimalist status indicator LED on right lower fascia
    fcu.add(makeBox(width / 2 - 0.085, 0.072, depth - 0.002, width / 2 - 0.065, 0.082, depth + 0.003, mats.warmLed, false, false));

    airconGroup.add(fcu);
  };

  // Helper: Neat rectangular uPVC Air-Con Refrigerant Trunking segment connecting two 3D points (75 x 60 mm standard HDB casing!)
  const addTrunkRun = (p1, p2, w = 0.075, h = 0.060) => {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.004) return;
    const isVert = Math.abs(dir.y) > Math.max(Math.abs(dir.x), Math.abs(dir.z));
    const geo = isVert
      ? new THREE.BoxGeometry(w, len + 0.03, h)
      : Math.abs(dir.x) >= Math.abs(dir.z)
        ? new THREE.BoxGeometry(len + 0.04, h, w)
        : new THREE.BoxGeometry(w, h, len + 0.04);
    const m = registerAcMesh(new THREE.Mesh(geo, acMatNormalTrunk), acTrunkMeshes, 900);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.castShadow = false;
    m.receiveShadow = true;
    airconGroup.add(m);
  };

  // Helper: Dedicated Gravity-Sloped Ø22 mm PVC Condensate Drain Pipe
  const addDrainRun = (p1, p2, r = 0.013) => {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.004) return;
    const m = registerAcMesh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len + 0.012, 10), acMatNormalDrain), acDrainMeshes, 901);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    airconGroup.add(m);
  };

  // --- A) 4 WALL-MOUNTED INVERTER AIR-CON UNITS (FCUs — System 4 Multi-Split) ---
  // 1. Main Bedroom (12k BTU) — East wall X=3.109 shifted South to Z=2.28..3.08 (cools BOTH King Bed AND Vanity/Wardrobe!)
  addWallFcu({ cx: 3.109, cz: 2.68, yBot: 2.22, width: 0.80, height: 0.285, depth: 0.215, facing: 'west' });
  // 2. Bedroom 2 (9k BTU) — South corridor wall Z=3.487, blowing North (back-to-back tap from boxed corridor spine!)
  addWallFcu({ cx: 4.25, cz: 3.487, yBot: 2.22, width: 0.80, height: 0.285, depth: 0.215, facing: 'north' });
  // 3. Bedroom 3 (9k BTU) — South wall above L-glass header Z=3.487, blowing North over desks & guest bed!
  addWallFcu({ cx: 8.02, cz: 3.487, yBot: 2.22, width: 0.80, height: 0.285, depth: 0.215, facing: 'north' });
  // 4. Living / Dining (18k BTU High-Capacity) — Dining-facing South corridor wall Z=3.595, X=7.68..8.72, Y=2.24..2.535
  //    Blows SOUTH (+Z) directly over the Dining Table (X=7.90, Z=5.30) & circulates cleanly into Living Room!
  addWallFcu({ cx: 8.20, cz: 3.595, yBot: 2.24, width: 1.04, height: 0.295, depth: 0.230, facing: 'south' });

  // Highlightable sleeve around existing Outdoor Condenser Unit on Air-Con Ledge (X=1.04..1.94, Z=7.12..7.46)
  const cuShell = registerAcMesh(makeBox(1.032, 0.015, 7.112, 1.948, 0.768, 7.468, acMatNormalBody, false, false), acBodyMeshes, 902);
  cuShell.visible = false; // Only shows as glowing highlight when 'L' Air-Con Focus is active!
  airconGroup.add(cuShell);

  // --- B) CONCEALED / BOXED-UP REFRIGERANT TRUNKING ROUTING (Zero Beam Hacking, 100% Boxed Up Indoors!) ---
  // 1. Air-Con Ledge Condenser -> Exterior South Riser -> Penetrate into Bath 1 South Ceiling Box-Up
  addTrunkRun([1.62, 0.56, 7.12], [1.62, 0.56, 6.70], 0.085, 0.065);
  addTrunkRun([1.62, 0.56, 6.70], [1.62, 2.45, 6.70], 0.085, 0.070);
  addTrunkRun([1.62, 2.45, 6.70], [1.62, 2.45, 6.39], 0.085, 0.065);
  // 2. Concealed Main Bundle inside Bath 1 South + East Ceiling Box-Up
  addTrunkRun([1.62, 2.45, 6.39], [3.26, 2.45, 6.39], 0.085, 0.065);
  addTrunkRun([3.26, 2.45, 6.39], [3.26, 2.45, 4.66], 0.085, 0.065);
  // 3. Branch 1 -> Relocated Main Bedroom FCU (boxed inside Master Foyer cross-beam & short East wall box-up to Z=3.08!)
  addTrunkRun([3.26, 2.45, 4.66], [3.05, 2.45, 4.66], 0.060, 0.055);
  addTrunkRun([3.05, 2.45, 4.66], [3.05, 2.45, 3.06], 0.060, 0.055);
  // 4. Main Corridor Trunking Spine (boxed inside Corridor North Wall Bulkhead Z=3.595..3.725, ending flush into Dining FCU at X=7.68!)
  addTrunkRun([3.26, 2.45, 4.66], [3.26, 2.45, 3.65], 0.075, 0.060);
  addTrunkRun([3.26, 2.45, 3.65], [7.69, 2.45, 3.65], 0.075, 0.060);
  // 5. Short Back-to-Back Taps into Bedroom 2 FCU, Bedroom 3 FCU & Dining/Living FCU (ZERO exposed corridor runs!)
  addTrunkRun([4.62, 2.43, 3.65], [4.62, 2.43, 3.47], 0.055, 0.050); // Tap -> Bed 2 FCU
  addTrunkRun([7.65, 2.43, 3.65], [7.65, 2.43, 3.47], 0.055, 0.050); // Tap -> Bed 3 FCU

  // --- C) DEDICATED GRAVITY-SLOPED CONDENSATE WATER DRAIN PIPES (100% Concealed inside Box-Ups -> Bath 1 & Bath 2!) ---
  // Drain 1: Main Bedroom FCU (Z=3.08) -> slopes cleanly South inside East box-up & Bath 1 box-up -> Bath 1 drain!
  addDrainRun([3.04, 2.26, 3.06], [3.04, 2.24, 4.74]);
  addDrainRun([3.04, 2.24, 4.74], [3.34, 2.23, 4.86]);
  addDrainRun([3.34, 2.23, 4.86], [3.34, 2.20, 6.46]);
  addDrainRun([3.34, 2.20, 6.46], [3.34, 0.04, 6.46]);
  // Drain 2: Dining/Living FCU (X=7.68) + Bed 3 FCU + Bed 2 FCU -> slopes West inside Corridor bulkhead -> Bath 2 corner chase!
  addDrainRun([7.68, 2.27, 3.66], [3.62, 2.23, 3.66]);
  addDrainRun([7.65, 2.27, 3.47], [7.65, 2.27, 3.66]); // Bed 3 drain tie-in
  addDrainRun([4.62, 2.25, 3.47], [4.62, 2.24, 3.66]); // Bed 2 drain tie-in
  addDrainRun([3.62, 2.23, 3.66], [3.62, 2.21, 4.86]);
  addDrainRun([3.62, 2.21, 4.86], [3.59, 2.18, 6.49]);
  addDrainRun([3.59, 2.18, 6.49], [3.59, 0.04, 6.49]);

  const airconCtrl = {
    group: airconGroup,
    labelsSpec: [
      { pos: [1.49, 0.96, 7.28], text: '1× System 4 Compressor', sub: 'Air-Con Ledge (3.0 m²)', kind: 'unit' },
      { pos: [2.95, 2.38, 2.68], text: 'Main Bed FCU · 12k BTU', sub: 'Cools Bed + Vanity/Wardrobe', kind: 'unit' },
      { pos: [4.25, 2.38, 3.30], text: 'Bed 2 FCU · 9k BTU', sub: 'Back-to-Back Tap', kind: 'unit' },
      { pos: [8.02, 2.38, 3.30], text: 'Bed 3 FCU · 9k BTU', sub: 'Back-to-Back Tap', kind: 'unit' },
      { pos: [8.20, 2.38, 3.85], text: 'Living / Dining FCU · 18k BTU', sub: 'Blows South over Dining Table', kind: 'unit' },
      { pos: [5.65, 2.52, 3.66], text: 'Boxed Corridor Trunking Spine', sub: 'Concealed Gypsum Bulkhead', kind: 'trunk' },
      { pos: [2.44, 2.48, 6.40], text: 'Concealed Main Bundle', sub: 'Hidden inside Bath 1 Box-Up', kind: 'trunk' },
      { pos: [3.59, 1.25, 6.48], text: 'Boxed Condensate Drain → Bath 2', sub: '1:100 Gravity Slope', kind: 'drain' },
    ],
    setHighlight(active) {
      cuShell.visible = active;
      for (const m of acBodyMeshes) {
        m.material = active ? acMatHighlightBody : acMatNormalBody;
        m.renderOrder = active ? m.userData.acRenderOrder : 0;
      }
      for (const m of acTrunkMeshes) {
        m.material = active ? acMatHighlightTrunk : acMatNormalTrunk;
        m.renderOrder = active ? m.userData.acRenderOrder : 0;
      }
      for (const m of acDrainMeshes) {
        m.material = active ? acMatHighlightDrain : acMatNormalDrain;
        m.renderOrder = active ? m.userData.acRenderOrder : 0;
      }
    },
  };

  register('System 4 Air-Con Units & Trunking', 'Architecture & Millwork', 'Whole Unit', airconGroup, true);

  return { entries, doors, ceilingGroup, airconCtrl };
}
