import * as THREE from 'three';

// ============================================================================
// Common Corridor, Lift Lobby, Staircase, Wash Area, Refuse/Recycling Chutes
// & Neighbouring Unit Perimeter Shells (1:1 HDB BTO Scale — Anonymized)
// ============================================================================

const H = 2.60; // Standard HDB floor-to-slab soffit height (2,600 mm)

function makeBox(x0, y0, z0, x1, y1, z1, mat, castShadow = true, receiveShadow = true) {
  const w = Math.max(0.002, Math.abs(x1 - x0));
  const h = Math.max(0.002, Math.abs(y1 - y0));
  const d = Math.max(0.002, Math.abs(z1 - z0));
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

function makeSignTexture(topText, subText = '', bgHex = '#1f242b', fgHex = '#f8fafc', accentHex = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, c.width - 10, c.height - 10);
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subText) {
    ctx.font = '700 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText(topText, c.width / 2, 48);
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subText, c.width / 2, 92);
  } else {
    ctx.font = '700 54px "Segoe UI", Arial, sans-serif';
    ctx.fillText(topText, c.width / 2, c.height / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCorridorTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4d1ca';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle non-slip HDB homogeneous corridor speckle
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197) % 512;
    const y = (i * 353) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130,126,118,0.14)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(115, 112, 106, 0.42)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStoreyCorridor(mats) {
  const root = new THREE.Group();
  root.name = 'Common Corridor, Lift Lobby & Neighbouring Units';

  // Separate ceiling sub-group so toggling Ceiling ('O') also reveals the corridor from top-down!
  const corridorCeilingGroup = new THREE.Group();
  corridorCeilingGroup.name = 'Common Corridor Ceiling';
  root.add(corridorCeilingGroup);

  const clip = mats.wallInterior.clippingPlanes;
  const makeStd = (params) => new THREE.MeshStandardMaterial({ clippingPlanes: clip, clipShadows: true, ...params });

  // Authentic Singapore HDB BTO Exterior & Common Corridor Materials
  const tileTex = makeCorridorTileTexture();
  const matCorrFloor = makeStd({ map: tileTex, roughness: 0.78, metalness: 0.02 });
  const matCorrWall = makeStd({ color: 0xeae6de, roughness: 0.88, metalness: 0.0 });
  const matExtFacade = makeStd({ color: 0xdedad2, roughness: 0.90, metalness: 0.0 });
  const matParapetCap = makeStd({ color: 0x8b8a86, roughness: 0.72, metalness: 0.05 });
  const matRailMetal = makeStd({ color: 0x3b4048, roughness: 0.42, metalness: 0.65 });
  const matLiftSteel = makeStd({ color: 0xc2c6cc, roughness: 0.28, metalness: 0.82 });
  const matLiftFrame = makeStd({ color: 0x2c3036, roughness: 0.36, metalness: 0.60 });
  const matStdDoor = makeStd({ color: 0xb99874, roughness: 0.54, metalness: 0.04 }); // Standard HDB BTO light oak veneer main door
  const matStdGate = makeStd({ color: 0x3d424a, roughness: 0.46, metalness: 0.58 }); // Standard HDB grey mild-steel gate
  const matEmptyFloor = makeStd({ color: 0xd0cdc6, roughness: 0.92, metalness: 0.0 }); // Bare screed floor inside neighbour shells
  const matStairStep = makeStd({ color: 0xc9c6bf, roughness: 0.84, metalness: 0.02 });
  const matBlueAccent = makeStd({ color: 0x1d4ed8, roughness: 0.40, metalness: 0.20 });

  const W_CAP = mats.wallTopCap;

  // Helper: Solid wall with dark architectural top cap
  const addWall = (x0, z0, x1, z1, mat = matCorrWall, y0 = 0, y1 = H) => {
    root.add(makeBox(x0, y0, z0, x1, y1 - 0.014, z1, mat, true, true));
    if (y1 >= H - 0.02) {
      root.add(makeBox(x0, y1 - 0.014, z0, x1, y1, z1, W_CAP, false, false));
    }
  };

  // Helper: Wall along X with window/door openings [{ start, end, y0, y1 }]
  const addWallX = (xStart, xEnd, z0, z1, mat, openings = []) => {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cur = xStart;
    for (const op of sorted) {
      if (op.start > cur + 0.005) addWall(cur, z0, op.start, z1, mat, 0, H);
      if (op.y0 > 0.005) addWall(op.start, z0, op.end, z1, mat, 0, op.y0);
      if (op.y1 < H - 0.005) addWall(op.start, z0, op.end, z1, mat, op.y1, H);
      cur = Math.max(cur, op.end);
    }
    if (cur < xEnd - 0.005) addWall(cur, z0, xEnd, z1, mat, 0, H);
  };

  // Helper: Wall along Z with openings
  const addWallZ = (zStart, zEnd, x0, x1, mat, openings = []) => {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cur = zStart;
    for (const op of sorted) {
      if (op.start > cur + 0.005) addWall(x0, cur, x1, op.start, mat, 0, H);
      if (op.y0 > 0.005) addWall(x0, op.start, x1, op.end, mat, 0, op.y0);
      if (op.y1 < H - 0.005) addWall(x0, op.start, x1, op.end, mat, op.y1, H);
      cur = Math.max(cur, op.end);
    }
    if (cur < zEnd - 0.005) addWall(x0, cur, x1, zEnd, mat, 0, H);
  };

  // Helper: Singapore HDB Open-Corridor Parapet Wall (900mm solid concrete wall + 200mm sleek top safety rail = 1,100mm!)
  const addParapetX = (x0, x1, zCenter) => {
    root.add(makeBox(x0, -0.04, zCenter - 0.075, x1, 0.90, zCenter + 0.075, matExtFacade));
    root.add(makeBox(x0 - 0.01, 0.90, zCenter - 0.09, x1 + 0.01, 0.94, zCenter + 0.09, matParapetCap));
    // Horizontal tubular safety railing on top (Y = 0.94..1.12)
    root.add(makeBox(x0, 1.09, zCenter - 0.022, x1, 1.12, zCenter + 0.022, matRailMetal));
    root.add(makeBox(x0, 1.01, zCenter - 0.014, x1, 1.03, zCenter + 0.014, matRailMetal));
    const posts = Math.max(2, Math.round(Math.abs(x1 - x0) / 1.1) + 1);
    for (let i = 0; i < posts; i++) {
      const px = x0 + (i / (posts - 1)) * (x1 - x0);
      root.add(makeBox(px - 0.015, 0.94, zCenter - 0.015, px + 0.015, 1.10, zCenter + 0.015, matRailMetal));
    }
  };
  const addParapetZ = (z0, z1, xCenter) => {
    root.add(makeBox(xCenter - 0.075, -0.04, z0, xCenter + 0.075, 0.90, z1, matExtFacade));
    root.add(makeBox(xCenter - 0.09, 0.90, z0 - 0.01, xCenter + 0.09, 0.94, z1 + 0.01, matParapetCap));
    root.add(makeBox(xCenter - 0.022, 1.09, z0, xCenter + 0.022, 1.12, z1, matRailMetal));
    root.add(makeBox(xCenter - 0.014, 1.01, z0, xCenter + 0.014, 1.03, z1, matRailMetal));
    const posts = Math.max(2, Math.round(Math.abs(z1 - z0) / 1.1) + 1);
    for (let i = 0; i < posts; i++) {
      const pz = z0 + (i / (posts - 1)) * (z1 - z0);
      root.add(makeBox(xCenter - 0.015, 0.94, pz - 0.015, xCenter + 0.015, 1.10, pz + 0.015, matRailMetal));
    }
  };

  // Helper: Standard HDB Main Timber Door + Standard Metal Gate (for Neighbouring Units)
  // corridorSide: +1 means corridor is on +Z (South); -1 means corridor is on -Z (North)
  const addStandardMainDoorAndGate = ({ x0, x1, zWall0, zWall1, corridorSide, unitLabel, bigOnLeft = true }) => {
    const w = x1 - x0;
    const zDoor = corridorSide > 0 ? zWall0 + 0.06 : zWall1 - 0.06;
    const zGate = corridorSide > 0 ? zWall1 - 0.03 : zWall0 + 0.03;

    // Outer standard perimeter frame
    root.add(makeBox(x0, 0, zWall0, x0 + 0.036, 2.14, zWall1, matLiftFrame));
    root.add(makeBox(x1 - 0.036, 0, zWall0, x1, 2.14, zWall1, matLiftFrame));
    root.add(makeBox(x0, 2.11, zWall0, x1, 2.15, zWall1, matLiftFrame));

    // Standard HDB Timber Main Door (Big + Small leaf split for 4-room, single leaf for 2-room!)
    root.add(makeBox(x0 + 0.036, 0.005, zDoor - 0.024, x1 - 0.036, 2.11, zDoor + 0.024, matStdDoor));
    if (w > 1.10) {
      const splitX = bigOnLeft ? x0 + w * 0.72 : x0 + w * 0.28;
      root.add(makeBox(splitX - 0.004, 0.005, zDoor - 0.027, splitX + 0.004, 2.11, zDoor + 0.027, matLiftFrame, false, false));
      const hx = bigOnLeft ? splitX - 0.08 : splitX + 0.08;
      root.add(makeBox(hx - 0.05, 0.98, zDoor + corridorSide * 0.024, hx + 0.05, 1.02, zDoor + corridorSide * 0.062, mats.brushedSteel));
    } else {
      const hx = bigOnLeft ? x1 - 0.14 : x0 + 0.14;
      root.add(makeBox(hx - 0.05, 0.98, zDoor + corridorSide * 0.024, hx + 0.05, 1.02, zDoor + corridorSide * 0.062, mats.brushedSteel));
    }

    // Standard HDB Mild-Steel Security Gate (clean vertical bars + middle lock rail + lever handle!)
    const gx0 = x0 + 0.036, gx1 = x1 - 0.036;
    const gw = gx1 - gx0;
    root.add(makeBox(gx0, 0.02, zGate - 0.016, gx1, 0.052, zGate + 0.016, matStdGate));
    root.add(makeBox(gx0, 2.07, zGate - 0.016, gx1, 2.10, zGate + 0.016, matStdGate));
    root.add(makeBox(gx0, 0.02, zGate - 0.016, gx0 + 0.030, 2.10, zGate + 0.016, matStdGate));
    root.add(makeBox(gx1 - 0.030, 0.02, zGate - 0.016, gx1, 2.10, zGate + 0.016, matStdGate));
    root.add(makeBox(gx0, 0.94, zGate - 0.016, gx1, 1.04, zGate + 0.016, matStdGate));
    const bars = Math.max(6, Math.round(gw / 0.105));
    for (let i = 1; i < bars; i++) {
      const bx = gx0 + (i / bars) * gw;
      root.add(makeBox(bx - 0.009, 0.05, zGate - 0.010, bx + 0.009, 2.07, zGate + 0.010, matStdGate));
    }
    const gHandleX = w > 1.10 ? (bigOnLeft ? gx0 + gw * 0.66 : gx0 + gw * 0.34) : (bigOnLeft ? gx1 - 0.12 : gx0 + 0.12);
    root.add(makeBox(gHandleX - 0.045, 0.98, zGate + corridorSide * 0.016, gHandleX + 0.045, 1.01, zGate + corridorSide * 0.055, mats.brushedSteel));

    // Crisp HDB Unit Number Plaque right above/beside the entrance!
    if (unitLabel) {
      const signMat = new THREE.MeshBasicMaterial({
        map: makeSignTexture(unitLabel, '', '#1e242c', '#f8fafc', '#94a3b8'),
        clippingPlanes: clip,
      });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.10), signMat);
      sign.position.set((x0 + x1) / 2, 2.26, corridorSide > 0 ? zWall1 + 0.006 : zWall0 - 0.006);
      if (corridorSide < 0) sign.rotation.y = Math.PI;
      root.add(sign);
    }
  };

  // Helper: Simple Standard HDB Window Glazing inside Neighbour Unit Perimeter Openings
  const addSimpleWindowX = (x0, x1, zCenter, y0, y1) => {
    root.add(makeBox(x0, y0, zCenter - 0.03, x1, y0 + 0.03, zCenter + 0.03, matLiftFrame));
    root.add(makeBox(x0, y1 - 0.03, zCenter - 0.03, x1, y1, zCenter + 0.03, matLiftFrame));
    root.add(makeBox(x0, y0, zCenter - 0.03, x0 + 0.03, y1, zCenter + 0.03, matLiftFrame));
    root.add(makeBox(x1 - 0.03, y0, zCenter - 0.03, x1, y1, zCenter + 0.03, matLiftFrame));
    root.add(makeBox(x0 + 0.03, y0 + 0.03, zCenter - 0.006, x1 - 0.03, y1 - 0.03, zCenter + 0.006, mats.windowGlass, false, false));
  };

  // Helper: Corridor Ceiling Slab + Standard HDB Recessed Corridor LED Panel
  const addCorrCeiling = (x0, z0, x1, z1) => {
    corridorCeilingGroup.add(makeBox(x0, H, z0, x1, H + 0.084, z1, mats.ceilingPlaster, false, true));
    corridorCeilingGroup.add(makeBox(x0, H + 0.084, z0, x1, H + 0.100, z1, mats.ceilingTopSlab, false, true));
  };
  const addCorrLight = (x, z) => {
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20), mats.carpentryWhite);
    trim.position.set(x, H - 0.012, z);
    corridorCeilingGroup.add(trim);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.010, 20), mats.warmLed);
    lens.position.set(x, H - 0.026, z);
    corridorCeilingGroup.add(lens);
  };

  // ==========================================================================
  // 1. MAIN UNIT EXTERIOR PLAQUE (Anonymized)
  // ==========================================================================
  {
    const plaqueMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('UNIT A', '', '#181c22', '#f8fafc', '#38bdf8'),
      clippingPlanes: clip,
    });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), plaqueMat);
    plaque.position.set(10.03, 2.28, 7.926);
    root.add(plaque);
  }

  // ==========================================================================
  // 2. COMMON CORRIDOR, LIFT LOBBY & WASH AREA FLOOR SLABS (Y = -0.08 .. -0.02 m)
  // ==========================================================================
  // North Common Corridor outside 4-Room Units (Z = 7.92 .. 10.55)
  root.add(makeBox(8.85, -0.08, 7.92, 18.25, -0.02, 10.55, matCorrFloor, false, true));
  // Shallow protruding shelter ledge/plinth between doors (Z = 7.92 .. 8.32, X = 10.94 .. 14.50)
  root.add(makeBox(10.94, -0.02, 7.92, 14.50, 0.08, 8.32, matParapetCap, false, true));
  // Lift Lobby Floor (X = 15.05 .. 18.25, Z = 10.55 .. 19.65) + Connecting Spine to South Corridor
  root.add(makeBox(15.05, -0.08, 10.55, 18.25, -0.02, 19.65, matCorrFloor, false, true));
  root.add(makeBox(15.05, -0.08, 19.65, 16.55, -0.02, 21.75, matCorrFloor, false, true));
  // Wash Area Floor (X = 9.60 .. 15.05, Z = 13.45 .. 15.25) — slightly recessed 15 mm for drainage!
  root.add(makeBox(9.60, -0.08, 13.45, 15.05, -0.035, 15.25, matCorrFloor, false, true));
  // South Common Corridor outside 2-Room Units (X = 6.95 .. 16.55, Z = 19.95 .. 21.75)
  root.add(makeBox(6.95, -0.08, 19.95, 16.55, -0.02, 21.75, matCorrFloor, false, true));

  // Corridor & Lobby Ceiling Slabs + HDB Ceiling Lights
  addCorrCeiling(8.85, 7.92, 18.25, 10.55);   // North Common Corridor
  addCorrCeiling(15.05, 10.55, 18.25, 19.65); // Lift Lobby
  addCorrCeiling(9.60, 13.45, 15.05, 15.25);  // Wash Area
  addCorrCeiling(15.05, 19.65, 16.55, 19.95); // South Connector
  addCorrCeiling(6.95, 19.95, 16.55, 21.75);  // South Common Corridor

  for (const [lx, lz] of [
    [10.03, 9.55], [12.72, 9.55], [15.40, 9.55], [17.10, 9.80], // North Corridor
    [16.65, 11.85], [16.65, 14.45], [16.65, 17.05], [16.65, 19.00], // Lift Lobby
    [12.30, 14.35],                                                 // Wash Area
    [8.25, 20.85], [11.20, 20.85], [14.30, 20.85],                  // South Corridor
  ]) {
    addCorrLight(lx, lz);
  }

  // Open-Air Corridor Parapet Walls & Safety Railings
  addParapetZ(9.174, 10.55, 8.92);    // West open edge of North Corridor
  addParapetZ(9.174, 10.55, 18.18);   // East open breeze edge of North Corridor
  addParapetZ(15.25, 19.95, 15.12);   // West parapet of Lift Lobby overlooking central airwell South of Wash Area
  addParapetZ(18.35, 19.65, 18.18);   // East return parapet South of Lift 3
  addParapetX(16.55, 18.25, 19.58);   // South-East lobby step parapet
  addParapetZ(19.65, 21.65, 16.48);   // East edge of South Corridor connector
  addParapetX(6.95, 15.12, 20.02);    // North parapet of South Common Corridor overlooking central airwell
  addParapetZ(19.95, 21.75, 7.02);    // West open end of South Common Corridor

  // ==========================================================================
  // 3. CENTRAL FIRE-ESCAPE STAIRCASE (X = 8.55 .. 15.05, Z = 10.55 .. 13.45)
  // ==========================================================================
  {
    const sx0 = 8.55, sx1 = 15.05, sz0 = 10.55, sz1 = 13.45;
    // Stairwell enclosure walls: Solid North wall, South wall (shared w/ Wash Area),
    // East wall facing Lift Lobby WITH fire-rated stairwell exit door (Z = 12.10..13.05)!
    addWall(sx0, sz0, sx1, sz0 + 0.16, matCorrWall);
    addWall(sx0, sz1 - 0.16, sx1, sz1, matCorrWall);
    addWallZ(sz0, sz1, sx1 - 0.16, sx1, matCorrWall, [
      { start: 12.10, end: 13.05, y0: 0, y1: 2.12 }, // Fire-rated Staircase Door opening into Lift Lobby!
    ]);
    // West naturally-ventilated stairwell parapet + horizontal breeze louvres
    addParapetZ(sz0, sz1, sx0 + 0.08);
    for (let ly = 1.35; ly <= 2.40; ly += 0.22) {
      root.add(makeBox(sx0 + 0.04, ly, sz0 + 0.18, sx0 + 0.12, ly + 0.05, sz1 - 0.18, matRailMetal));
    }

    // Fire-Rated Stairwell Exit Door (X = 14.95, Z = 12.10..13.05) with vertical vision glass & push-bar!
    root.add(makeBox(sx1 - 0.17, 0, 12.08, sx1 + 0.01, 2.14, 12.13, matLiftFrame));
    root.add(makeBox(sx1 - 0.17, 0, 13.02, sx1 + 0.01, 2.14, 13.07, matLiftFrame));
    root.add(makeBox(sx1 - 0.17, 2.10, 12.08, sx1 + 0.01, 2.15, 13.07, matLiftFrame));
    root.add(makeBox(sx1 - 0.11, 0.005, 12.13, sx1 - 0.06, 2.10, 13.02, matCorrWall));
    root.add(makeBox(sx1 - 0.12, 1.15, 12.24, sx1 - 0.05, 1.78, 12.40, mats.windowGlass, false, false)); // Vision slit
    root.add(makeBox(sx1 - 0.06, 0.96, 12.22, sx1 - 0.01, 1.02, 12.92, mats.brushedSteel));                // Stainless pull handle
    // Green glowing "EXIT" sign above stairwell door facing Lobby!
    const exitMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('EXIT', 'STAIRCASE', '#065f46', '#ffffff', '#34d399'),
      clippingPlanes: clip,
    });
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.14), exitMat);
    exitSign.rotation.y = Math.PI / 2;
    exitSign.position.set(sx1 + 0.012, 2.28, 12.57);
    root.add(exitSign);

    // Staircase Landing + Mid-Landing + 2 Crisp Flights of Concrete Steps + Center Rail!
    root.add(makeBox(12.50, -0.08, sz0 + 0.16, sx1 - 0.16, -0.02, sz1 - 0.16, matStairStep, false, true));
    root.add(makeBox(sx0 + 0.16, 1.24, sz0 + 0.16, 9.85, 1.32, sz1 - 0.16, matStairStep, false, true));
    root.add(makeBox(sx0 + 0.16, -0.08, sz0 + 0.16, 12.50, -0.02, sz1 - 0.16, matEmptyFloor, false, true));
    // North Flight (rising West to half-landing: 9 concrete steps!)
    const nSteps = 9;
    const stepW = (12.50 - 9.85) / nSteps;
    const stepH = 1.32 / nSteps;
    for (let i = 0; i < nSteps; i++) {
      const rx1 = 12.50 - i * stepW;
      const rx0 = rx1 - stepW;
      const ry = (i + 1) * stepH;
      root.add(makeBox(rx0, 0, sz0 + 0.16, rx1, ry, 11.96, matStairStep));
      // South Flight (rising East from half-landing: 9 concrete steps!)
      const sxA = 9.85 + i * stepW;
      const sxB = sxA + stepW;
      const sy = 1.32 + (i + 1) * stepH;
      if (sy <= H - 0.05) {
        root.add(makeBox(sxA, sy - stepH - 0.12, 12.04, sxB, sy, sz1 - 0.16, matStairStep));
      }
    }
    // Center dividing handrail spine
    root.add(makeBox(9.85, 0, 11.96, 12.55, 1.15, 12.04, matCorrWall));
    addCorrCeiling(sx0, sz0, sx1, sz1);
  }

  // ==========================================================================
  // 4. WASH AREA + CENTRALISED REFUSE CHUTE & RECYCLABLE REFUSE CHUTE (Z = 13.45 .. 16.05)
  // ==========================================================================
  {
    const wx0 = 9.60, wx1 = 15.05, wz0 = 13.45, wz1 = 15.25;
    // West ventilated parapet wall + South wall behind Wash Area
    addParapetZ(wz0, wz1, wx0 + 0.08);
    addWall(wx0, wz1 - 0.16, wx1, wz1, matCorrWall);
    // Raised 60 mm concrete wash kerb at East entrance + floor drain + stainless hose bib tap
    root.add(makeBox(wx1 - 0.10, -0.035, wz0 + 0.16, wx1, 0.03, wz1 - 0.16, matParapetCap));
    root.add(makeBox(11.80, -0.034, 14.30, 12.10, -0.028, 14.60, matRailMetal, false, false)); // Stainless grating
    root.add(makeBox(11.90, 0.62, wz1 - 0.28, 11.95, 0.66, wz1 - 0.16, mats.brushedSteel));    // Bib tap

    // CHUTE 1 (WEST): Centralised Refuse Chute (General Waste — X = 9.80..10.60, Z = 15.25..16.05)
    addWall(9.80, 15.25, 10.60, 16.05, matExtFacade);
    // Stainless steel hopper faceplate facing North (-Z) into Wash Area!
    root.add(makeBox(9.96, 0.72, 15.06, 10.44, 1.32, 15.10, matLiftSteel));
    root.add(makeBox(10.02, 0.80, 15.03, 10.38, 1.24, 15.07, matLiftFrame));
    root.add(makeBox(10.12, 1.15, 14.99, 10.28, 1.18, 15.04, mats.brushedSteel)); // Pull handle
    const refSignMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('REFUSE', 'GENERAL WASTE', '#374151', '#f8fafc', '#9ca3af'),
      clippingPlanes: clip,
    });
    const refSign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.18), refSignMat);
    refSign.rotation.y = Math.PI;
    refSign.position.set(10.20, 1.52, 15.08);
    root.add(refSign);

    // CHUTE 2 (EAST): Chute for Recyclable Refuse (Blue Recycling Hopper — X = 12.85..13.65, Z = 15.25..16.05)
    addWall(12.85, 15.25, 13.65, 16.05, matExtFacade);
    root.add(makeBox(13.01, 0.72, 15.06, 13.49, 1.32, 15.10, matLiftSteel));
    root.add(makeBox(13.07, 0.80, 15.03, 13.43, 1.24, 15.07, matBlueAccent));
    root.add(makeBox(13.17, 1.15, 14.99, 13.33, 1.18, 15.04, mats.brushedSteel));
    const recSignMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('RECYCLABLES', 'BLUE CHUTE', '#1e3a8a', '#ffffff', '#60a5fa'),
      clippingPlanes: clip,
    });
    const recSign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.18), recSignMat);
    recSign.rotation.y = Math.PI;
    recSign.position.set(13.25, 1.52, 15.08);
    root.add(recSign);
  }

  // ==========================================================================
  // 5. 3 PASSENGER LIFTS & LIFT LOBBY WALLS (X = 18.25 .. 20.85, Z = 10.55 .. 18.35)
  // ==========================================================================
  {
    const lx0 = 18.25, lx1 = 20.85;
    // Solid enclosed RC lift core perimeter (North, East, South + dividers between the 3 shafts)
    addWall(lx0, 10.55, lx1, 10.75, matExtFacade);
    addWall(lx0, 18.15, lx1, 18.35, matExtFacade);
    addWall(lx1 - 0.20, 10.55, lx1, 18.35, matExtFacade);
    addWall(lx0, 13.08, lx1, 13.22, matExtFacade);
    addWall(lx0, 15.68, lx1, 15.82, matExtFacade);
    addCorrCeiling(lx0, 10.55, lx1, 18.35);

    // West Lift Lobby Front Wall with 3 Stainless-Steel Double Sliding Lift Doors + Floor "20" Indicators + Call Buttons!
    const liftCentersZ = [11.85, 14.45, 17.05];
    const liftOpenings = liftCentersZ.map((cz) => ({ start: cz - 0.56, end: cz + 0.56, y0: 0, y1: 2.12 }));
    addWallZ(10.55, 18.35, lx0, lx0 + 0.20, matCorrWall, liftOpenings);

    const floorIndMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('LIFT', '', '#0f172a', '#fbbf24', '#334155'),
      clippingPlanes: clip,
    });
    liftCentersZ.forEach((cz, idx) => {
      // Dark architectural lift jamb portal frame
      root.add(makeBox(lx0 - 0.02, 0, cz - 0.62, lx0 + 0.20, 2.18, cz - 0.55, matLiftFrame));
      root.add(makeBox(lx0 - 0.02, 0, cz + 0.55, lx0 + 0.20, 2.18, cz + 0.62, matLiftFrame));
      root.add(makeBox(lx0 - 0.02, 2.11, cz - 0.62, lx0 + 0.20, 2.20, cz + 0.62, matLiftFrame));
      // Brushed stainless double center-parting lift doors + crisp center seam
      root.add(makeBox(lx0 + 0.06, 0.005, cz - 0.55, lx0 + 0.12, 2.11, cz - 0.005, matLiftSteel));
      root.add(makeBox(lx0 + 0.06, 0.005, cz + 0.005, lx0 + 0.12, 2.11, cz + 0.55, matLiftSteel));
      // Illuminated Lift Transom Indicator above each lift door!
      const ind = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), floorIndMat);
      ind.rotation.y = -Math.PI / 2;
      ind.position.set(lx0 - 0.025, 2.34, cz);
      root.add(ind);
      // Stainless lift call button panel between lifts
      if (idx < 2) {
        const bz = cz + 1.30;
        root.add(makeBox(lx0 - 0.014, 1.02, bz - 0.045, lx0 + 0.004, 1.24, bz + 0.045, matLiftSteel));
        root.add(makeBox(lx0 - 0.018, 1.14, bz - 0.014, lx0 - 0.012, 1.17, bz + 0.014, mats.warmLed, false, false));
        root.add(makeBox(lx0 - 0.018, 1.07, bz - 0.014, lx0 - 0.012, 1.10, bz + 0.014, mats.warmLed, false, false));
      }
    });

    // Clean Anonymized Lobby Feature Sign on the Lift Lobby Wall!
    const lobbySignMat = new THREE.MeshBasicMaterial({
      map: makeSignTexture('LIFT LOBBY', 'COMMON CORRIDOR', '#1e293b', '#f8fafc', '#38bdf8'),
      clippingPlanes: clip,
    });
    const lobbySign = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.42), lobbySignMat);
    lobbySign.rotation.y = Math.PI / 2;
    lobbySign.position.set(15.06, 1.72, 11.35);
    root.add(lobbySign);
  }

  // ==========================================================================
  // 6. MIRROR NEIGHBOUR 4-ROOM UNIT (UNIT B — PERIMETER SHELL ONLY, EMPTY INSIDE!)
  // ==========================================================================
  {
    const M = 25.436;
    // Bare concrete floor slabs inside Unit B (completely empty interior!)
    root.add(makeBox(M - 12.718, -0.06, 1.370, M - 9.236, 0.0, 7.920, matEmptyFloor, false, true)); // Living, Foyer & Shelter zone
    root.add(makeBox(M - 9.236, -0.06, 0.000, M - 0.000, 0.0, 4.750, matEmptyFloor, false, true));  // 3 Bedrooms + Corridor zone
    root.add(makeBox(M - 9.234, -0.06, 4.750, M - 4.167, 0.0, 9.174, matEmptyFloor, false, true));  // Kitchen + Service Yard zone
    root.add(makeBox(M - 4.167, -0.06, 4.750, M - 0.858, 0.0, 6.661, matEmptyFloor, false, true));  // Baths zone
    // Air-Con Ledge slab on East outer corner
    root.add(makeBox(M - 3.520, -0.10, 6.661, M - 0.858, -0.02, 7.790, mats.floorOutdoor, false, true));
    addParapetX(M - 3.520, M - 0.858, 7.74);

    // Outer Perimeter Structural Walls ONLY (zero interior partitions, empty inside!)
    // North Bedroom Wall (with 3 standard windows)
    addWallX(M - 9.236, M - 0.000, 0.000, 0.160, matExtFacade, [
      { start: M - 8.477, end: M - 6.561, y0: 0.55, y1: 2.25 },
      { start: M - 5.759, end: M - 3.867, y0: 0.55, y1: 2.25 },
      { start: M - 2.815, end: M - 0.908, y0: 0.55, y1: 2.25 },
    ]);
    addSimpleWindowX(M - 8.477, M - 6.561, 0.08, 0.55, 2.25);
    addSimpleWindowX(M - 5.759, M - 3.867, 0.08, 0.55, 2.25);
    addSimpleWindowX(M - 2.815, M - 0.908, 0.08, 0.55, 2.25);

    // North Living Wall + Step
    addWall(M - 9.236, 0.160, M - 9.076, 1.516, matExtFacade);
    addWallX(M - 12.718, M - 9.236, 1.370, 1.516, matExtFacade, [
      { start: M - 11.865, end: M - 9.957, y0: 0.55, y1: 2.25 },
    ]);
    addSimpleWindowX(M - 11.865, M - 9.957, 1.44, 0.55, 2.25);

    // East Exterior Perimeter (Main Bed + Step + Bath 1)
    addWall(M - 0.308, 0.160, M - 0.000, 5.014, matExtFacade);
    addWall(M - 1.165, 4.701, M - 0.308, 5.014, matExtFacade);
    addWall(M - 1.165, 5.014, M - 0.858, 6.661, matExtFacade);
    // South Bath Wall + East Service Yard Wall + South Kitchen Wall + West Kitchen Foyer Return
    addWall(M - 4.167, 6.562, M - 0.858, 6.661, matExtFacade);
    addWall(M - 4.295, 6.661, M - 4.167, 8.848, matExtFacade);
    addWall(M - 9.234, 8.848, M - 4.167, 9.174, matExtFacade);
    addWall(M - 9.234, 7.556, M - 9.066, 9.174, matExtFacade);
    // South Shelter Wall + Main Entrance Wall with Opening (X = 14.780..16.034)
    addWall(M - 12.718, 7.652, M - 10.940, 7.920, matExtFacade);
    addWallX(M - 10.940, M - 9.234, 7.562, 7.920, matCorrWall, [
      { start: M - 10.656, end: M - 9.402, y0: 0, y1: 2.14 }, // Unit B Main Entrance Opening
    ]);

    // Unit B Standard Main Door + Standard Metal Gate
    addStandardMainDoorAndGate({
      x0: M - 10.656, x1: M - 9.402,
      zWall0: 7.562, zWall1: 7.920,
      corridorSide: +1,
      unitLabel: 'UNIT B',
      bigOnLeft: true,
    });

    // Matching Roof Slab for Unit B (hides with Ceiling 'O')
    addCorrCeiling(M - 12.718, 1.370, M - 9.236, 7.920);
    addCorrCeiling(M - 9.236, 0.000, M - 0.000, 4.750);
    addCorrCeiling(M - 9.234, 4.750, M - 4.167, 9.174);
    addCorrCeiling(M - 4.167, 4.750, M - 0.858, 6.661);
  }

  // ==========================================================================
  // 7. NEIGHBOUR 2-ROOM FLEXI SHELLS (UNITS C & D — EMPTY INSIDE + STANDARD DOORS)
  // ==========================================================================
  {
    const build2RoomShell = ({ isWest, unitLabel }) => {
      const xOuter = isWest ? 3.65 : 18.65;
      const xParty = 11.15;
      const x0 = Math.min(xOuter, xParty);
      const x1 = Math.max(xOuter, xParty);
      const zN = 21.65, zS = 29.05;

      // Bare empty concrete floor slab + ceiling cap
      root.add(makeBox(x0, -0.06, zN, x1, 0.0, zS, matEmptyFloor, false, true));
      addCorrCeiling(x0, zN, x1, zS);

      // Doorway opening along North corridor wall (Z = 21.65..21.95):
      const doorX0 = isWest ? 7.45 : 13.75;
      const doorX1 = isWest ? 8.55 : 14.85;

      // North Corridor Wall with Main Entrance Opening
      addWallX(x0, x1, zN, zN + 0.28, matCorrWall, [
        { start: doorX0, end: doorX1, y0: 0, y1: 2.14 },
      ]);
      // Outer Side Wall
      if (isWest) addWall(x0, zN, x0 + 0.24, zS, matExtFacade);
      else addWall(x1 - 0.24, zN, x1, zS, matExtFacade);
      // South Exterior Facade Wall with standard Bedroom & Living W1 windows
      const w1A = isWest ? 4.35 : 15.65, w1B = isWest ? 6.65 : 17.95;
      const w2A = isWest ? 7.35 : 12.75, w2B = isWest ? 9.55 : 14.95;
      addWallX(x0, x1, zS - 0.20, zS, matExtFacade, [
        { start: w1A, end: w1B, y0: 0.55, y1: 2.25 },
        { start: w2A, end: w2B, y0: 0.55, y1: 2.25 },
      ]);
      addSimpleWindowX(w1A, w1B, zS - 0.10, 0.55, 2.25);
      addSimpleWindowX(w2A, w2B, zS - 0.10, 0.55, 2.25);

      // Standard HDB Main Timber Door + Standard Metal Gate opening North (-Z) into South Common Corridor!
      addStandardMainDoorAndGate({
        x0: doorX0, x1: doorX1,
        zWall0: zN, zWall1: zN + 0.28,
        corridorSide: -1,
        unitLabel,
        bigOnLeft: isWest,
      });
    };

    // Shared center party wall between 2-Room Units
    addWall(11.03, 21.65, 11.27, 29.05, matExtFacade);
    build2RoomShell({ isWest: true, unitLabel: 'UNIT C' });
    build2RoomShell({ isWest: false, unitLabel: 'UNIT D' });
  }

  return {
    group: root,
    ceilingGroup: corridorCeilingGroup,
  };
}
