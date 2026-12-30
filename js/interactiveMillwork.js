import * as THREE from 'three';

const H = 2.60;

function box(x0, y0, z0, x1, y1, z1, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.002, x1 - x0), Math.max(0.002, y1 - y0), Math.max(0.002, z1 - z0)),
    mat
  );
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}

function cyl(rt, rb, h, x, y, z, mat, seg = 16, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function tagInteractive(obj, id) {
  obj.traverse((ch) => {
    if (ch.isMesh) ch.userData.doorId = id;
  });
}

// Generic Interactive Hinged Cabinet Door (swings around Y hinge)
function addHingedCabDoor(parent, doors, {
  id, name, room,
  hingeX, hingeZ, y0, y1,
  width, thickness = 0.022,
  axis = 'z', leafDir = 1, openAngleDeg = -95,
  doorMat, handleMat,
  glassStyle = false, // smoked glass framed door (Master Bedroom Wardrobe)
  handlePos = 'mid',  // 'mid' | 'low' | 'high'
  handleSide = -1,    // -1 = West/North outer face, +1 = East/South outer face
  mats,
}) {
  const pivot = new THREE.Group();
  pivot.position.set(hingeX, 0, hingeZ);

  const lx0 = axis === 'x' ? (leafDir > 0 ? 0 : -width) : -thickness / 2;
  const lx1 = axis === 'x' ? (leafDir > 0 ? width : 0) : thickness / 2;
  const lz0 = axis === 'z' ? (leafDir > 0 ? 0 : -width) : -thickness / 2;
  const lz1 = axis === 'z' ? (leafDir > 0 ? width : 0) : thickness / 2;

  if (glassStyle) {
    // Sleek dark-charcoal aluminium framed luxury tinted smoked-glass wardrobe door (Photo 2!)
    const f = 0.036;
    const fMat = mats.carpentryCharcoal;
    const smokedGlass = mats.tintedWardrobeGlass;
    if (axis === 'x') {
      pivot.add(box(lx0, y0, lz0, lx1, y0 + f, lz1, fMat));
      pivot.add(box(lx0, y1 - f, lz0, lx1, y1, lz1, fMat));
      pivot.add(box(lx0, y0, lz0, lx0 + f, y1, lz1, fMat));
      pivot.add(box(lx1 - f, y0, lz0, lx1, y1, lz1, fMat));
      pivot.add(box(lx0 + f, y0 + f, -0.005, lx1 - f, y1 - f, 0.005, smokedGlass, false, false));
      const hx = leafDir > 0 ? width - 0.028 : -width + 0.012;
      pivot.add(box(hx, 0.92, lz0 - 0.014, hx + 0.016, 1.48, lz1 + 0.006, handleMat));
    } else {
      pivot.add(box(lx0, y0, lz0, lx1, y0 + f, lz1, fMat));
      pivot.add(box(lx0, y1 - f, lz0, lx1, y1, lz1, fMat));
      pivot.add(box(lx0, y0, lz0, lx1, y1, lz0 + f, fMat));
      pivot.add(box(lx0, y0, lz1 - f, lx1, y1, lz1, fMat));
      pivot.add(box(-0.005, y0 + f, lz0 + f, 0.005, y1 - f, lz1 - f, smokedGlass, false, false));
    }
  } else {
    pivot.add(box(lx0, y0, lz0, lx1, y1, lz1, doorMat));
    // Interior designer handle placement
    const hY0 = handlePos === 'low' ? y0 + 0.06 : handlePos === 'high' ? y1 - 0.14 : (y0 + y1) * 0.48 - 0.14;
    const hY1 = handlePos === 'low' ? y0 + 0.24 : handlePos === 'high' ? y1 - 0.06 : (y0 + y1) * 0.48 + 0.14;
    if (axis === 'z') {
      const hz = leafDir > 0 ? width - 0.042 : -width + 0.024;
      if (handleSide > 0) pivot.add(box(lx1, hY0, hz, lx1 + 0.016, hY1, hz + 0.016, handleMat));
      else pivot.add(box(lx0 - 0.016, hY0, hz, lx0, hY1, hz + 0.016, handleMat));
    } else {
      const hx = leafDir > 0 ? width - 0.042 : -width + 0.024;
      if (handleSide > 0) pivot.add(box(hx, hY0, lz1, hx + 0.016, hY1, lz1 + 0.016, handleMat));
      else pivot.add(box(hx, hY0, lz0 - 0.016, hx + 0.016, hY1, lz0, handleMat));
    }
  }

  tagInteractive(pivot, id);
  parent.add(pivot);
  doors.push({
    id, name, room, pivot,
    type: 'hinged',
    hint: `Click to open/close ${name}`,
    isOpen: false,
    openRad: THREE.MathUtils.degToRad(openAngleDeg),
    currentRad: 0,
    toggle() { this.isOpen = !this.isOpen; },
  });
}

// Generic Pull-Out Drawer (slides smoothly along -X or -Z with real hollow drawer box inside!)
function addPullOutDrawer(parent, doors, {
  id, name, room,
  x0, y0, z0, x1, y1, z1,
  pullAxis = 'z',    // 'z' (slides -Z into kitchen) or 'x' (slides -X)
  pullDistance = -0.44,
  frontMat, boxMat, handleMat,
  contentsFn = null,
}) {
  const grp = new THREE.Group();
  const t = 0.018;
  const fThick = 0.022;

  if (pullAxis === 'z') {
    const hw = Math.min(0.24, (x1 - x0) * 0.48);
    const cx = (x0 + x1) / 2;
    const bx0 = x0 + 0.025, bx1 = x1 - 0.025, by0 = y0 + 0.018, by1 = Math.min(y1 - 0.025, y0 + 0.16);
    if (pullDistance < 0) {
      // Front face at z0 (facing North -Z)
      grp.add(box(x0 + 0.002, y0 + 0.002, z0, x1 - 0.002, y1 - 0.002, z0 + fThick, frontMat));
      grp.add(box(cx - hw / 2, y1 - 0.055, z0 - 0.020, cx + hw / 2, y1 - 0.038, z0, handleMat));
      const bz1 = z1 - 0.03;
      grp.add(box(bx0, by0, z0 + fThick, bx1, by0 + t, bz1, boxMat));
      grp.add(box(bx0, by0, z0 + fThick, bx0 + t, by1, bz1, boxMat));
      grp.add(box(bx1 - t, by0, z0 + fThick, bx1, by1, bz1, boxMat));
      grp.add(box(bx0, by0, bz1 - t, bx1, by1, bz1, boxMat));
    } else {
      // Front face at z1 (facing South +Z into Kitchen!)
      grp.add(box(x0 + 0.002, y0 + 0.002, z1 - fThick, x1 - 0.002, y1 - 0.002, z1, frontMat));
      grp.add(box(cx - hw / 2, y1 - 0.055, z1, cx + hw / 2, y1 - 0.038, z1 + 0.020, handleMat));
      const bz0 = z0 + 0.03;
      grp.add(box(bx0, by0, bz0, bx1, by0 + t, z1 - fThick, boxMat));
      grp.add(box(bx0, by0, bz0, bx0 + t, by1, z1 - fThick, boxMat));
      grp.add(box(bx1 - t, by0, bz0, bx1, by1, z1 - fThick, boxMat));
      grp.add(box(bx0, by0, bz0, bx1, by1, bz0 + t, boxMat));
    }
  } else {
    const hw = Math.min(0.24, (z1 - z0) * 0.48);
    const cz = (z0 + z1) / 2;
    const bz0 = z0 + 0.025, bz1 = z1 - 0.025, by0 = y0 + 0.018, by1 = Math.min(y1 - 0.025, y0 + 0.18);
    if (pullDistance < 0) {
      // Front face at x0 (facing West -X)
      grp.add(box(x0, y0 + 0.002, z0 + 0.002, x0 + fThick, y1 - 0.002, z1 - 0.002, frontMat));
      grp.add(box(x0 - 0.020, y1 - 0.055, cz - hw / 2, x0, y1 - 0.038, cz + hw / 2, handleMat));
      const bx1 = x1 - 0.03;
      grp.add(box(x0 + fThick, by0, bz0, bx1, by0 + t, bz1, boxMat));
      grp.add(box(x0 + fThick, by0, bz0, bx1, by1, bz0 + t, boxMat));
      grp.add(box(x0 + fThick, by0, bz1 - t, bx1, by1, bz1, boxMat));
      grp.add(box(bx1 - t, by0, bz0, bx1, by1, bz1, boxMat));
    } else {
      // Front face at x1 (facing East +X into Dining Area!)
      grp.add(box(x1 - fThick, y0 + 0.002, z0 + 0.002, x1, y1 - 0.002, z1 - 0.002, frontMat));
      grp.add(box(x1, y1 - 0.055, cz - hw / 2, x1 + 0.020, y1 - 0.038, cz + hw / 2, handleMat));
      const bx0 = x0 + 0.03;
      grp.add(box(bx0, by0, bz0, x1 - fThick, by0 + t, bz1, boxMat));
      grp.add(box(bx0, by0, bz0, x1 - fThick, by1, bz0 + t, boxMat));
      grp.add(box(bx0, by0, bz1 - t, x1 - fThick, by1, bz1, boxMat));
      grp.add(box(bx0, by0, bz0, bx0 + t, by1, bz1, boxMat));
    }
  }

  if (contentsFn) contentsFn(grp);
  tagInteractive(grp, id);
  parent.add(grp);

  doors.push({
    id, name, room, pivot: grp,
    type: 'drawer',
    slideAxis: pullAxis,
    baseOffset: 0,
    slideDistance: pullDistance,
    currentSlide: 0,
    hint: `Click to pull out / close ${name}`,
    isOpen: false,
    toggle() { this.isOpen = !this.isOpen; },
  });
}

// Generic Lift-Up Hydraulic Flap Door OR Bottom-Hinged Tilt-Down Oven Door
function addFlapDoor(parent, doors, {
  id, name, room,
  hingeX, hingeY, hingeZ,
  rotAxis = 'x',     // 'x' for North-facing (-Z) cabinets; 'z' for West-facing (-X) cabinets
  openAngleDeg = 82,
  buildLeafFn,
}) {
  const pivot = new THREE.Group();
  pivot.position.set(hingeX, hingeY, hingeZ);
  buildLeafFn(pivot);
  tagInteractive(pivot, id);
  parent.add(pivot);

  doors.push({
    id, name, room, pivot,
    type: 'flap',
    rotAxis,
    openRad: THREE.MathUtils.degToRad(openAngleDeg),
    currentRad: 0,
    hint: `Click to open/close ${name}`,
    isOpen: false,
    toggle() { this.isOpen = !this.isOpen; },
  });
}

// ============================================================================
// Main Interactive Millwork Builder
// 1. Fully Covered Sliding-Door TV Console + TV Backing Panel
// 2. Right-of-TV 4-Door Interactive Full-Height Wardrobe/Cabinets
// 3. Complete Interactive L-Shaped Kitchen (Exact SketchUp kuhinja#1/#2/#3)
// 4. Complete Interactive Master Bedroom Walk-In Smoked-Glass Wardrobe (现代衣柜)
// ============================================================================
export function buildInteractiveMillwork(mats, circuits = null) {
  const entries = [];
  const doors = [];

  const regEmissive = (cid, mesh, offMat = null) => { if (circuits && cid) circuits.registerEmissive(cid, mesh, offMat); return mesh; };
  const regVis = (cid, obj) => { if (circuits && cid) circuits.registerVisible(cid, obj); return obj; };
  const regAnchor = (cid, pos, radius = 0.22, label = null) => { if (circuits && cid) circuits.registerAnchor(cid, pos, radius, label); };

  const register = (name, category, room, group) => {
    group.name = name;
    entries.push({ name, category, room, group, isArch: false });
  };

  // ==========================================================================
  // 1. BOOKMATCHED MARBLE TV FEATURE WALL + FULLY COVERED SLIDING-DOOR CONSOLE
  //    (Replaced ALL fluted panels with full-height bookmatched Statuario/Grigio marble!)
  //    - Full-height Marble Feature Wall: X=12.375..12.427, Y=0..2.600, Z=1.516..3.339
  //    - Floating Backlit Marble TV Panel: X=12.312..12.375, Y=0.440..2.460, Z=1.590..3.265
  //    - Floating Console: X=12.008..12.312, Y=0.095..0.368, Z=1.591..3.262
  // ==========================================================================
  {
    const g = new THREE.Group();

    // Full-height bookmatched luxury marble TV feature wall (ZERO fluted panels!)
    g.add(box(12.378, 0.0, 1.516, 12.427, H, 3.339, mats.marbleTvFeature));
    // Recessed matte-black vertical architectural shadow-line framing on North & South edges
    g.add(box(12.368, 0.0, 1.516, 12.382, H, 1.536, mats.matteBlack));
    g.add(box(12.368, 0.0, 3.319, 12.382, H, 3.339, mats.matteBlack));
    // Floating bookmatched marble TV backing slab protruding slightly with warm ambient LED perimeter halo!
    g.add(box(12.312, 0.440, 1.590, 12.366, 2.455, 3.265, mats.marbleTvFeature));
    g.add(box(12.366, 0.460, 1.610, 12.378, 2.435, 3.245, mats.warmLed, false, false));

    // Fully Enclosed Floating TV Console Carcass (Smooth Modern Luxury Charcoal + Sintered Stone Top!)
    const cx0 = 12.008, cx1 = 12.312, cy0 = 0.095, cy1 = 0.368, cz0 = 1.591, cz1 = 3.262;
    const ct = 0.022;
    g.add(box(cx0, cy1 - ct, cz0, cx1, cy1, cz1, mats.sinteredStoneDining)); // Contrasting dark sintered stone top!
    g.add(box(cx0, cy0, cz0, cx1, cy0 + ct, cz1, mats.carpentryCharcoal));   // Bottom slab
    g.add(box(cx1 - ct, cy0, cz0, cx1, cy1, cz1, mats.carpentryCharcoal));   // Back panel
    g.add(box(cx0, cy0, cz0, cx1, cy1, cz0 + ct, mats.carpentryCharcoal));   // North cheek
    g.add(box(cx0, cy0, cz1 - ct, cx1, cy1, cz1, mats.carpentryCharcoal));   // South cheek
    // Interior bay dividers + AV media gear inside (visible when sliding doors open!)
    const bayW = (cz1 - cz0 - ct * 2) / 3;
    g.add(box(cx0 + 0.048, cy0 + ct, cz0 + ct + bayW - 0.009, cx1 - ct, cy1 - ct, cz0 + ct + bayW + 0.009, mats.carpentryCharcoal));
    g.add(box(cx0 + 0.048, cy0 + ct, cz0 + ct + bayW * 2 - 0.009, cx1 - ct, cy1 - ct, cz0 + ct + bayW * 2 + 0.009, mats.carpentryCharcoal));
    // Interior AV equipment (media box, router, console)
    g.add(box(cx0 + 0.07, cy0 + ct, cz0 + 0.14, cx1 - 0.04, cy0 + ct + 0.06, cz0 + 0.44, mats.matteBlack));
    g.add(box(cx0 + 0.08, cy0 + ct, cz0 + 0.72, cx1 - 0.05, cy0 + ct + 0.08, cz0 + 1.04, mats.carpentryCharcoal));
    g.add(box(cx0 + 0.07, cy0 + ct, cz0 + 1.24, cx1 - 0.04, cy0 + ct + 0.055, cz0 + 1.52, mats.carpentryWhite));
    // Dual recessed matte-black top & bottom sliding tracks
    g.add(box(cx0 + 0.004, cy1 - ct - 0.008, cz0 + ct, cx0 + 0.046, cy1 - ct, cz1 - ct, mats.matteBlack));
    g.add(box(cx0 + 0.004, cy0 + ct, cz0 + ct, cx0 + 0.046, cy0 + ct + 0.008, cz1 - ct, mats.matteBlack));
    // Subtle warm under-console LED grazing strip
    g.add(box(cx0 + 0.08, cy0 - 0.012, cz0 + 0.08, cx1 - 0.04, cy0, cz1 - 0.08, mats.warmLed, false, false));

    // 3 Fully-Covering Smooth Flat Sliding Doors (ZERO flutes, ZERO gold!)
    const innerSpan = cz1 - cz0 - ct * 2;
    const doorW = innerSpan / 3 + 0.014;
    const doorY0 = cy0 + ct + 0.006, doorY1 = cy1 - ct - 0.006;

    const sliderSpecs = [
      { id: 'tv_slide_1', name: 'TV Console Sliding Door (Left)',   z0: cz0 + ct,                     xTrack: cx0 + 0.012, slideZ:  innerSpan / 3 - 0.02 },
      { id: 'tv_slide_2', name: 'TV Console Sliding Door (Center)', z0: cz0 + ct + innerSpan / 3 - 0.007, xTrack: cx0 + 0.032, slideZ: -(innerSpan / 3 - 0.02) },
      { id: 'tv_slide_3', name: 'TV Console Sliding Door (Right)',  z0: cz1 - ct - doorW,             xTrack: cx0 + 0.012, slideZ: -(innerSpan / 3 - 0.02) },
    ];

    for (const s of sliderSpecs) {
      const leaf = new THREE.Group();
      leaf.position.set(0, 0, 0);
      // Smooth satin cashmere-greige flat door panel + sleek brushed-gunmetal recessed finger pull!
      leaf.add(box(s.xTrack - 0.009, doorY0, s.z0, s.xTrack + 0.009, doorY1, s.z0 + doorW, mats.carpentryGreige));
      const pz = s.z0 + doorW * 0.5;
      leaf.add(box(s.xTrack - 0.013, doorY0 + 0.055, pz - 0.012, s.xTrack - 0.007, doorY1 - 0.055, pz + 0.012, mats.brushedGunmetal));

      tagInteractive(leaf, s.id);
      g.add(leaf);
      doors.push({
        id: s.id, name: s.name, room: 'Living / Dining', pivot: leaf,
        type: 'drawer',
        slideAxis: 'z',
        baseOffset: 0,
        slideDistance: s.slideZ,
        currentSlide: 0,
        hint: `Click to slide ${s.name}`,
        isOpen: false,
        toggle() { this.isOpen = !this.isOpen; },
      });
    }

    register('Marble TV Feature Wall & Sliding-Door Console', 'Architecture & Millwork', 'Living / Dining', g);
  }

  // ==========================================================================
  // 2. WARDROBE / FULL-HEIGHT 4-DOOR CABINETS ON RIGHT OF TV (INTERACTIVE!)
  //    Shortened cleanly to Y = 2.460 m so the Living Room East L-Box Cove Lighting
  //    flows uniformly and continuously across BOTH the TV wall AND the wardrobe!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const x0 = 12.228, x1 = 12.528, z0 = 3.342, z1 = 5.102;
    const cabH = 2.460; // Flush under the 2,460mm Living Room continuous L-box cove!
    const t = 0.020;

    // Recessed plinth base & clean top shadow reveal meeting the 2,460mm L-box underside
    g.add(box(x0 + 0.04, 0.0, z0, x1, 0.06, z1, mats.carpentryCharcoal));
    g.add(box(x0 + 0.02, cabH - 0.015, z0, x1, cabH, z1, mats.carpentryCharcoal));
    // Hollow cabinet carcass (back, top, bottom, North & South cheeks, center vertical divider)
    g.add(box(x1 - t, 0.06, z0, x1, cabH - 0.015, z1, mats.oakWood));
    g.add(box(x0 + 0.024, 0.06, z0, x1, 0.06 + t, z1, mats.oakWood));
    g.add(box(x0 + 0.024, cabH - 0.015 - t, z0, x1, cabH - 0.015, z1, mats.oakWood));
    g.add(box(x0 + 0.024, 0.06, z0, x1, cabH - 0.015, z0 + t, mats.carpentryTaupe));
    g.add(box(x0 + 0.024, 0.06, z1 - t, x1, cabH - 0.015, z1, mats.carpentryTaupe));
    const midZ = (z0 + z1) / 2;
    g.add(box(x0 + 0.032, 0.06, midZ - 0.01, x1 - t, cabH - 0.015, midZ + 0.01, mats.oakWood));

    // 5 Internal Storage Shelves (in both North & South bays!) + neat storage boxes inside
    for (const sy of [0.46, 0.86, 1.26, 1.66, 2.04]) {
      g.add(box(x0 + 0.036, sy, z0 + t, x1 - t, sy + 0.018, z1 - t, mats.oakWood));
    }
    // Neat folded/boxed items inside the cabinet so opening the doors feels rewarding!
    g.add(box(x0 + 0.06, 0.88, z0 + 0.10, x1 - 0.04, 1.14, z0 + 0.44, mats.carpentryWhite));
    g.add(box(x0 + 0.06, 0.88, z0 + 0.50, x1 - 0.04, 1.12, z0 + 0.78, mats.carpentrySage));
    g.add(box(x0 + 0.06, 1.28, midZ + 0.08, x1 - 0.04, 1.52, midZ + 0.42, mats.travertine));
    g.add(box(x0 + 0.06, 1.68, midZ + 0.46, x1 - 0.04, 1.94, z1 - 0.10, mats.carpentryWhite));

    // 4 Individually Interactive Doors (Y = 0.065..2.445 m, flush beneath continuous L-box cove!)
    const doorW = (z1 - z0) / 4 - 0.004;
    const rtDoorSpecs = [
      { id: 'tv_cab_1', name: 'Right-of-TV Cabinet Door 1', hingeZ: z0 + 0.004,          leafDir:  1, openAngleDeg: -95 },
      { id: 'tv_cab_2', name: 'Right-of-TV Cabinet Door 2', hingeZ: midZ - 0.004,        leafDir: -1, openAngleDeg:  95 },
      { id: 'tv_cab_3', name: 'Right-of-TV Cabinet Door 3', hingeZ: midZ + 0.004,        leafDir:  1, openAngleDeg: -95 },
      { id: 'tv_cab_4', name: 'Right-of-TV Cabinet Door 4', hingeZ: z1 - 0.004,          leafDir: -1, openAngleDeg:  95 },
    ];
    for (const s of rtDoorSpecs) {
      addHingedCabDoor(g, doors, {
        id: s.id, name: s.name, room: 'Living / Dining',
        hingeX: x0 + 0.011, hingeZ: s.hingeZ,
        y0: 0.065, y1: cabH - 0.015, width: doorW, thickness: 0.022,
        axis: 'z', leafDir: s.leafDir, openAngleDeg: s.openAngleDeg,
        doorMat: mats.carpentryGreige, handleMat: mats.brushedGunmetal,
        handlePos: 'mid', mats,
      });
    }

    register('Living Wardrobe / Cabinets (Right of TV)', 'Architecture & Millwork', 'Living / Dining', g);
  }

  // ==========================================================================
  // 3. COMPLETE INTERACTIVE L-SHAPED KITCHEN (Exact SketchUp kuhinja#1/#2/#3!)
  //    Assessed from Interior Designer POV:
  //    - Left narrow bay (X=5.73..6.10): Pull-out Spice & Condiment Rack Drawer
  //    - Under-Sink bay (X=6.10..6.76): Double Hinged Doors (plumbing/bin access!)
  //    - Prep bay (X=6.76..7.26): Hinged Base Cabinet Door w/ shelf
  //    - Under-Hob bay (X=7.26..7.88): 3-Tier Pull-Out Cutlery & Pot/Wok Drawers!
  //    - Right-of-Hob & Corner (X=7.88..8.90): Hinged Base Doors w/ corner shelves
  //    - Upper Dish Rack above Sink (X=6.06..6.72): 2-Tier Hydraulic Lift-Up Flaps!
  //    - Upper Hood Cabinet above Hob (X=7.26..7.88): Hydraulic Lift-Up Flap + Slim Hood!
  //    - Upper Side & Corner Cabinets: Hinged Upper Doors w/ shelves
  //    - Tall Oven Tower (kuhinja#1): 2 Pull-Out Baking Drawers + Tilt-Down Oven Door + 2 Hinged Pantry Doors
  //    - Above-Fridge Overhead (kuhinja#3): Hydraulic Top-Hinged Lift-Up Flap!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const lowerSage = mats.kitchenSageLower;   // Muted sage/olive green for ALL lower base, under-oven & peninsula cabinets!
    const upperBeige = mats.kitchenBeigeUpper; // Warm sandy cashmere-beige for ALL upper, above-oven & above-fridge cabinets!
    const oak = lowerSage;
    const white = mats.carpentryWhite;
    const chrome = mats.brushedSteel;
    const handleDark = mats.matteBlack;
    const carcass = mats.carpentryTaupe;
    const t = 0.018;

    // --- A) MAIN SOUTH BASE CABINET CARCASS (X=5.73..8.90, Z=8.24..8.848, Y=0.08..0.88) ---
    g.add(box(5.73, 0.0, 8.30, 8.90, 0.08, 8.848, mats.carpentryCharcoal)); // Plinth toe-kick
    g.add(box(5.73, 0.08, 8.26, 8.90, 0.08 + t, 8.848, carcass));           // Bottom floor
    g.add(box(5.73, 0.08, 8.848 - t, 8.90, 0.88, 8.848, carcass));          // Back wall
    g.add(box(5.73, 0.08, 8.26, 5.73 + t, 0.88, 8.848, lowerSage));         // West end panel (Sage Green!)
    g.add(box(8.90 - t, 0.08, 7.919, 8.90, 0.88, 8.848, lowerSage));        // East end panel (Sage Green!)
    // L-return base carcass (X=8.28..8.90, Z=7.919..8.26)
    g.add(box(8.34, 0.0, 7.919, 8.90, 0.08, 8.30, mats.carpentryCharcoal));
    g.add(box(8.29, 0.08, 7.919, 8.90, 0.08 + t, 8.26, carcass));
    // Internal bay partitions & shelves inside base cabinets
    for (const px of [6.10, 6.76, 7.26, 7.88, 8.29]) {
      g.add(box(px - 0.009, 0.08 + t, 8.27, px + 0.009, 0.87, 8.83, carcass));
    }
    // Mid shelves inside hinged bays (prep bay & corner bay)
    g.add(box(6.77, 0.48, 8.29, 7.25, 0.50, 8.83, white));
    g.add(box(7.89, 0.48, 8.29, 8.88, 0.50, 8.83, white));
    g.add(box(8.30, 0.48, 7.94, 8.88, 0.50, 8.29, white));
    // Under-sink plumbing pipe + pull-out trash bin hint inside under-sink bay (X=6.10..6.76)
    g.add(cyl(0.025, 0.025, 0.42, 6.32, 0.55, 8.66, mats.brushedSteel, 12));
    g.add(box(6.44, 0.10, 8.36, 6.70, 0.44, 8.66, mats.carpentryCharcoal));

    // Honed White Quartz Countertop (cut around Sink X=5.88..6.65)
    g.add(box(5.72, 0.88, 8.22, 5.90, 0.915, 8.848, mats.quartz));
    g.add(box(6.66, 0.88, 8.22, 8.90, 0.915, 8.848, mats.quartz));
    g.add(box(5.90, 0.88, 8.22, 6.66, 0.915, 8.32, mats.quartz));
    g.add(box(5.90, 0.88, 8.75, 6.66, 0.915, 8.848, mats.quartz));
    g.add(box(8.26, 0.88, 7.919, 8.90, 0.915, 8.22, mats.quartz)); // L-return quartz

    // Undermount Stainless Sink + Drainer + Gooseneck Tap (exact SketchUp ETUZ546DGH: X=5.88..6.67, Z=8.32..8.75)
    g.add(box(5.90, 0.72, 8.32, 6.36, 0.918, 8.75, chrome));
    g.add(box(5.93, 0.74, 8.35, 6.33, 0.920, 8.72, mats.carpentryCharcoal)); // Basin recess
    g.add(box(6.36, 0.905, 8.34, 6.66, 0.922, 8.73, chrome));                // Ribbed drainer board
    g.add(cyl(0.015, 0.020, 0.30, 6.13, 1.06, 8.79, chrome, 12));            // Gooseneck faucet
    g.add(box(6.115, 1.19, 8.62, 6.145, 1.215, 8.80, chrome));

    // 4-Burner Glass Induction/Gas Hob (exact SketchUp pcn#1: X=7.27..7.87, Z=8.27..8.83)
    g.add(box(7.27, 0.912, 8.28, 7.87, 0.932, 8.81, mats.tvScreen));
    for (const [bx, bz] of [[7.42, 8.43], [7.72, 8.43], [7.42, 8.66], [7.72, 8.66]]) {
      g.add(cyl(0.075, 0.075, 0.008, bx, 0.936, bz, chrome, 20));
    }

    // Matching Cohesive Sintered Stone Backsplash (same sintered stone slab as Kitchen Counter & Peninsula — rises cleanly to 1.66m under cooker hood!)
    g.add(box(5.73, 0.915, 8.835, 8.90, 1.45, 8.848, mats.sinteredStoneKitchen, false, true));
    g.add(box(7.26, 1.45, 8.835, 7.88, 1.66, 8.848, mats.sinteredStoneKitchen, false, true));

    // --- INTERACTIVE BASE CABINET DOORS & DRAWERS ---
    // 1. Pull-Out Spice & Oil Rack Drawer (X=5.73..6.10)
    addPullOutDrawer(g, doors, {
      id: 'kit_spice_rack', name: 'Kitchen Pull-Out Spice Rack', room: 'Kitchen',
      x0: 5.73, y0: 0.085, z0: 8.24, x1: 6.095, y1: 0.875, z1: 8.82,
      pullAxis: 'z', pullDistance: -0.46,
      frontMat: oak, boxMat: chrome, handleMat: handleDark,
      contentsFn: (dg) => {
        dg.add(box(5.77, 0.44, 8.28, 6.05, 0.46, 8.76, chrome)); // Upper wire shelf
        dg.add(cyl(0.032, 0.032, 0.18, 5.88, 0.55, 8.44, mats.cushionTerracotta, 12));
        dg.add(cyl(0.030, 0.030, 0.16, 5.96, 0.54, 8.58, mats.cushionOlive, 12));
        dg.add(cyl(0.035, 0.035, 0.22, 5.90, 0.22, 8.46, mats.brushedBrass, 12));
      },
    });

    // 2. Under-Sink Double Hinged Doors (X=6.10..6.76 — hinged for plumbing/bin access!)
    addHingedCabDoor(g, doors, {
      id: 'kit_sink_l', name: 'Under-Sink Cabinet (Left)', room: 'Kitchen',
      hingeX: 6.104, hingeZ: 8.25, y0: 0.085, y1: 0.875, width: 0.324,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: oak, handleMat: handleDark, handlePos: 'high', mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'kit_sink_r', name: 'Under-Sink Cabinet (Right)', room: 'Kitchen',
      hingeX: 6.756, hingeZ: 8.25, y0: 0.085, y1: 0.875, width: 0.324,
      axis: 'x', leafDir: -1, openAngleDeg: -95,
      doorMat: oak, handleMat: handleDark, handlePos: 'high', mats,
    });

    // 3. Prep Base Cabinet Hinged Door (X=6.76..7.26)
    addHingedCabDoor(g, doors, {
      id: 'kit_prep_door', name: 'Kitchen Prep Base Cabinet', room: 'Kitchen',
      hingeX: 6.764, hingeZ: 8.25, y0: 0.085, y1: 0.875, width: 0.492,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: oak, handleMat: handleDark, handlePos: 'high', mats,
    });

    // 4. Under-Hob 3-Tier Pull-Out Drawers (X=7.26..7.88 — Top Cutlery, Mid Utensils, Deep Bottom Pot/Wok Drawer!)
    addPullOutDrawer(g, doors, {
      id: 'kit_hob_drw1', name: 'Cutlery Drawer (Top)', room: 'Kitchen',
      x0: 7.262, y0: 0.69, z0: 8.24, x1: 7.878, y1: 0.875, z1: 8.82,
      pullAxis: 'z', pullDistance: -0.42, frontMat: oak, boxMat: white, handleMat: handleDark,
      contentsFn: (dg) => {
        for (let sx = 7.36; sx <= 7.76; sx += 0.12) dg.add(box(sx, 0.71, 8.28, sx + 0.012, 0.77, 8.76, carcass));
      },
    });
    addPullOutDrawer(g, doors, {
      id: 'kit_hob_drw2', name: 'Utensil & Plate Drawer (Mid)', room: 'Kitchen',
      x0: 7.262, y0: 0.42, z0: 8.24, x1: 7.878, y1: 0.686, z1: 8.82,
      pullAxis: 'z', pullDistance: -0.44, frontMat: oak, boxMat: white, handleMat: handleDark,
      contentsFn: (dg) => {
        dg.add(cyl(0.11, 0.11, 0.09, 7.46, 0.48, 8.54, mats.ceramicWhite, 18));
        dg.add(cyl(0.09, 0.09, 0.08, 7.70, 0.47, 8.54, mats.ceramicWhite, 18));
      },
    });
    addPullOutDrawer(g, doors, {
      id: 'kit_hob_drw3', name: 'Deep Pot & Wok Drawer (Bottom)', room: 'Kitchen',
      x0: 7.262, y0: 0.085, z0: 8.24, x1: 7.878, y1: 0.416, z1: 8.82,
      pullAxis: 'z', pullDistance: -0.46, frontMat: oak, boxMat: white, handleMat: handleDark,
      contentsFn: (dg) => {
        dg.add(cyl(0.14, 0.13, 0.14, 7.52, 0.18, 8.55, mats.carpentryCharcoal, 20));
        dg.add(cyl(0.10, 0.10, 0.12, 7.74, 0.17, 8.52, chrome, 18));
      },
    });

    // 5. Right-of-Hob & Corner Return Base Hinged Doors (X=7.88..8.29 & L-return Z=7.92..8.25)
    addHingedCabDoor(g, doors, {
      id: 'kit_corner_n', name: 'Kitchen Corner Base Cabinet', room: 'Kitchen',
      hingeX: 7.884, hingeZ: 8.25, y0: 0.085, y1: 0.875, width: 0.402,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: oak, handleMat: handleDark, handlePos: 'high', mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'kit_corner_w', name: 'Kitchen Return Base Door', room: 'Kitchen',
      hingeX: 8.29, hingeZ: 7.922, y0: 0.085, y1: 0.875, width: 0.324,
      axis: 'z', leafDir: 1, openAngleDeg: -95,
      doorMat: oak, handleMat: handleDark, handlePos: 'high', mats,
    });

    // --- B) UPPER OVERHEAD KITCHEN CABINETS (X=5.73..8.90, Z=8.53..8.848, Y=1.45..2.60) — Warm Cashmere-Beige! ---
    g.add(box(5.73, 1.45, 8.545, 7.26, 1.45 + t, 8.848, upperBeige));       // Left-mid bottom
    g.add(box(7.88, 1.45, 8.545, 8.90, 1.45 + t, 8.848, upperBeige));       // Right bottom
    g.add(box(7.26, 1.66, 8.545, 7.88, 1.68, 8.848, handleDark));           // Sleek matte-black slim cooker hood above hob!
    g.add(box(5.73, 2.60 - t, 8.545, 8.90, 2.60, 8.848, upperBeige));       // Top ceiling deck
    g.add(box(5.73, 1.45, 8.848 - t, 8.90, 2.60, 8.848, white));            // Back
    g.add(box(5.73, 1.45, 8.545, 5.73 + t, 2.60, 8.848, upperBeige));       // West cheek (Warm Beige!)
    // Upper L-return (X=8.58..8.90, Z=7.919..8.55)
    g.add(box(8.59, 1.45, 7.919, 8.90, 1.45 + t, 8.55, upperBeige));
    g.add(box(8.59, 2.60 - t, 7.919, 8.90, 2.60, 8.55, upperBeige));
    // Upper dividers & shelves (including stainless dish-drying rack above sink!)
    for (const px of [6.06, 6.72, 7.26, 7.88, 8.59]) {
      g.add(box(px - 0.008, 1.46, 8.55, px + 0.008, 2.59, 8.83, white));
    }
    for (const sy of [1.85, 2.22]) {
      g.add(box(5.75, sy, 8.56, 6.05, sy + 0.016, 8.83, white));
      g.add(box(6.73, sy, 8.56, 7.25, sy + 0.016, 8.83, white));
      g.add(box(7.89, sy, 8.56, 8.88, sy + 0.016, 8.83, white));
      g.add(box(8.60, sy, 7.93, 8.88, sy + 0.016, 8.55, white));
    }
    // Dish-drying rack rods above sink (X=6.07..6.71)
    g.add(box(6.07, 1.62, 8.58, 6.71, 1.635, 8.82, chrome));
    g.add(box(6.07, 1.98, 8.58, 6.71, 1.995, 8.82, chrome));
    // Continuous Warm 3000K Under-Cabinet LED Strip + Downward Grazing Wash onto Sintered Stone Backsplash (Photo Reference!)
    // Slim recessed aluminium channel + glowing warm LED diffuser across Sink, Prep, Hood, Right & East L-Return!
    g.add(box(5.75, 1.442, 8.802, 7.25, 1.452, 8.832, mats.matteBlack, false, false));
    regEmissive('kitchen_backsplash', g.add(box(5.76, 1.438, 8.806, 7.24, 1.448, 8.828, mats.warmLed, false, false)).children.slice(-1)[0]);
    g.add(box(7.27, 1.652, 8.802, 7.87, 1.662, 8.832, mats.matteBlack, false, false)); // Under-hood recessed LED channel
    regEmissive('kitchen_backsplash', g.add(box(7.28, 1.648, 8.806, 7.86, 1.658, 8.828, mats.warmLed, false, false)).children.slice(-1)[0]);
    g.add(box(7.89, 1.442, 8.802, 8.88, 1.452, 8.832, mats.matteBlack, false, false));
    regEmissive('kitchen_backsplash', g.add(box(7.90, 1.438, 8.806, 8.87, 1.448, 8.828, mats.warmLed, false, false)).children.slice(-1)[0]);
    regEmissive('kitchen_backsplash', g.add(box(8.855, 1.438, 7.93, 8.878, 1.448, 8.81, mats.warmLed, false, false)).children.slice(-1)[0]);

    // Soft Realistic Warm Downward Grazing Wash Gradient shining across the Kitchen Backsplash (Matches Reference Photo!)
    const bWashCanvas = document.createElement('canvas');
    bWashCanvas.width = 64;
    bWashCanvas.height = 128;
    const bctx = bWashCanvas.getContext('2d');
    const bGrad = bctx.createLinearGradient(0, 0, 0, 128);
    bGrad.addColorStop(0.0, 'rgba(255, 226, 166, 0.78)');
    bGrad.addColorStop(0.22, 'rgba(255, 210, 138, 0.44)');
    bGrad.addColorStop(0.58, 'rgba(255, 198, 118, 0.14)');
    bGrad.addColorStop(1.0, 'rgba(255, 190, 110, 0.0)');
    bctx.fillStyle = bGrad;
    bctx.fillRect(0, 0, 64, 128);
    const bWashTex = new THREE.CanvasTexture(bWashCanvas);
    bWashTex.colorSpace = THREE.SRGBColorSpace;
    const bWashMat = new THREE.MeshBasicMaterial({
      map: bWashTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      clippingPlanes: mats.sinteredStoneKitchen.clippingPlanes,
    });
    const addBacksplashWash = (x0, x1, yTop, yBot, zPos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, yTop - yBot), bWashMat);
      m.position.set((x0 + x1) / 2, (yTop + yBot) / 2, zPos);
      g.add(m);
      regVis('kitchen_backsplash', m);
    };
    addBacksplashWash(5.75, 7.26, 1.445, 0.925, 8.831); // Left + Sink + Prep backsplash wash
    addBacksplashWash(7.26, 7.88, 1.652, 0.935, 8.831); // Induction Hob backsplash wash
    addBacksplashWash(7.88, 8.88, 1.445, 0.925, 8.831); // Right counter backsplash wash
    regAnchor('kitchen_backsplash', [6.45, 1.38, 8.80], 0.24, 'Kitchen Backsplash LED');
    regAnchor('kitchen_backsplash', [7.56, 1.54, 8.80], 0.24);
    regAnchor('kitchen_backsplash', [8.38, 1.38, 8.80], 0.22);

    // --- INTERACTIVE UPPER CABINET DOORS (ALL Warm Cashmere-Beige!) ---
    addHingedCabDoor(g, doors, {
      id: 'kit_up_1', name: 'Upper Cabinet (Far Left)', room: 'Kitchen',
      hingeX: 5.734, hingeZ: 8.535, y0: 1.452, y1: 2.595, width: 0.322,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: upperBeige, handleMat: handleDark, handlePos: 'low', mats,
    });
    addFlapDoor(g, doors, {
      id: 'kit_up_dish_low', name: 'Dish Rack Lift-Up Door (Lower)', room: 'Kitchen',
      hingeX: 6.39, hingeY: 1.85, hingeZ: 8.535, rotAxis: 'x', openAngleDeg: 84,
      buildLeafFn: (p) => {
        p.add(box(-0.326, -0.396, -0.011, 0.326, -0.002, 0.011, upperBeige));
        p.add(box(-0.12, -0.37, -0.028, 0.12, -0.352, -0.011, handleDark));
      },
    });
    addFlapDoor(g, doors, {
      id: 'kit_up_dish_top', name: 'Dish Rack Lift-Up Door (Upper)', room: 'Kitchen',
      hingeX: 6.39, hingeY: 2.595, hingeZ: 8.535, rotAxis: 'x', openAngleDeg: 80,
      buildLeafFn: (p) => {
        p.add(box(-0.326, -0.74, -0.011, 0.326, -0.002, 0.011, upperBeige));
        p.add(box(-0.12, -0.71, -0.028, 0.12, -0.692, -0.011, handleDark));
      },
    });
    addHingedCabDoor(g, doors, {
      id: 'kit_up_3', name: 'Upper Cabinet (Center)', room: 'Kitchen',
      hingeX: 7.256, hingeZ: 8.535, y0: 1.452, y1: 2.595, width: 0.532,
      axis: 'x', leafDir: -1, openAngleDeg: -95,
      doorMat: upperBeige, handleMat: handleDark, handlePos: 'low', mats,
    });
    addFlapDoor(g, doors, {
      id: 'kit_up_hood', name: 'Cooker Hood Lift-Up Cabinet', room: 'Kitchen',
      hingeX: 7.57, hingeY: 2.595, hingeZ: 8.535, rotAxis: 'x', openAngleDeg: 80,
      buildLeafFn: (p) => {
        p.add(box(-0.306, -0.91, -0.011, 0.306, -0.002, 0.011, upperBeige));
        p.add(box(-0.12, -0.88, -0.028, 0.12, -0.862, -0.011, handleDark));
      },
    });
    addHingedCabDoor(g, doors, {
      id: 'kit_up_5', name: 'Upper Cabinet (Right)', room: 'Kitchen',
      hingeX: 7.884, hingeZ: 8.535, y0: 1.452, y1: 2.595, width: 0.70,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: upperBeige, handleMat: handleDark, handlePos: 'low', mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'kit_up_ret', name: 'Upper Return Cabinet (East)', room: 'Kitchen',
      hingeX: 8.58, hingeZ: 7.922, y0: 1.452, y1: 2.595, width: 0.608,
      axis: 'z', leafDir: 1, openAngleDeg: -95,
      doorMat: upperBeige, handleMat: handleDark, handlePos: 'low', mats,
    });

    // --- C) TALL BUILT-IN OVEN TOWER (Two-Tone Split: Muted Sage Green UNDER Oven + Warm Beige ABOVE Oven!) ---
    g.add(box(8.32, 0.0, 7.28, 8.90, 0.08, 7.92, mats.carpentryCharcoal));
    g.add(box(8.29, 0.08, 7.28, 8.90, 0.08 + t, 7.92, lowerSage));
    g.add(box(8.29, 2.60 - t, 7.28, 8.90, 2.60, 7.92, upperBeige));
    g.add(box(8.90 - t, 0.08, 7.28, 8.90, 2.60, 7.92, carcass));
    // Two-tone aligned North & South side cheeks: Lower Sage (Y=0.08..0.88) + Upper Beige (Y=0.88..2.60)!
    g.add(box(8.29, 0.08, 7.28, 8.90, 0.88, 7.28 + t, lowerSage));
    g.add(box(8.29, 0.88, 7.28, 8.90, 2.60, 7.28 + t, upperBeige));
    g.add(box(8.29, 0.08, 7.92 - t, 8.90, 0.88, 7.92, lowerSage));
    g.add(box(8.29, 0.88, 7.92 - t, 8.90, 2.60, 7.92, upperBeige));
    // Oven shelf & upper pantry shelves
    g.add(box(8.29, 0.86, 7.30, 8.88, 0.88, 7.90, carcass));
    g.add(box(8.29, 1.48, 7.30, 8.88, 1.50, 7.90, carcass));
    g.add(box(8.29, 2.04, 7.30, 8.88, 2.06, 7.90, carcass));
    // Built-in Oven Cavity & Wire Rack (Y=0.88..1.48)
    g.add(box(8.30, 0.88, 7.31, 8.88, 1.47, 7.89, mats.carpentryCharcoal));
    g.add(box(8.32, 1.12, 7.34, 8.84, 1.135, 7.86, chrome)); // Interior oven rack

    // 2 Lower Baking/Pot Pull-Out Drawers UNDER Oven — Muted Sage Green!
    addPullOutDrawer(g, doors, {
      id: 'kit_tower_drw1', name: 'Oven Tower Drawer (Upper)', room: 'Kitchen',
      x0: 8.268, y0: 0.47, z0: 7.284, x1: 8.88, y1: 0.858, z1: 7.914,
      pullAxis: 'x', pullDistance: -0.44, frontMat: lowerSage, boxMat: white, handleMat: handleDark,
    });
    addPullOutDrawer(g, doors, {
      id: 'kit_tower_drw2', name: 'Oven Tower Drawer (Lower)', room: 'Kitchen',
      x0: 8.268, y0: 0.085, z0: 7.284, x1: 8.88, y1: 0.466, z1: 7.914,
      pullAxis: 'x', pullDistance: -0.44, frontMat: lowerSage, boxMat: white, handleMat: handleDark,
    });
    // Interactive Bottom-Hinged Built-in Oven Door (tilts cleanly down 76°!)
    addFlapDoor(g, doors, {
      id: 'kit_oven_door', name: 'Built-In Oven Door', room: 'Kitchen',
      hingeX: 8.28, hingeY: 0.89, hingeZ: 7.60, rotAxis: 'z', openAngleDeg: 76,
      buildLeafFn: (p) => {
        p.add(box(-0.014, 0, -0.295, 0.014, 0.57, 0.295, mats.tvScreen));
        p.add(box(-0.018, 0.48, -0.295, 0.016, 0.57, 0.295, mats.carpentryCharcoal));
        p.add(box(-0.044, 0.43, -0.24, -0.016, 0.455, 0.24, chrome));
      },
    });
    // 2 Upper Lift-Up / Pantry Doors ABOVE Oven — Warm Cashmere-Beige!
    addFlapDoor(g, doors, {
      id: 'kit_tower_up1', name: 'Oven Tower Mid Pantry Lift-Up', room: 'Kitchen',
      hingeX: 8.28, hingeY: 2.04, hingeZ: 7.60, rotAxis: 'z', openAngleDeg: -82,
      buildLeafFn: (p) => {
        p.add(box(-0.011, -0.54, -0.312, 0.011, -0.002, 0.312, upperBeige));
        p.add(box(-0.030, -0.51, -0.13, -0.011, -0.492, 0.13, handleDark));
      },
    });
    addFlapDoor(g, doors, {
      id: 'kit_tower_up2', name: 'Oven Tower Top Storage Lift-Up', room: 'Kitchen',
      hingeX: 8.28, hingeY: 2.595, hingeZ: 7.60, rotAxis: 'z', openAngleDeg: -78,
      buildLeafFn: (p) => {
        p.add(box(-0.011, -0.535, -0.312, 0.011, -0.002, 0.312, upperBeige));
        p.add(box(-0.030, -0.505, -0.13, -0.011, -0.487, 0.13, handleDark));
      },
    });

    // --- D) OVERHEAD CABINET ABOVE FRIDGE (kuhinja#3: X=8.28..8.90, Z=6.402..7.279, Y=2.037..2.60) — Warm Cashmere-Beige! ---
    g.add(box(8.29, 2.037, 6.402, 8.90, 2.037 + t, 7.279, upperBeige));
    g.add(box(8.29, 2.60 - t, 6.402, 8.90, 2.60, 7.279, upperBeige));
    g.add(box(8.90 - t, 2.037, 6.402, 8.90, 2.60, 7.279, carcass));
    g.add(box(8.29, 2.037, 6.402, 8.90, 2.60, 6.402 + t, upperBeige));
    g.add(box(8.29, 2.037, 7.279 - t, 8.90, 2.60, 7.279, upperBeige));
    // Hydraulic Top-Hinged Lift-Up Door ABOVE Fridge — Warm Cashmere-Beige!
    addFlapDoor(g, doors, {
      id: 'kit_fridge_up', name: 'Above-Fridge Lift-Up Cabinet', room: 'Kitchen',
      hingeX: 8.285, hingeY: 2.595, hingeZ: 6.84, rotAxis: 'z', openAngleDeg: -80,
      buildLeafFn: (p) => {
        p.add(box(-0.011, -0.555, -0.434, 0.011, -0.002, 0.434, upperBeige));
        p.add(box(-0.030, -0.52, -0.17, -0.011, -0.502, 0.17, handleDark));
      },
    });

    register('Interactive Kitchen Cabinetry & Oven', 'Kitchen Cabinetry', 'Kitchen', g);
  }

  // ==========================================================================
  // 4. MASTER BEDROOM CONNECTED WALK-IN SLIDING WARDROBE + INTEGRATED DARK VANITY
  //    Continuous Monolithic Footprint: X = 0.309..2.340, Z = 2.755..4.701, Y = 0..2.600
  //    - Seamlessly CONNECTED top cap & bottom plinth through the South-West corner (zero disconnected gap!)
  //    - ALL 4 Smoked-Glass Doors converted to smooth Dual-Track SLIDING Doors (zero swing clash!)
  //    - A) HUSBAND'S SIDE (Bed-Facing North Wing, X=0.309..1.555): Double-tier shirts/trousers + lower drawers
  //    - B) WIFE'S SIDE (Inside Walk-In Boutique, X=0.309..2.033, Z=3.361..4.701):
  //         * West Backlit Handbag Display Tower + Glass-Top Velvet Jewelry Drawer + Lower Linen Drawers
  //         * South-West Connected Corner Full-Length Dress & Gown Bay + Shoe Shelf
  //         * South-East Everyday Blouses, Folded Knitwear Shelves & 3 Built-In Drawers
  //    - C) INTEGRATED DARK VANITY TABLE (X=1.555..2.340, Z=2.795..3.361): Same dark charcoal carpentry,
  //         full-height continuous back & top LED pelmet, interactive deep Hair-Dryer & Cosmetics Drawer!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const dark = mats.carpentryCharcoal;
    const black = mats.matteBlack;
    const warmBack = mats.walnutWood;
    const brass = mats.brushedBrass;
    const chrome = mats.brushedSteel;
    const t = 0.022;

    // Helper: Smoked-Glass Charcoal-Framed Sliding Door Panel (Photo 2 Tinted Luxury Glass!)
    const addSmokedSlidingDoor = ({ id, name, closedX0, width, zCenter, slideDistX, handleSide = 'left' }) => {
      const leaf = new THREE.Group();
      leaf.position.set(closedX0, 0, zCenter);
      const y0 = 0.072, y1 = 2.562, f = 0.036, thick = 0.022;
      const smokedGlass = mats.tintedWardrobeGlass;
      leaf.add(box(0, y0, -thick / 2, width, y0 + f, thick / 2, dark));
      leaf.add(box(0, y1 - f, -thick / 2, width, y1, thick / 2, dark));
      leaf.add(box(0, y0, -thick / 2, f, y1, thick / 2, dark));
      leaf.add(box(width - f, y0, -thick / 2, width, y1, thick / 2, dark));
      leaf.add(box(f, y0 + f, -0.004, width - f, y1 - f, 0.004, smokedGlass, false, false));
      // Sleek recessed vertical brushed-gunmetal finger pull handle (ZERO gold!)
      const hx = handleSide === 'left' ? 0.022 : width - 0.040;
      leaf.add(box(hx, 0.96, -thick / 2 - 0.010, hx + 0.018, 1.48, thick / 2 + 0.010, mats.brushedGunmetal));

      tagInteractive(leaf, id);
      g.add(leaf);
      doors.push({
        id, name, room: 'Main Bedroom',
        pivot: leaf,
        type: 'sliding',
        baseX: closedX0,
        slideDistanceX: slideDistX,
        isOpen: false,
        currentSlide: 0,
        hint: `Click to slide open / close ${name}`,
        toggle() { this.isOpen = !this.isOpen; },
      });
    };

    const shirtCols = [mats.bedLinenWhite, mats.carpentryTaupe, mats.carpentrySage, mats.bedDuvetWarmGrey, mats.cushionTerracotta];

    // ------------------------------------------------------------------------
    // A) HUSBAND'S WARDROBE — Bed-Facing North Wing (X=0.309..1.555, Z=2.755..3.361)
    // ------------------------------------------------------------------------
    g.add(box(0.309, 0.0, 2.755, 1.555, 0.06, 3.361, dark));              // Plinth
    g.add(box(0.309, 2.575, 2.755, 1.555, H, 3.361, dark));               // Top ceiling cap
    g.add(box(0.309, 0.06, 3.361 - t, 1.555, 2.575, 3.361, dark));        // Continuous dark back wall
    g.add(box(0.309, 0.06, 3.361 - t - 0.006, 1.555, 2.575, 3.361 - t, warmBack)); // Warm walnut inner liner
    g.add(box(0.309, 0.06, 2.755, 0.309 + t, 2.575, 3.361, dark));        // West end gable
    g.add(box(1.555 - t, 0.06, 2.755, 1.555, 2.575, 3.361, dark));        // East shared cheek w/ Vanity!
    g.add(box(0.922, 0.06, 2.82, 0.942, 2.575, 3.34, warmBack));          // Center divider
    // Dual matte-black sliding tracks (top & bottom at Z=2.755..2.815)
    g.add(box(0.331, 0.06, 2.758, 1.533, 0.074, 2.814, black));
    g.add(box(0.331, 2.560, 2.758, 1.533, 2.576, 2.814, black));

    // Husband's Organized Interior:
    // Left Bay (X=0.33..0.92): Top luggage shelf + Double-tier hanging (work shirts upper, trousers/shorts lower!)
    g.add(box(0.33, 2.10, 2.83, 1.53, 2.12, 3.34, warmBack));
    g.add(cyl(0.012, 0.012, 0.58, 0.625, 1.96, 3.09, brass, 12, 0, Math.PI / 2)); // Upper shirt rod
    g.add(cyl(0.012, 0.012, 0.58, 0.625, 1.04, 3.09, brass, 12, 0, Math.PI / 2)); // Lower trouser rod
    for (let i = 0; i < 5; i++) {
      g.add(box(0.40 + i * 0.095, 1.24, 2.91, 0.46 + i * 0.095, 1.92, 3.26, shirtCols[i % shirtCols.length]));
      g.add(box(0.42 + i * 0.095, 0.36, 2.93, 0.47 + i * 0.095, 1.01, 3.24, dark));
    }
    // Right Bay (X=0.94..1.53): Upper jackets/polos + 2 folded shelves + 2 built-in lower drawers!
    g.add(cyl(0.012, 0.012, 0.57, 1.235, 1.96, 3.09, brass, 12, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      g.add(box(1.02 + i * 0.105, 1.18, 2.91, 1.09 + i * 0.105, 1.92, 3.26, shirtCols[(i + 2) % shirtCols.length]));
    }
    for (const sy of [0.58, 0.84, 1.10]) g.add(box(0.942, sy, 2.84, 1.533, sy + 0.018, 3.34, warmBack));
    // Neat folded tees & dark built-in drawers at base of Right Bay
    g.add(box(1.00, 0.86, 2.92, 1.24, 0.98, 3.22, mats.bedLinenWhite));
    g.add(box(1.28, 0.86, 2.92, 1.48, 0.96, 3.22, mats.carpentrySage));
    g.add(box(0.95, 0.08, 2.85, 1.525, 0.31, 3.32, dark));
    g.add(box(0.95, 0.33, 2.85, 1.525, 0.56, 3.32, dark));
    g.add(box(1.16, 0.43, 2.84, 1.32, 0.45, 2.855, brass));
    g.add(box(1.16, 0.18, 2.84, 1.32, 0.20, 2.855, brass));
    // Warm recessed luxury interior LED channels (top horizontal + full-height vertical strips behind tinted glass — Photo 2!)
    g.add(box(0.34, 2.085, 2.86, 1.52, 2.10, 2.890, mats.warmLed, false, false));
    g.add(box(0.34, 2.548, 2.86, 1.52, 2.566, 2.890, mats.warmLed, false, false));
    for (const vx of [0.335, 0.910, 0.946, 1.522]) {
      g.add(box(vx, 0.12, 2.845, vx + 0.012, 2.54, 2.862, mats.warmLed, false, false));
    }

    // 2 Interactive Smoked-Glass SLIDING Doors on Husband's Wing (Bed-Facing!)
    addSmokedSlidingDoor({
      id: 'mbr_ward_n1', name: "Husband's Wardrobe Sliding Door (Left)",
      closedX0: 0.331, width: 0.618, zCenter: 2.770, slideDistX: 0.584, handleSide: 'left',
    });
    addSmokedSlidingDoor({
      id: 'mbr_ward_n2', name: "Husband's Wardrobe Sliding Door (Right)",
      closedX0: 0.915, width: 0.618, zCenter: 2.800, slideDistX: -0.584, handleSide: 'right',
    });

    // ------------------------------------------------------------------------
    // B) WIFE'S WALK-IN WARDROBE — REVERTED PROPORTIONS + SEAMLESS CURVED CORNER W/ CURVED HANGING ROD!
    //    1. West Backlit Glass Display Tower (X=0.309..0.869, Z=3.361..3.780): 5 illuminated glass shelves
    //    2. Exposed Curved Corner Hanging Bay (X=0.309..1.115, Z=3.780..4.701):
    //       - Connects TOP cap & BOTTOM plinth seamlessly via smooth tangent concave curve (zero corner gap!)
    //       - Real 3D curved brushed-brass hanging rod inside w/ garments hung along the curve (zero wasted space!)
    //    3. South Wing (X=1.115..2.033, Z=4.095..4.701): 2 Dual-Track Smoked-Glass SLIDING Doors!
    // ------------------------------------------------------------------------
    // Helper: Extruded Curved Corner Slab bridging West Display Tower (0.869, 3.780) -> South Wing (1.115, 4.135)!
    const makeCurvedCornerSlab = (y0, y1, mat, inset = 0) => {
      const sh = new THREE.Shape();
      const xW = 0.309 + inset;
      const zN = 3.780;
      const xMid = 0.869;
      const xE = 1.115;
      const zMid = 4.135;
      const zS = 4.701 - inset;
      // Map world (X, Z) -> shape (X, -Z) so rotateX(-PI/2) places it at exact world (X, y0..y1, Z)!
      sh.moveTo(xW, -zN);
      sh.lineTo(xMid, -zN);
      sh.quadraticCurveTo(xMid, -zMid, xE, -zMid); // Smooth G1-tangent concave curve connecting top & bottom!
      sh.lineTo(xE, -zS);
      sh.lineTo(xW, -zS);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y0;
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // --- 1. West Backlit Glass Display Tower (X=0.309..0.869, Z=3.361..3.780) ---
    g.add(box(0.309, 0.0, 3.361, 0.869, 0.06, 3.780, dark));              // West plinth
    g.add(box(0.309, 2.575, 3.361, 0.869, H, 3.780, dark));               // West top cap
    g.add(box(0.309, 0.06, 3.361, 0.309 + t, 2.575, 4.701, warmBack));    // Continuous West back wall
    g.add(box(0.309, 0.06, 3.760, 0.869, 2.575, 3.782, dark));            // Divider into Curved Corner bay
    // 5 Backlit Tempered-Glass Display Shelves (exact SketchUp heights: 0.37, 0.82, 1.27, 1.72, 2.17 m!)
    for (const sy of [0.37, 0.82, 1.27, 1.72, 2.17]) {
      g.add(box(0.33, sy, 3.365, 0.865, sy + 0.022, 3.758, dark));
      g.add(box(0.35, sy + 0.006, 3.385, 0.845, sy + 0.018, 3.74, mats.windowGlass, false, false));
      g.add(box(0.34, sy - 0.008, 3.38, 0.36, sy, 3.74, mats.warmLed, false, false));
    }
    // Curated handbags & luxury boxes on display shelves
    g.add(box(0.46, 0.84, 3.44, 0.72, 1.06, 3.66, mats.leatherTan));
    g.add(box(0.48, 1.29, 3.46, 0.70, 1.48, 3.68, mats.carpentryWhite));
    g.add(box(0.50, 1.74, 3.46, 0.72, 1.96, 3.64, mats.carpentryCharcoal));

    // --- 2. Exposed CURVED Corner Hanging Bay (Connects Top & Bottom Seamlessly + Curved Brass Rod Inside!) ---
    g.add(makeCurvedCornerSlab(0.0, 0.060, dark));                        // Connected CURVED bottom plinth!
    g.add(makeCurvedCornerSlab(2.575, H, dark));                          // Connected CURVED top ceiling cap!
    g.add(makeCurvedCornerSlab(2.080, 2.100, warmBack, 0.022));           // Curved upper luggage/hat shelf!
    g.add(box(0.309, 0.06, 4.701 - t, 2.033, 2.575, 4.701, warmBack));    // Continuous South back wall (Bath 1 side)

    // Subtle Curved Warm Recessed LED Ribbon along the underside of the curved upper shelf!
    const ledCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.845, 2.072, 3.790),
      new THREE.Vector3(0.845, 2.072, 4.155),
      new THREE.Vector3(1.105, 2.072, 4.155)
    );
    const ledTube = new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 24, 0.007, 8, false), mats.warmLed);
    g.add(ledTube);

    // REAL 3D CURVED BRUSHED-BRASS CLOTHES HANGING ROD sweeping around the corner (Y = 1.92 m, 290mm clear of back walls!)
    const rodCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.60, 1.92, 3.782),
      new THREE.Vector3(0.60, 1.92, 4.410),
      new THREE.Vector3(1.115, 1.92, 4.410)
    );
    const curvedRod = new THREE.Mesh(new THREE.TubeGeometry(rodCurve, 28, 0.013, 14, false), brass);
    curvedRod.castShadow = true;
    curvedRod.receiveShadow = true;
    g.add(curvedRod);
    // Brass rod mounting flanges on West divider & South wing divider
    g.add(cyl(0.024, 0.024, 0.014, 0.60, 1.92, 3.788, brass, 14, Math.PI / 2, 0));
    g.add(cyl(0.024, 0.024, 0.014, 1.108, 1.92, 4.410, brass, 14, 0, Math.PI / 2));

    // 6 Stylish Dresses & Coats Hung Naturally Perpendicular Around the Curved Brass Rod!
    const cornerGarmentCols = [mats.bedLinenWhite, mats.cushionTerracotta, mats.carpentrySage, mats.carpentryTaupe, mats.bedDuvetSand, mats.carpentryCharcoal];
    for (let i = 0; i < 6; i++) {
      const u = 0.12 + (i / 5) * 0.76;
      const pt = rodCurve.getPoint(u);
      const tan = rodCurve.getTangent(u);
      const len = i % 2 === 0 ? 1.24 : 1.02; // Mix of long dresses & midi coats utilizing the full vertical drop!
      const garment = new THREE.Group();
      garment.position.set(pt.x, pt.y, pt.z);
      // Align garment thickness along the rod tangent so the hanger shoulders hang cleanly perpendicular!
      garment.rotation.y = Math.atan2(tan.x, tan.z);
      garment.add(box(-0.18, -0.04, -0.006, 0.18, -0.025, 0.006, brass));                         // Slim brass hanger bar
      garment.add(box(-0.19, -0.04 - len, -0.026, 0.19, -0.04, 0.026, cornerGarmentCols[i]));     // Draped garment
      g.add(garment);
    }
    // Neat weekend luggage & shoe boxes resting cleanly on the curved corner floor deck below the hanging dresses
    g.add(box(0.40, 0.06, 4.26, 0.76, 0.32, 4.62, mats.rugWoven));
    g.add(box(0.79, 0.06, 4.34, 1.05, 0.24, 4.62, mats.leatherTan));

    // --- 3. South Wing Carcass (X=1.115..2.033, Z=4.135..4.701) w/ 2 Interactive Smoked-Glass SWING-OPEN Doors! ---
    g.add(box(1.115, 0.0, 4.135, 2.033, 0.06, 4.701, dark));              // South plinth (connects flush to curved plinth!)
    g.add(box(1.115, 2.575, 4.135, 2.033, H, 4.701, dark));               // South top cap (connects flush to curved top!)
    g.add(box(1.115, 0.06, 4.135, 1.115 + t, 2.575, 4.701, dark));        // West cheek meeting curved corner
    g.add(box(2.033 - t, 0.06, 4.135, 2.033, 2.575, 4.701, dark));        // East cheek (Cloud Full-Length Mirror mounts here!)
    g.add(box(1.564, 0.06, 4.15, 1.584, 2.575, 4.68, warmBack));          // Center divider

    // Wife's South Wing Interior:
    // Left Bay (X=1.137..1.564): Folded knitwear shelves + 2 built-in lower drawers!
    for (const sy of [0.56, 1.04, 1.52, 2.08]) {
      g.add(box(1.137, sy, 4.16, 1.564, sy + 0.018, 4.68, warmBack));
    }
    g.add(box(1.18, 1.06, 4.26, 1.48, 1.20, 4.54, mats.carpentryTaupe));
    g.add(box(1.18, 1.54, 4.26, 1.48, 1.66, 4.54, mats.bedLinenWhite));
    for (const [dy0, dy1] of [[0.08, 0.30], [0.32, 0.54]]) {
      g.add(box(1.145, dy0, 4.18, 1.556, dy1, 4.66, dark));
      g.add(box(1.29, (dy0 + dy1) / 2 - 0.008, 4.168, 1.41, (dy0 + dy1) / 2 + 0.008, 4.182, brass));
    }
    // Right Bay (X=1.584..2.011): Top shelf + Everyday blouses hanging rail + lower shelves!
    g.add(box(1.584, 2.08, 4.16, 2.011, 2.10, 4.68, warmBack));
    g.add(cyl(0.012, 0.012, 0.41, 1.797, 1.94, 4.44, brass, 12, 0, Math.PI / 2));
    for (let i = 0; i < 4; i++) {
      g.add(box(1.63 + i * 0.092, 1.12, 4.25, 1.69 + i * 0.092, 1.90, 4.59, shirtCols[(i + 1) % shirtCols.length]));
    }
    for (const sy of [0.42, 0.78]) g.add(box(1.584, sy, 4.16, 2.011, sy + 0.018, 4.68, warmBack));
    // Full-height luxury warm interior LED strips glowing softly through Wife's tinted glass wardrobe doors (Photo 2!)
    g.add(box(1.15, 2.065, 4.19, 2.00, 2.082, 4.218, mats.warmLed, false, false));
    g.add(box(1.15, 2.548, 4.19, 2.00, 2.566, 4.218, mats.warmLed, false, false));
    for (const vx of [1.140, 1.552, 1.588, 1.998]) {
      g.add(box(vx, 0.12, 4.165, vx + 0.012, 2.54, 4.182, mats.warmLed, false, false));
    }

    // 2 Interactive Smoked-Glass SWING-OPEN Doors on Wife's South Wing (reverted from sliding per user request!)
    addHingedCabDoor(g, doors, {
      id: 'mbr_ward_s1', name: "Wife's Wardrobe Door (Left)", room: 'Main Bedroom',
      hingeX: 1.120, hingeZ: 4.115, y0: 0.06, y1: 2.575, width: 0.448, thickness: 0.036,
      axis: 'x', leafDir: 1, openAngleDeg: 92,
      doorMat: dark, handleMat: brass, glassStyle: true, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'mbr_ward_s2', name: "Wife's Wardrobe Door (Right)", room: 'Main Bedroom',
      hingeX: 2.025, hingeZ: 4.115, y0: 0.06, y1: 2.575, width: 0.448, thickness: 0.036,
      axis: 'x', leafDir: -1, openAngleDeg: -92,
      doorMat: dark, handleMat: brass, glassStyle: true, mats,
    });

    // --- 4. AESTHETIC BACKLIT CLOUD-CURVY FULL-LENGTH MIRROR (Facing Main Bedroom Door!) ---
    // Mounted on Wife's East cheek (X = 2.033), shifted cleanly North to Z = 4.145..4.565 (center Z = 4.355)
    // Leaves 82 mm clean clearance from Bath 1 Sliding Door (Z = 4.647) & 60 mm clear of its handle!
    {
      const buildCloudMirrorLayer = (scaleX, scaleY, depth, mat) => {
        // Smooth organic wavy cloud full-length silhouette (height ~1,820 mm, width ~410 mm)
        const pts = [
          [0.00,  0.90], [0.13,  0.86], [0.19,  0.70], [0.16,  0.46],
          [0.205, 0.22], [0.17, -0.04], [0.20, -0.32], [0.16, -0.58],
          [0.18, -0.80], [0.09, -0.90], [-0.08, -0.90], [-0.18, -0.78],
          [-0.16, -0.52], [-0.205, -0.24], [-0.165, 0.06], [-0.20, 0.34],
          [-0.16, 0.62], [-0.17, 0.82], [-0.09, 0.90],
        ].map(([u, v]) => new THREE.Vector2(u * scaleX, v * scaleY));
        const curve = new THREE.SplineCurve([...pts, pts[0]]);
        const sampled = curve.getPoints(96);
        const shape = new THREE.Shape(sampled);
        const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
        geo.rotateY(Math.PI / 2); // Maps local +Z depth -> world +X (facing East toward Main Bed Door!)
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      };

      const mirrorGrp = new THREE.Group();
      mirrorGrp.position.set(2.034, 1.15, 4.355); // Y = 0.24..2.06 m (1,820 mm full-length!), Z = 4.15..4.56 m!
      // Soft warm backlit halo plate slightly recessed behind the mirror
      const ledBack = buildCloudMirrorLayer(1.03, 1.012, 0.008, mats.warmLed);
      ledBack.castShadow = false;
      mirrorGrp.add(ledBack);
      regEmissive('mbr_wardrobe_lights', ledBack);
      regAnchor('mbr_wardrobe_lights', [2.06, 1.15, 4.35], 0.30, 'Master Wardrobe & Cloud Mirror LED');
      regAnchor('mbr_wardrobe_lights', [0.98, 1.85, 3.06], 0.28);
      // Slim sculptural brushed-brass organic frame
      const brassFrame = buildCloudMirrorLayer(1.02, 1.008, 0.016, brass);
      brassFrame.position.x = 0.004;
      mirrorGrp.add(brassFrame);
      // High-gloss reflective cloud-curvy mirror face
      const mirrorFace = buildCloudMirrorLayer(0.955, 0.985, 0.006, mats.mirror);
      mirrorFace.position.x = 0.016;
      mirrorGrp.add(mirrorFace);
      g.add(mirrorGrp);
    }

    // ------------------------------------------------------------------------
    // C) ROUNDED-EDGE CANTILEVERED DARK VANITY DESK PROTRUDING FROM WARDROBE WALL!
    //    Footprint: X = 1.555..2.330, Y = 0.600..0.787 (187 mm thick!), Z = 2.780..3.350
    //    - Outer North-East & South-East corners smoothly rounded (R = 85 mm)!
    //    - Deep Interactive Hair-Dryer & Cosmetics Drawer opens SOUTH (+Z, toward Bath 1 / Walk-In side!)
    // ------------------------------------------------------------------------
    const vx0 = 1.555, vx1 = 2.330, vz0 = 2.780, vz1 = 3.350;
    const vanBotY = 0.600, vanTopY = 0.787;
    const vr = 0.085; // 85 mm smooth rounded outer corners!

    // Helper: Rounded-right-end cantilevered slab (straight flush West X=vx0, smoothly rounded NE & SE corners!)
    const makeRoundedVanitySlab = (y0, y1, mat) => {
      const sh = new THREE.Shape();
      // World (X, Z) -> shape (X, -Z) so rotateX(-PI/2) puts it at exact world (X, y0..y1, Z)!
      sh.moveTo(vx0, -vz0);
      sh.lineTo(vx1 - vr, -vz0);
      sh.quadraticCurveTo(vx1, -vz0, vx1, -(vz0 + vr)); // Rounded North-East corner!
      sh.lineTo(vx1, -(vz1 - vr));
      sh.quadraticCurveTo(vx1, -vz1, vx1 - vr, -vz1);   // Rounded South-East corner!
      sh.lineTo(vx0, -vz1);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 20 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y0;
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // Rounded Top Slab, Bottom Slab, & Curved Perimeter Shell (leaving South +Z bay open for the drawer!)
    g.add(makeRoundedVanitySlab(vanTopY - 0.022, vanTopY, dark)); // Rounded top surface (Y=0.765..0.787)
    g.add(makeRoundedVanitySlab(vanBotY, vanBotY + 0.020, dark)); // Rounded bottom underside (Y=0.600..0.620)
    // Closed curved North + East C-wrap side wall (between top & bottom slabs, Y=0.620..0.765)
    {
      const wt = 0.022;
      const sh = new THREE.Shape();
      // Outer edge: North straight -> NE curve -> East straight -> SE curve to X = vx1 - vr
      sh.moveTo(vx0, -vz0);
      sh.lineTo(vx1 - vr, -vz0);
      sh.quadraticCurveTo(vx1, -vz0, vx1, -(vz0 + vr));
      sh.lineTo(vx1, -(vz1 - vr));
      sh.quadraticCurveTo(vx1, -vz1, vx1 - vr, -vz1);
      // Inner return edge (inset by wt = 22 mm)
      const ir = Math.max(0.02, vr - wt);
      sh.lineTo(vx1 - vr, -(vz1 - wt));
      sh.quadraticCurveTo(vx1 - wt, -(vz1 - wt), vx1 - wt, -(vz1 - vr));
      sh.lineTo(vx1 - wt, -(vz0 + vr));
      sh.quadraticCurveTo(vx1 - wt, -(vz0 + wt), vx1 - vr, -(vz0 + wt));
      sh.lineTo(vx0, -(vz0 + wt));
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: (vanTopY - 0.022) - (vanBotY + 0.020), bevelEnabled: false, curveSegments: 20 });
      geo.rotateX(-Math.PI / 2);
      const wallM = new THREE.Mesh(geo, dark);
      wallM.position.y = vanBotY + 0.020;
      wallM.castShadow = true;
      wallM.receiveShadow = true;
      g.add(wallM);
    }

    // INTERACTIVE DEEP HAIR-DRYER & COSMETICS DRAWER — OPENS SOUTH (+Z, TOWARD BATHROOM / WALK-IN AISLE!)
    addPullOutDrawer(g, doors, {
      id: 'mbr_vanity_drawer',
      name: 'Vanity Hair-Dryer & Cosmetics Drawer',
      room: 'Main Bedroom',
      x0: vx0 + 0.004, y0: vanBotY + 0.022, z0: vz0 + 0.026,
      x1: vx1 - vr - 0.004, y1: vanTopY - 0.024, z1: vz1,
      pullAxis: 'z', pullDistance: 0.38, // Slides SOUTH (+Z) toward Bath 1 / Walk-In Aisle!
      frontMat: dark, boxMat: warmBack, handleMat: brass,
      contentsFn: (dg) => {
        // Internal organizer divider separating Hair Dryer bay (Right/East) from Cosmetics bay (Left/West)
        dg.add(box(1.90, vanBotY + 0.042, vz0 + 0.055, 1.914, vanTopY - 0.048, vz1 - 0.032, dark));
        // Stylized Dyson-style Hair Dryer stored right near the South front for effortless grab from Bathroom!
        dg.add(cyl(0.034, 0.034, 0.11, 2.08, vanBotY + 0.082, 3.16, mats.carpentryCharcoal, 16, 0, Math.PI / 2));
        dg.add(cyl(0.036, 0.036, 0.014, 2.14, vanBotY + 0.082, 3.16, brass, 16, 0, Math.PI / 2));
        dg.add(cyl(0.015, 0.014, 0.15, 2.05, vanBotY + 0.072, 3.04, mats.carpentryCharcoal, 14, Math.PI / 2, 0));
        // Skincare & cosmetics arranged neatly in Left bay
        dg.add(cyl(0.026, 0.026, 0.068, 1.66, vanBotY + 0.076, 3.14, mats.ceramicWhite, 14));
        dg.add(cyl(0.022, 0.022, 0.075, 1.75, vanBotY + 0.080, 3.12, mats.carpentrySage, 14));
        dg.add(box(1.63, vanBotY + 0.045, 2.92, 1.84, vanBotY + 0.072, 3.04, mats.carpentryTaupe));
      },
    });

    register('Master Bedroom Connected Curved Sliding Wardrobe & Vanity', 'Furniture & Decor', 'Main Bedroom', g);
  }

  // ==========================================================================
  // 5. UNIFIED SERVICE YARD CARPENTRY SYSTEM (X = 4.295..5.635, Z = 8.20..8.848)
  //    Flush with the 648 mm left solid wall beside the bifold door — ZERO clash!
  //    From East (Left) to West (Right):
  //    A) Tall Pipe-Boxing & Cordless Vacuum Utility Cabinet (X = 5.260..5.635, W=375mm, D=648mm, H=2,600mm)
  //       - Rear duct (Z=8.57..8.848) encloses HDB pipes w/ Interactive HDB-Compliant Pipe Access Flap!
  //       - Front bay (Z=8.22..8.57, 330mm internal depth) holds vertical Cordless Stick Vacuum + wall dock + upper shelves!
  //    B) Unified Carpentry Washing Machine Enclosure (X = 4.595..5.260, W=665mm -> 629mm clear cavity w/ allowance!)
  //       - Integrated carpentry pedestal (Y=0..0.38m) w/ SLIM 36mm pull-out laundry basket tray + lower drawer
  //       - Interactive Front-Load Washer (600x600x850mm) w/ 14.5mm side & 25mm top vibration allowance
  //       - Quartz countertop on top (Y=1.255..1.290m) + 2 Ergonomic Floating Shelves above (Y=1.69m & 2.09m) w/ open bins!
  //    C) Stepped-Down Hollow Detergent Shelving (X = 4.295..4.595, W=300mm, H=980mm just under 1,000mm window sill!)
  //       - 3 hollow cubby shelves stocked with liquid detergent & softener jugs!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const pipeWhite = mats.carpentryWhite;
    const chrome = mats.brushedSteel;
    const carpFront = mats.carpentryTaupe;
    const carpOak = mats.oakWood;
    const darkTrim = mats.carpentryCharcoal;
    const t = 0.018;

    // ------------------------------------------------------------------------
    // A) HDB PIPES & SANITARY STACK (Enclosed inside rear duct Z=8.57..8.848, accessible via HDB Flap!)
    // ------------------------------------------------------------------------
    g.add(cyl(0.056, 0.056, H, 5.51, H / 2, 8.75, pipeWhite, 18)); // Main Ø110mm uPVC sanitary stack
    for (const cy of [0.40, 1.30, 2.15]) {
      g.add(cyl(0.064, 0.064, 0.036, 5.51, cy, 8.75, darkTrim, 18));
    }
    g.add(cyl(0.026, 0.026, 0.16, 5.58, 0.42, 8.75, pipeWhite, 12, 0, Math.PI / 2)); // Kitchen waste branch
    g.add(cyl(0.014, 0.014, H, 5.34, H / 2, 8.80, chrome, 14));                      // Cold water supply riser
    g.add(cyl(0.012, 0.012, 0.14, 5.34, 1.06, 8.73, chrome, 12, Math.PI / 2, 0));    // PUB washing machine bib tap
    g.add(box(5.32, 1.09, 8.72, 5.36, 1.115, 8.76, mats.cushionTerracotta));         // Red PUB stopcock lever
    g.add(box(5.29, 1.24, 8.815, 5.41, 1.34, 8.845, mats.carpentryWhite));           // Waterproof 13A switch socket
    // Accessible Stainless Floor Trap Gully at base (kept clear per HDB maintenance rule!)
    g.add(box(5.32, -0.004, 8.60, 5.46, 0.004, 8.74, chrome, false, true));
    g.add(cyl(0.048, 0.048, 0.008, 5.39, 0.003, 8.67, darkTrim, 16));

    // ------------------------------------------------------------------------
    // B) TALL PIPE-BOXING & CORDLESS VACUUM UTILITY CABINET (X = 5.260..5.635, Z = 8.215..8.848)
    //    Ends cleanly at Z=8.215 (15mm clear behind Z=8.20 bifold frame — zero clash!)
    // ------------------------------------------------------------------------
    const ux0 = 5.260, ux1 = 5.635, uz0 = 8.215, uz1 = 8.848;
    const ductZ = 8.575; // Rear pipe duct Z=8.575..8.848 (273mm deep); Front vacuum bay Z=8.215..8.575 (360mm deep!)

    // Plinth & outer tall carcass
    g.add(box(ux0, 0.0, uz0 + 0.03, ux1, 0.06, ductZ, darkTrim));                    // Front recessed toe-kick
    g.add(box(ux0, 0.06, uz0 + 0.02, ux1, 0.06 + t, ductZ, carpOak));                // Front bay floor
    g.add(box(ux0, H - t, uz0 + 0.02, ux1, H, uz1, carpFront));                      // Full top deck
    g.add(box(ux1 - t, 0.06, uz0 + 0.02, ux1, H, uz1, carpOak));                     // East side wall liner
    g.add(box(ux0, 0.06, uz0 + 0.02, ux0 + t, H, uz1, carpFront));                   // West shared cheek w/ washer unit!
    // Interior horizontal shelves in upper half of tall cabinet (above 1.50m cordless vacuum zone!)
    for (const sy of [1.52, 1.90, 2.24]) {
      g.add(box(ux0 + t, sy, uz0 + 0.03, ux1 - t, sy + t, ductZ, carpOak));
    }

    // Rear Pipe-Concealment Partition at Z = ductZ (8.575) with HDB-Compliant Removable/Hinged Access Flap!
    // Upper fixed lightweight backing above access flap (Y = 1.48..2.60) & lower rail (Y = 0.06..0.24)
    g.add(box(ux0 + t, 1.48, ductZ - t, ux1 - t, H - t, ductZ, carpOak));
    g.add(box(ux0 + t, 0.06, ductZ - t, ux1 - t, 0.24, ductZ, carpOak));

    // INTERACTIVE HDB PIPE INSPECTION ACCESS FLAP (Y = 0.24..1.48 — 1,240mm tall x 339mm wide hinged access panel!)
    // Hinged on East side (ux1 - t), swings cleanly forward North (-Z) to expose pipes, tap, socket & floor trap!
    addHingedCabDoor(g, doors, {
      id: 'yard_pipe_flap',
      name: 'HDB Pipe Access Flap (Inside Cabinet)',
      room: 'Service Yard',
      hingeX: ux1 - t - 0.004, hingeZ: ductZ - 0.009,
      y0: 0.245, y1: 1.475, width: (ux1 - ux0) - t * 2 - 0.008, thickness: 0.018,
      axis: 'x', leafDir: -1, openAngleDeg: -88,
      doorMat: mats.carpentryWhite, handleMat: chrome, handlePos: 'mid', mats,
    });

    // Sleek Cordless Stick Vacuum docked neatly on the SOLID West inner side wall (ux0 + t = 5.278)
    // Mounted sideways along the West wall so the East-hinged HDB Pipe Access Flap swings completely clear!
    const vx = ux0 + t + 0.068, vz = 8.40;
    g.add(box(vx - 0.055, 0.08, vz - 0.105, vx + 0.055, 0.135, vz + 0.105, darkTrim)); // Motorized floor head parallel to side wall
    g.add(cyl(0.016, 0.016, 0.82, vx, 0.54, vz, mats.cushionTerracotta, 14));          // Anodized wand tube
    g.add(cyl(0.048, 0.044, 0.17, vx + 0.01, 1.04, vz, darkTrim, 16, 0, Math.PI / 2)); // Cyclone motor & dustbin
    g.add(box(vx - 0.035, 0.94, vz - 0.04, vx + 0.025, 1.12, vz + 0.04, chrome));      // Handle & trigger grip
    g.add(box(ux0 + t, 1.04, vz - 0.045, vx - 0.02, 1.24, vz + 0.045, darkTrim));      // Side-mounted charging dock (anchored to solid West cheek!)

    // Outer Full-Height Hinged Door of Tall Pipe & Cordless Vacuum Cabinet (Z = 8.215, swings outward North -Z!)
    addHingedCabDoor(g, doors, {
      id: 'yard_vacuum_door',
      name: 'Tall Vacuum & Pipe Cabinet Door',
      room: 'Service Yard',
      hingeX: ux1 - 0.004, hingeZ: uz0 + 0.011,
      y0: 0.062, y1: H - 0.010, width: (ux1 - ux0) - 0.008, thickness: 0.022,
      axis: 'x', leafDir: -1, openAngleDeg: -95,
      doorMat: carpFront, handleMat: mats.brushedBrass, handlePos: 'mid', mats,
    });

    // ------------------------------------------------------------------------
    // C) UNIFIED CARPENTRY WASHING MACHINE ENCLOSURE (X = 4.595..5.260, Z = 8.215..8.848)
    //    665mm outer width -> 629mm internal clear width (14.5mm vibration allowance each side of 600mm washer!)
    //    Top countertop at Y = 1.255..1.290m (25mm top vibration allowance above 1.230m washer top!)
    // ------------------------------------------------------------------------
    const cx0 = 4.595, cx1 = 5.260, cz0 = 8.215, cz1 = 8.848;
    const pedH = 0.38;   // 380 mm ergonomic pedestal height
    const topY0 = 1.255; // 25mm vibration/air clearance above washer top (0.38 + 0.85 = 1.23m)
    const topY1 = 1.290; // 35mm solid quartz/carpentry top slab

    // Seamless Carpentry Pedestal & Enclosure Walls
    g.add(box(cx0, 0.0, cz0 + 0.03, cx1, 0.06, cz1, darkTrim));                      // Recessed plinth toe-kick
    g.add(box(cx0, 0.06, cz0 + 0.01, cx0 + t, topY0, cz1, carpFront));               // West carpentry cheek wall
    g.add(box(cx0 + t, pedH - 0.026, cz0, cx1, pedH, cz1, carpFront));               // Heavy-duty reinforced washer support deck
    g.add(box(cx0 + t, 0.06, cz1 - t, cx1, topY0, cz1, carpOak));                    // Moisture-resistant back panel
    g.add(box(cx0 + t, 0.06, cz0 + 0.01, cx1, 0.06 + t, cz1, carpOak));              // Bottom shelf of pedestal
    // Solid Honed Quartz Countertop above Washing Machine (for folding & staging items!)
    g.add(box(cx0 - 0.004, topY0, cz0 - 0.006, cx1, topY1, cz1, mats.quartz));

    // SLIM PULL-OUT LAUNDRY BASKET SHELF / TRAY (Only 30 mm thin! Slides cleanly North -Z by 450mm right under washer door!)
    {
      const trayY0 = 0.308, trayY1 = 0.338; // Ultra-sleek 30mm thin pull-out tray!
      const trayGrp = new THREE.Group();
      // Slim laminated oak pull-out board (22mm thick!) + crisp 30mm oak front edge + sleek matte-black pull handle
      trayGrp.add(box(cx0 + t + 0.014, trayY0 + 0.004, cz0 + 0.020, cx1 - t - 0.014, trayY1 - 0.004, cz1 - 0.06, carpOak));
      trayGrp.add(box(cx0 + t + 0.004, trayY0, cz0, cx1 - t - 0.004, trayY1, cz0 + 0.020, carpOak));
      // Slim matte-black pull-out handle bar
      const midX = (cx0 + cx1) / 2;
      trayGrp.add(box(midX - 0.11, trayY0 + 0.010, cz0 - 0.018, midX + 0.11, trayY0 + 0.020, cz0, mats.matteBlack));
      // Steel telescopic side slide runners visible when extended
      trayGrp.add(box(cx0 + t + 0.002, trayY0 + 0.006, cz0 + 0.020, cx0 + t + 0.014, trayY0 + 0.024, cz1 - 0.06, chrome));
      trayGrp.add(box(cx1 - t - 0.014, trayY0 + 0.006, cz0 + 0.020, cx1 - t - 0.002, trayY0 + 0.024, cz1 - 0.06, chrome));

      tagInteractive(trayGrp, 'yard_stand_drawer');
      g.add(trayGrp);
      doors.push({
        id: 'yard_stand_drawer',
        name: 'Slim Pull-Out Laundry Basket Tray',
        room: 'Service Yard',
        pivot: trayGrp,
        type: 'drawer',
        slideAxis: 'z',
        baseOffset: 0,
        slideDistance: -0.45,
        currentSlide: 0,
        isOpen: false,
        hint: 'Click to pull out / push in Slim Laundry Basket Tray',
        toggle() { this.isOpen = !this.isOpen; },
      });
    }

    // Separate Lower Enclosed Pedestal Storage Drawer underneath the slim pull-out tray (Y = 0.065..0.298 m!)
    addPullOutDrawer(g, doors, {
      id: 'yard_ped_lower_drawer',
      name: 'Washer Pedestal Lower Storage Drawer',
      room: 'Service Yard',
      x0: cx0 + t + 0.004, y0: 0.065, z0: cz0,
      x1: cx1 - t - 0.004, y1: 0.298, z1: cz1 - 0.04,
      pullAxis: 'z', pullDistance: -0.44,
      frontMat: carpFront, boxMat: carpOak, handleMat: chrome,
      contentsFn: (dg) => {
        // Neatly stored collapsible laundry basket & spare rags inside lower drawer
        dg.add(box(cx0 + 0.09, 0.09, cz0 + 0.08, cx1 - 0.09, 0.22, cz1 - 0.14, mats.rugWoven));
      },
    });

    // Front-Load Washing Machine inside Carpentry Cavity (600 W x 600 D x 850 H, centered w/ 14.5mm side allowance!)
    const wx0 = 4.628, wx1 = 5.228, wz0 = 8.215, wz1 = 8.815, wy0 = pedH, wy1 = pedH + 0.85;
    const wCx = (wx0 + wx1) / 2;
    const drumY = wy0 + 0.43;

    g.add(box(wx0, wy0, wz0 + 0.02, wx1, wy1, wz1, mats.carpentryWhite));
    g.add(box(wx0, wy1 - 0.14, wz0, wx1, wy1, wz0 + 0.025, darkTrim));
    g.add(box(wx0 + 0.03, wy1 - 0.115, wz0 - 0.006, wx0 + 0.19, wy1 - 0.025, wz0 + 0.005, mats.carpentryWhite));
    g.add(cyl(0.032, 0.032, 0.024, wCx, wy1 - 0.07, wz0 - 0.006, chrome, 20, Math.PI / 2, 0));
    g.add(box(wx1 - 0.18, wy1 - 0.10, wz0 - 0.005, wx1 - 0.04, wy1 - 0.04, wz0 + 0.004, mats.warmLed, false, false));
    // Gleaming stainless-steel drum cavity & rubber door bellows
    g.add(cyl(0.215, 0.215, 0.026, wCx, drumY, wz0 + 0.012, darkTrim, 28, Math.PI / 2, 0));
    g.add(cyl(0.182, 0.182, 0.018, wCx, drumY, wz0 + 0.010, chrome, 28, Math.PI / 2, 0));
    g.add(cyl(0.125, 0.125, 0.020, wCx, drumY, wz0 + 0.008, mats.wallExterior, 24, Math.PI / 2, 0));
    g.add(box(wCx - 0.15, drumY - 0.014, wz0 + 0.002, wCx + 0.15, drumY + 0.014, wz0 + 0.020, mats.carpentryWhite));

    // Interactive Front-Load Washer Porthole Door (hinged on East side, swings outward North -Z by 110°!)
    const doorR = 0.225;
    const washerPivot = new THREE.Group();
    washerPivot.position.set(wCx + doorR, drumY, wz0 - 0.004);
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(doorR - 0.022, 0.026, 14, 32), mats.matteBlack);
    outerRim.position.set(-doorR, 0, -0.012);
    outerRim.castShadow = true;
    washerPivot.add(outerRim);
    const chromeRing = new THREE.Mesh(new THREE.TorusGeometry(doorR, 0.008, 10, 32), chrome);
    chromeRing.position.set(-doorR, 0, -0.010);
    washerPivot.add(chromeRing);
    const glassDisc = new THREE.Mesh(new THREE.CylinderGeometry(doorR - 0.036, doorR - 0.036, 0.018, 28), mats.frostedGlass);
    glassDisc.rotation.x = Math.PI / 2;
    glassDisc.position.set(-doorR, 0, -0.016);
    washerPivot.add(glassDisc);
    washerPivot.add(box(-doorR * 2 - 0.005, -0.045, -0.034, -doorR * 2 + 0.022, 0.045, -0.008, chrome));
    tagInteractive(washerPivot, 'yard_washer_door');
    g.add(washerPivot);
    doors.push({
      id: 'yard_washer_door',
      name: 'Front-Load Washing Machine Door',
      room: 'Service Yard',
      pivot: washerPivot,
      type: 'hinged',
      openRad: THREE.MathUtils.degToRad(-110),
      currentRad: 0,
      isOpen: false,
      hint: 'Click to open / close Washing Machine Door',
      toggle() { this.isOpen = !this.isOpen; },
    });

    // ------------------------------------------------------------------------
    // D) STEPPED-DOWN HOLLOW DETERGENT SHELVING BETWEEN WASHER & WINDOW WALL
    //    Exact gap: X = 4.295..4.595 (300 mm wide! 264 mm clear interior width!)
    //    Steps cleanly down from 1,290 mm washer height to 980 mm (just under 1,000 mm window sill!)
    // ------------------------------------------------------------------------
    const gx0 = 4.295, gx1 = 4.595, gz0 = 8.215, gz1 = 8.848, stepH = 0.980;
    g.add(box(gx0, 0.0, gz0 + 0.03, gx1, 0.06, gz1, darkTrim));                      // Continuous plinth
    g.add(box(gx0, 0.06, gz0, gx0 + t, stepH - 0.024, gz1, carpFront));              // West outer cheek against window wall
    g.add(box(gx0, 0.06, gz1 - t, gx1, stepH - 0.024, gz1, carpOak));                // Back liner
    // Matching quartz top stepping seamlessly down under the 1,000 mm window sill!
    g.add(box(gx0, stepH - 0.024, gz0 - 0.004, gx1, stepH, gz1, mats.quartz));
    // 3 Hollow Open Cubby Shelves inside the 300mm gap (Y = 0.06, 0.36, 0.66 -> ~280-300mm tall each!)
    for (const sy of [0.06, 0.36, 0.66]) {
      g.add(box(gx0 + t, sy, gz0 + 0.005, gx1, sy + t, gz1 - t, carpOak));
    }
    // Realistic Liquid Detergent Jugs, Softener Bottles & Pod Tubs inside the 3 hollow shelves!
    // Top cubby (Y=0.68..0.95): 2 detergent bottles
    g.add(box(gx0 + 0.04, 0.68, gz0 + 0.08, gx0 + 0.14, 0.91, gz0 + 0.24, mats.carpentryWhite));
    g.add(cyl(0.022, 0.022, 0.035, gx0 + 0.09, 0.925, gz0 + 0.14, mats.cushionTerracotta, 12));
    g.add(box(gx0 + 0.16, 0.68, gz0 + 0.10, gx0 + 0.25, 0.89, gz0 + 0.24, mats.carpentrySage));
    g.add(cyl(0.020, 0.020, 0.03, gx0 + 0.205, 0.905, gz0 + 0.16, mats.carpentryWhite, 12));
    // Mid cubby (Y=0.38..0.65): Large bulk detergent bottle + laundry pod tub
    g.add(box(gx0 + 0.05, 0.38, gz0 + 0.10, gx0 + 0.17, 0.62, gz0 + 0.26, mats.travertine));
    g.add(box(gx0 + 0.18, 0.38, gz0 + 0.09, gx0 + 0.27, 0.52, gz0 + 0.22, mats.carpentryWhite));
    // Bottom cubby (Y=0.08..0.35): Extra refill pouches & cleaning spray
    g.add(box(gx0 + 0.05, 0.08, gz0 + 0.10, gx0 + 0.24, 0.28, gz0 + 0.32, mats.carpentryTaupe));

    // ------------------------------------------------------------------------
    // E) 2 ERGONOMIC OPEN LAUNDRY SHELVES ABOVE WASHING MACHINE (Y = 1.69 m & 2.09 m)
    //    (Combined with 1.29 m countertop = 3 comfortable tiers; avoids cramped unreachable 3rd shelf!)
    //    Span: X = 4.60..5.26 (660 mm W), Z = 8.54..8.848 (308 mm D) w/ Open Organizer Containers!
    // ------------------------------------------------------------------------
    const shX0 = 4.598, shX1 = 5.260, shZ0 = 8.53, shZ1 = 8.848;
    for (const sy of [1.69, 2.09]) {
      // Warm oak floating wall shelf (28 mm thick) + slim matte-black concealed side lip
      g.add(box(shX0, sy, shZ0, shX1, sy + 0.028, shZ1, carpOak));
      g.add(box(shX0 + 0.02, sy - 0.008, shZ0 + 0.04, shX1 - 0.02, sy, shZ0 + 0.065, mats.warmLed, false, false)); // Soft under-shelf LED!
    }

    // Open Container Helper (hollow open-top organizer bin!)
    const addOpenBin = (bx0, by0, bz0, bx1, by1, bz1, binMat, fillFn) => {
      const bt = 0.012;
      g.add(box(bx0, by0, bz0, bx1, by0 + bt, bz1, binMat));
      g.add(box(bx0, by0, bz0, bx1, by1, bz0 + bt, binMat));
      g.add(box(bx0, by0, bz1 - bt, bx1, by1, bz1, binMat));
      g.add(box(bx0, by0, bz0, bx0 + bt, by1, bz1, binMat));
      g.add(box(bx1 - bt, by0, bz0, bx1, by1, bz1, binMat));
      if (fillFn) fillFn();
    };

    // Shelf 1 (Y = 1.718m): 2 Open Bins — (Left) Clothes Pegs & Laundry Pods, (Right) Trash Bags & Stain Care
    addOpenBin(4.63, 1.718, 8.56, 4.92, 1.87, 8.82, mats.carpentryWhite, () => {
      // Colorful clothes pegs & laundry pod box peeking out
      g.add(box(4.66, 1.73, 8.60, 4.78, 1.84, 8.74, mats.oakWood));
      g.add(cyl(0.035, 0.035, 0.14, 4.84, 1.80, 8.68, mats.cushionTerracotta, 12));
    });
    addOpenBin(4.95, 1.718, 8.56, 5.23, 1.88, 8.82, mats.carpentrySage, () => {
      // Rolled trash bag rolls & detergent refill bottles
      g.add(cyl(0.038, 0.038, 0.18, 5.03, 1.82, 8.69, darkTrim, 14));
      g.add(cyl(0.038, 0.038, 0.18, 5.13, 1.82, 8.69, mats.carpentryCharcoal, 14));
    });

    // Shelf 2 (Y = 2.118m): 2 Larger Open Woven Storage Baskets — Spare Hangers & Extra Supplies
    addOpenBin(4.63, 2.118, 8.55, 4.93, 2.31, 8.82, mats.rugWoven, () => {
      // Stacked extra clothes hangers & folded cloths
      g.add(box(4.67, 2.14, 8.60, 4.89, 2.27, 8.77, mats.bedLinenWhite));
    });
    addOpenBin(4.96, 2.118, 8.55, 5.23, 2.31, 8.82, mats.rugWoven, () => {
      // Bulk detergent refill packs & dryer sheets
      g.add(box(4.99, 2.14, 8.60, 5.10, 2.30, 8.76, mats.carpentryWhite));
      g.add(box(5.12, 2.14, 8.62, 5.21, 2.28, 8.78, mats.travertine));
    });

    // Small everyday laundry basket & pod jar sitting neatly on the Washer Countertop (Y = 1.29m)
    g.add(cyl(0.055, 0.055, 0.15, 5.14, 1.365, 8.68, mats.windowGlass, 16));
    g.add(cyl(0.056, 0.056, 0.022, 5.14, 1.445, 8.68, carpOak, 16));

    register('Service Yard Unified Carpentry, Pipes & Washer', 'Kitchen Cabinetry', 'Service Yard', g);
  }

  // ==========================================================================
  // 6. EXTRUDED KITCHEN PENINSULA (Under Fixed Glass Panel Z=6.661..7.260)
  //    Span: X = 5.750..7.100 (1,350 mm long x 600 mm deep x 915 mm tall!)
  //    - Leaves 1,180 mm wide kitchen entry walkway to Fridge (X=8.28) & 980 mm galley aisle!
  //    - Kitchen-facing side (South +Z): Hybrid Interior-Designer layout:
  //      * West half (X=5.75..6.43, near bifold & sink): Double narrow hinged cabinet doors (334mm) for tall appliances!
  //      * East half (X=6.43..7.10, near dining & hob): 3-tier pull-out drawers (cutlery/tableware, bowls/plates, pantry)!
  //    - Dining-facing side (North -Z): Warm fluted oak feature cladding + under-plinth LED + quartz waterfall end!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const oak = mats.kitchenSageLower; // Matching Muted Sage Green for ALL Kitchen Peninsula base carpentry!
    const white = mats.carpentryWhite;
    const carcass = mats.carpentryTaupe;
    const chrome = mats.matteBlack;    // Crisp dark handle pulls matching kitchen base!
    const t = 0.018;
    const px0 = 5.750, px1 = 7.100, pz0 = 6.661, pz1 = 7.260;

    // Recessed matte-charcoal plinth + subtle warm LED ambient kick-strip facing Dining Area!
    g.add(box(px0, 0.0, pz0 + 0.04, px1 - 0.036, 0.08, pz1 - 0.04, mats.carpentryCharcoal));
    g.add(box(6.23, 0.064, pz0 + 0.034, px1 - 0.04, 0.078, pz0 + 0.044, mats.warmLed, false, false));

    // Carcass: bottom floor, North back panel, West abutment, center divider at X=6.43
    g.add(box(px0, 0.08, pz0 + 0.018, px1 - 0.035, 0.08 + t, pz1 - 0.022, carcass));
    g.add(box(px0, 0.08, pz0 + 0.018, px1 - 0.035, 0.88, pz0 + 0.018 + t, carcass));
    g.add(box(px0, 0.08, pz0 + 0.018, px0 + t, 0.88, pz1 - 0.022, carcass));
    g.add(box(6.43 - 0.009, 0.08 + t, pz0 + 0.036, 6.43 + 0.009, 0.875, pz1 - 0.024, carcass)); // Center partition

    // Dining-Facing Smooth Muted Sage Green Panel (North Z=6.661 — cohesive with Kitchen & Coffee Bar!)
    g.add(box(6.223, 0.08, pz0, px1 - 0.035, 0.88, pz0 + 0.020, mats.kitchenSageLower));

    // Cohesive Sintered Stone Countertop + Waterfall East End (EXACT same sintered stone as Kitchen Counter & Backsplash!)
    g.add(box(px0 - 0.02, 0.880, pz0 - 0.008, px1, 0.915, pz1 + 0.008, mats.sinteredStoneKitchen));
    g.add(box(px1 - 0.035, 0.0, pz0 - 0.008, px1, 0.880, pz1 + 0.008, mats.sinteredStoneKitchen));

    // Interior shelf + compact rice cooker / tall jars inside West Double-Door Cabinet (X=5.75..6.43)
    g.add(box(px0 + t, 0.48, pz0 + 0.04, 6.42, 0.50, pz1 - 0.04, white));
    g.add(cyl(0.115, 0.125, 0.20, 6.02, 0.60, 6.96, mats.carpentryWhite, 20)); // Rice cooker on upper shelf
    g.add(cyl(0.116, 0.116, 0.025, 6.02, 0.71, 6.96, mats.carpentryCharcoal, 20));
    g.add(cyl(0.055, 0.055, 0.24, 6.26, 0.62, 6.95, mats.windowGlass, 14));     // Tall dry-pasta glass jar
    g.add(cyl(0.056, 0.056, 0.020, 6.26, 0.75, 6.95, oak, 14));

    // INTERACTIVE KITCHEN-FACING STORAGE (Facing South +Z into Kitchen Aisle!)
    // 1. West Half (X=5.75..6.43): Double Narrow Hinged Doors (334mm each — clears bifold doorway!)
    addHingedCabDoor(g, doors, {
      id: 'pen_cab_w', name: 'Peninsula Appliance Cabinet (West)', room: 'Kitchen',
      hingeX: px0 + 0.004, hingeZ: pz1 - 0.011, y0: 0.085, y1: 0.875, width: 0.332,
      axis: 'x', leafDir: 1, openAngleDeg: -95,
      doorMat: oak, handleMat: chrome, handlePos: 'high', handleSide: 1, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'pen_cab_e', name: 'Peninsula Appliance Cabinet (East)', room: 'Kitchen',
      hingeX: 6.424, hingeZ: pz1 - 0.011, y0: 0.085, y1: 0.875, width: 0.332,
      axis: 'x', leafDir: -1, openAngleDeg: 95,
      doorMat: oak, handleMat: chrome, handlePos: 'high', handleSide: 1, mats,
    });

    // 2. East Half (X=6.43..7.065): 3-Tier Ergonomic Pull-Out Drawers (Tableware, Bowls/Plates, Dry Pantry!)
    addPullOutDrawer(g, doors, {
      id: 'pen_drw_top', name: 'Peninsula Tableware & Napkin Drawer (Top)', room: 'Kitchen',
      x0: 6.438, y0: 0.680, z0: pz0 + 0.04, x1: px1 - 0.038, y1: 0.875, z1: pz1,
      pullAxis: 'z', pullDistance: 0.42, frontMat: oak, boxMat: white, handleMat: chrome,
      contentsFn: (dg) => {
        for (let sx = 6.56; sx <= 6.94; sx += 0.12) dg.add(box(sx, 0.70, pz0 + 0.08, sx + 0.012, 0.76, pz1 - 0.04, carcass));
      },
    });
    addPullOutDrawer(g, doors, {
      id: 'pen_drw_mid', name: 'Peninsula Daily Plates & Bowls Drawer (Mid)', room: 'Kitchen',
      x0: 6.438, y0: 0.400, z0: pz0 + 0.04, x1: px1 - 0.038, y1: 0.676, z1: pz1,
      pullAxis: 'z', pullDistance: 0.44, frontMat: oak, boxMat: white, handleMat: chrome,
      contentsFn: (dg) => {
        dg.add(cyl(0.11, 0.11, 0.10, 6.62, 0.47, 6.96, mats.ceramicWhite, 18));
        dg.add(cyl(0.085, 0.085, 0.09, 6.86, 0.465, 6.96, mats.ceramicWhite, 18));
      },
    });
    addPullOutDrawer(g, doors, {
      id: 'pen_drw_bot', name: 'Peninsula Deep Pantry Drawer (Bottom)', room: 'Kitchen',
      x0: 6.438, y0: 0.085, z0: pz0 + 0.04, x1: px1 - 0.038, y1: 0.396, z1: pz1,
      pullAxis: 'z', pullDistance: 0.46, frontMat: oak, boxMat: white, handleMat: chrome,
      contentsFn: (dg) => {
        dg.add(box(6.52, 0.11, 6.76, 6.72, 0.30, 7.12, mats.carpentrySage));
        dg.add(box(6.76, 0.11, 6.78, 6.96, 0.28, 7.10, mats.travertine));
      },
    });

    // Subtle tabletop fruit bowl on the Peninsula quartz surface
    g.add(cyl(0.13, 0.08, 0.075, 6.78, 0.952, 6.96, mats.travertine, 20));
    g.add(cyl(0.032, 0.032, 0.05, 6.75, 0.995, 6.94, mats.cushionTerracotta, 12));
    g.add(cyl(0.030, 0.030, 0.05, 6.82, 0.992, 6.98, mats.cushionOlive, 12));

    register('Kitchen Peninsula (Extruded From Fixed Glass Panel)', 'Kitchen Cabinetry', 'Kitchen', g);
  }

  // ==========================================================================
  // 7. COFFEE BAR COUNTER & PHOTO-FRAME DISPLAY SHELF
  //    Wall right of Fixed Glass Panel (Bath 2 East Wall: X = 5.743, Z = 4.780..6.661, L = 1,881 mm!)
  //    - Slim 480 mm depth (X = 5.743..6.223) keeps Dining Area wide & open!
  //    - Joins seamlessly at exact 915 mm quartz countertop height into Kitchen Peninsula!
  //    - Espresso machine, burr grinder, wall power track, mugs & interactive storage below
  //    - Floating oak picture-ledge shelf at Y = 1.56 m with 5 framed photos & warm under-shelf LED!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const oak = mats.oakWood;
    const taupe = mats.carpentryTaupe;
    const white = mats.carpentryWhite;
    const brass = mats.brushedBrass;
    const chrome = mats.brushedSteel;
    const dark = mats.carpentryCharcoal;
    const t = 0.018;
    const bx0 = 5.743, bx1 = 6.223, bz0 = 4.780, bz1 = 6.661;

    // Continuous dark plinth + subtle warm LED toe-kick glow facing Dining Area
    g.add(box(bx0, 0.0, bz0 + 0.02, bx1 - 0.035, 0.08, bz1, dark));
    g.add(box(bx1 - 0.040, 0.064, bz0 + 0.04, bx1 - 0.030, 0.078, bz1 - 0.02, mats.warmLed, false, false));

    // Carcass: floor, back wall liner, North outer Muted Sage cheek, dividers at Z=5.40 & Z=6.04, interior shelves
    g.add(box(bx0, 0.08, bz0, bx1 - 0.022, 0.08 + t, bz1, oak));
    g.add(box(bx0, 0.08, bz0, bx0 + t, 0.88, bz1, taupe));
    g.add(box(bx0, 0.08, bz0, bx1, 0.88, bz0 + t, mats.kitchenSageLower)); // Crisp Muted Sage North end cheek matching Peninsula!
    for (const pz of [5.40, 6.04]) {
      g.add(box(bx0 + t, 0.08 + t, pz - 0.009, bx1 - 0.024, 0.875, pz + 0.009, taupe));
    }
    // Interior oak shelves inside the 3 bays (stocked with mugs & coffee bean bags)
    g.add(box(bx0 + t, 0.48, bz0 + t, bx1 - 0.03, 0.50, 5.39, oak));
    g.add(box(bx0 + t, 0.40, 5.41, bx1 - 0.03, 0.42, 6.03, oak));
    g.add(box(bx0 + t, 0.48, 6.05, bx1 - 0.03, 0.50, bz1 - 0.02, oak));
    for (let mz = 4.92; mz <= 5.28; mz += 0.12) {
      g.add(cyl(0.036, 0.034, 0.09, 5.98, 0.545, mz, mats.ceramicWhite, 12));
    }

    // Matching Cohesive Arabescato Sintered Stone Countertop (Y=0.880..0.915 — flush L-junction with Kitchen Peninsula!)
    g.add(box(bx0, 0.880, bz0 - 0.006, bx1 + 0.010, 0.915, bz1, mats.sinteredStoneKitchen));
    // Full-Width Arabescato Sintered Stone Backsplash spanning cleanly between Countertop (Y=0.915) & Extended Shelf (Y=1.560)!
    // (Tinted mirror removed! Wall above Y=1.560 shows the exact same warm alabaster wall paint as above the bifold door!)
    g.add(box(bx0, 0.915, bz0, bx0 + 0.018, 1.560, bz1, mats.sinteredStoneKitchen, false, true));
    // Matte-black Wall Power Track mounted cleanly onto the sintered stone backsplash
    g.add(box(bx0 + 0.018, 1.015, 5.25, bx0 + 0.034, 1.075, 6.18, mats.matteBlack));
    for (const sz of [5.38, 5.56, 5.74, 5.92]) {
      g.add(cyl(0.024, 0.024, 0.014, bx0 + 0.036, 1.045, sz, dark, 16, 0, Math.PI / 2));
      g.add(cyl(0.016, 0.016, 0.016, bx0 + 0.038, 1.045, sz, chrome, 14, 0, Math.PI / 2));
    }

    // INTERACTIVE COFFEE BAR BASE STORAGE (Seamless Muted Sage Green L-Extension of Peninsula!)
    addHingedCabDoor(g, doors, {
      id: 'coffee_cab_n', name: 'Coffee Bar Cabinet (North)', room: 'Dining Area',
      hingeX: bx1 - 0.011, hingeZ: bz0 + 0.020, y0: 0.085, y1: 0.875, width: 0.576,
      axis: 'z', leafDir: 1, openAngleDeg: 95,
      doorMat: mats.kitchenSageLower, handleMat: mats.matteBlack, handlePos: 'high', handleSide: 1, mats,
    });
    addPullOutDrawer(g, doors, {
      id: 'coffee_drw_top', name: 'Coffee Accessories & Pods Drawer', room: 'Dining Area',
      x0: bx0 + 0.025, y0: 0.700, z0: 5.404, x1: bx1, y1: 0.875, z1: 6.036,
      pullAxis: 'x', pullDistance: 0.34, frontMat: mats.kitchenSageLower, boxMat: oak, handleMat: mats.matteBlack,
      contentsFn: (dg) => {
        for (let iz = 5.48; iz <= 5.94; iz += 0.11) {
          dg.add(cyl(0.024, 0.020, 0.032, 5.96, 0.74, iz, mats.cushionTerracotta, 12));
        }
        dg.add(cyl(0.028, 0.028, 0.075, 5.96, 0.76, 5.88, mats.matteBlack, 14));
      },
    });
    addHingedCabDoor(g, doors, {
      id: 'coffee_cab_mid', name: 'Coffee Bar Lower Cabinet (Center)', room: 'Dining Area',
      hingeX: bx1 - 0.011, hingeZ: 5.404, y0: 0.085, y1: 0.695, width: 0.630,
      axis: 'z', leafDir: 1, openAngleDeg: 95,
      doorMat: mats.kitchenSageLower, handleMat: mats.matteBlack, handlePos: 'high', handleSide: 1, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'coffee_cab_s', name: 'Coffee Bar Cabinet (South)', room: 'Dining Area',
      hingeX: bx1 - 0.011, hingeZ: bz1 - 0.016, y0: 0.085, y1: 0.875, width: 0.596,
      axis: 'z', leafDir: -1, openAngleDeg: -95,
      doorMat: mats.kitchenSageLower, handleMat: mats.matteBlack, handlePos: 'high', handleSide: 1, mats,
    });

    // ESPRESSO COFFEE MACHINE & BARISTA STATION ON COUNTERTOP (Y = 0.915 m, Z = 5.35..6.15!)
    // Espresso Machine body (brushed stainless steel + matte-black trim, facing East +X!)
    const emX = 5.93, emZ = 5.66;
    g.add(box(emX - 0.14, 0.915, emZ - 0.15, emX + 0.08, 1.245, emZ + 0.15, chrome));           // Main stainless chassis
    g.add(box(emX - 0.14, 1.245, emZ - 0.15, emX + 0.08, 1.268, emZ + 0.15, mats.matteBlack));  // Top cup-warmer rail
    g.add(box(emX + 0.06, 0.915, emZ - 0.145, emX + 0.175, 0.955, emZ + 0.145, mats.matteBlack)); // Drip tray base
    g.add(box(emX + 0.07, 0.955, emZ - 0.135, emX + 0.170, 0.962, emZ + 0.135, chrome));        // Perforated drip grille
    g.add(box(emX + 0.06, 1.125, emZ - 0.14, emX + 0.16, 1.235, emZ + 0.14, dark));             // Upper control fascia
    g.add(cyl(0.026, 0.026, 0.016, emX + 0.162, 1.18, emZ, mats.carpentryWhite, 16, 0, Math.PI / 2)); // Pressure gauge
    g.add(cyl(0.032, 0.030, 0.045, emX + 0.12, 1.10, emZ, chrome, 16));                         // Group head
    g.add(cyl(0.012, 0.010, 0.13, emX + 0.19, 1.095, emZ + 0.01, mats.walnutWood, 12, 0, Math.PI / 2)); // Walnut portafilter handle!
    g.add(cyl(0.005, 0.005, 0.14, emX + 0.125, 1.055, emZ - 0.095, chrome, 10, 0.15, 0));       // Steam wand
    g.add(cyl(0.028, 0.022, 0.055, emX + 0.12, 0.990, emZ, mats.ceramicWhite, 14));             // Espresso cup on drip tray
    // Stacked warm ceramic latte cups on top cup-warmer deck
    g.add(cyl(0.032, 0.026, 0.062, emX - 0.03, 1.298, emZ - 0.06, mats.ceramicWhite, 14));
    g.add(cyl(0.032, 0.026, 0.062, emX - 0.03, 1.298, emZ + 0.06, mats.carpentryTaupe, 14));

    // Matching Burr Coffee Grinder (next to espresso machine at Z = 5.34)
    g.add(box(5.84, 0.915, 5.26, 5.99, 1.135, 5.41, mats.matteBlack));
    g.add(cyl(0.062, 0.032, 0.13, 5.915, 1.20, 5.335, mats.windowGlass, 16)); // Clear coffee bean hopper
    g.add(cyl(0.064, 0.064, 0.016, 5.915, 1.268, 5.335, mats.matteBlack, 16));

    // Stylish Coffee Canisters, Wooden Serving Tray & Pour-Over Kettle (Z = 6.02..6.42)
    g.add(box(5.85, 0.915, 6.00, 6.13, 0.932, 6.38, oak)); // Oak serving tray
    g.add(cyl(0.052, 0.052, 0.135, 5.95, 1.00, 6.10, mats.carpentryWhite, 16));
    g.add(cyl(0.053, 0.053, 0.018, 5.95, 1.074, 6.10, oak, 16));
    g.add(cyl(0.048, 0.048, 0.115, 5.95, 0.99, 6.24, mats.carpentrySage, 16));
    g.add(cyl(0.049, 0.049, 0.018, 5.95, 1.054, 6.24, oak, 16));
    // Gooseneck matte-black electric kettle on North end of coffee counter (Z = 5.02)
    g.add(cyl(0.068, 0.075, 0.155, 5.96, 1.00, 5.00, mats.matteBlack, 18));
    g.add(cyl(0.078, 0.078, 0.018, 5.96, 0.924, 5.00, dark, 18));

    // EXTENDED FULL-WIDTH FLOATING CHARCOAL PHOTO-FRAME SHELF (Z = bz0..bz1, Y = 1.56 m!)
    // Spans edge-to-edge so the Arabescato Sintered Stone Backsplash sits seamlessly between the shelf & countertop!
    const shY = 1.56, shZ0 = bz0, shZ1 = bz1, shD = 0.185;
    g.add(box(bx0, shY, shZ0, bx0 + shD, shY + 0.032, shZ1, mats.carpentryCharcoal));               // Sleek full-width charcoal ledge
    g.add(box(bx0 + shD - 0.016, shY + 0.032, shZ0, bx0 + shD, shY + 0.052, shZ1, mats.matteBlack)); // Matte-black lip
    g.add(box(bx0 + 0.026, shY - 0.009, shZ0 + 0.02, bx0 + 0.054, shY, shZ1 - 0.02, mats.warmLed, false, false)); // Full-width warm LED washing sintered stone!

    // Helper: Modern Standing Photo Frame leaning slightly against the wall (facing East +X!)
    const addPhotoFrame = (fz, fw, fh, frameMat, artMat, accentMat) => {
      const fg = new THREE.Group();
      fg.position.set(bx0 + 0.078, shY + 0.032, fz);
      fg.rotation.z = 0.085; // Gentle natural lean against the wall!
      const ft = 0.016, fd = 0.020;
      fg.add(box(-fd / 2, 0, -fw / 2, fd / 2, fh, fw / 2, frameMat));                         // Outer frame
      fg.add(box(fd / 2 - 0.002, ft, -fw / 2 + ft, fd / 2 + 0.003, fh - ft, fw / 2 - ft, mats.bedLinenWhite)); // Crisp mat board
      const mPad = Math.min(fw, fh) * 0.16;
      fg.add(box(fd / 2 + 0.002, mPad, -fw / 2 + mPad, fd / 2 + 0.006, fh - mPad, fw / 2 - mPad, artMat)); // Photo print
      if (accentMat) {
        fg.add(box(fd / 2 + 0.005, mPad + (fh - mPad * 2) * 0.15, -fw * 0.16, fd / 2 + 0.008, mPad + (fh - mPad * 2) * 0.62, fw * 0.18, accentMat));
      }
      g.add(fg);
    };

    // 5 Curated Photo Frames of varied proportions along the floating picture ledge + crystal glassware!
    addPhotoFrame(5.12, 0.24, 0.32, mats.matteBlack, mats.travertine, mats.cushionTerracotta);
    addPhotoFrame(5.42, 0.30, 0.22, mats.carpentryCharcoal, mats.carpentrySage, mats.walnutWood);
    addPhotoFrame(5.74, 0.26, 0.35, mats.matteBlack, mats.bedDuvetSand, mats.carpentryCharcoal);
    addPhotoFrame(6.02, 0.22, 0.28, mats.brushedGunmetal, mats.carpentryTaupe, mats.cushionOlive);
    // 3 Delicate Crystal Wine Glasses neatly arranged beside the frames (matches reference photo!)
    for (let gi = 0; gi < 3; gi++) {
      const gz = 6.24 + gi * 0.075;
      g.add(cyl(0.024, 0.024, 0.005, bx0 + 0.10, shY + 0.035, gz, mats.windowGlass, 14));
      g.add(cyl(0.003, 0.003, 0.080, bx0 + 0.10, shY + 0.076, gz, mats.windowGlass, 8));
      g.add(cyl(0.026, 0.018, 0.078, bx0 + 0.10, shY + 0.148, gz, mats.windowGlass, 14));
    }
    // Small ceramic pot + greenery accent on South end of picture ledge (Z = 6.47)
    g.add(cyl(0.042, 0.034, 0.085, bx0 + 0.10, shY + 0.074, 6.47, mats.ceramicWhite, 14));
    g.add(cyl(0.052, 0.025, 0.075, bx0 + 0.10, shY + 0.140, 6.47, mats.cushionOlive, 12));

    register('Coffee Bar Counter & Photo-Frame Shelf', 'Kitchen Cabinetry', 'Dining Area', g);
  }

  // ==========================================================================
  // 8. INTERACTIVE EXPANDABLE 4-TO-8 DINING TABLE & SCULPTURAL CHAIRS
  //    Centered in Dining Area: cx = 7.90 m, cz = 5.30 m (Y = 0.755 m)
  //    - Everyday 4-Seater Mode (Closed): 1,300 x 850 mm (X=7.25..8.55, Z=4.875..5.725)
  //      * Clearances: 1,027mm to Coffee Bar, 936mm to Peninsula, 1,280mm to Bed 3 corridor!
  //    - Guest Hosting Mode (Click to Expand!): 1,900 x 850 mm (X=6.95..8.85, Z=4.875..5.725)
  //      * Tabletop halves & legs smoothly glide +/-300mm outward
  //      * Hidden 600mm butterfly center leaf rises flush into tabletop
  //      * 4 everyday chairs glide outward + 4 guest chairs slide smoothly into place (8 seats total!)
  // ==========================================================================
  {
    const g = new THREE.Group();
    const cx = 7.90, cz = 5.30;
    const oak = mats.oakWood;
    const walnut = mats.walnutWood;
    const boucle = mats.boucleCream;
    const dark = mats.matteBlack;
    const topY0 = 0.720, topY1 = 0.755; // 755 mm ergonomic dining height
    const halfW = 0.650; // Closed total width = 1,300 mm (each half = 650 mm)
    const halfD = 0.425; // Total depth = 850 mm
    const extHalf = 0.300; // Each half extends 300 mm outward -> total +600 mm = 1,900 mm!

    const tableRoot = new THREE.Group();
    tableRoot.position.set(cx, 0, cz);
    g.add(tableRoot);

    // Central Telescopic Under-Frame Rail (stays stationary at center, concealed under tabletop!)
    tableRoot.add(box(-0.58, topY0 - 0.048, -0.26, 0.58, topY0 - 0.008, -0.22, dark));
    tableRoot.add(box(-0.58, topY0 - 0.048, 0.22, 0.58, topY0 - 0.008, 0.26, dark));

    // Helper: Beveled Rounded-Outer-End Sintered Stone Half-Slab (eliminates boxy sharp 90° edges!)
    const makeHalfStoneTop = (isRight) => {
      const r = 0.095;
      const sh = new THREE.Shape();
      if (!isRight) {
        // West half: X = -halfW .. 0, rounded at West corners (-halfW, +-halfD), crisp butt-joint at X = 0!
        sh.moveTo(0, -halfD);
        sh.lineTo(-halfW + r, -halfD);
        sh.quadraticCurveTo(-halfW, -halfD, -halfW, -halfD + r);
        sh.lineTo(-halfW, halfD - r);
        sh.quadraticCurveTo(-halfW, halfD, -halfW + r, halfD);
        sh.lineTo(0, halfD);
        sh.closePath();
      } else {
        // East half: X = 0 .. +halfW, rounded at East corners (+halfW, +-halfD), crisp butt-joint at X = 0!
        sh.moveTo(0, -halfD);
        sh.lineTo(halfW - r, -halfD);
        sh.quadraticCurveTo(halfW, -halfD, halfW, -halfD + r);
        sh.lineTo(halfW, halfD - r);
        sh.quadraticCurveTo(halfW, halfD, halfW - r, halfD);
        sh.lineTo(0, halfD);
        sh.closePath();
      }
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth: (topY1 - topY0) - 0.008,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 3,
        curveSegments: 20,
      });
      // Normalize planar UVs so photorealistic sintered stone texture maps seamlessly across the slab!
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + halfW) / (halfW * 2), (pos.getY(i) + halfD) / (halfD * 2));
      }
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mats.sinteredStoneDining);
      m.position.y = topY0 + 0.004;
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // Sculpted Architectural Angled Trapezoid Leg Pair (matches reference photo's sleek modern base!)
    const addSculptedLegEnd = (parent, xBase, dirX) => {
      const legMat = mats.carpentryCharcoal;
      const footMat = mats.brushedGunmetal;
      // Sleek tapered A-frame / trapezoid angled side legs + slim bottom floor runner bar
      const addStrut = (xA, yA, zA, xB, yB, zB, rad = 0.020) => {
        const a = new THREE.Vector3(xA, yA, zA);
        const b = new THREE.Vector3(xB, yB, zB);
        const d = new THREE.Vector3().subVectors(b, a);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, d.length(), 14), legMat);
        m.position.copy(a).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
      };
      const xTop = xBase;
      const xBot = xBase - dirX * 0.14;
      addStrut(xTop, topY0 - 0.01, -halfD + 0.11, xBot, 0.02, -halfD + 0.18, 0.022);
      addStrut(xTop, topY0 - 0.01,  halfD - 0.11, xBot, 0.02,  halfD - 0.18, 0.022);
      // Connecting low architectural floor crossbar
      parent.add(box(xBot - 0.022, 0.006, -halfD + 0.17, xBot + 0.022, 0.036, halfD - 0.17, footMat));
    };

    // Left Half (slides -0.30m West when expanding) — Rounded Warm Breccia Sintered Stone Top + Sculpted Base!
    const leftHalf = new THREE.Group();
    leftHalf.add(makeHalfStoneTop(false));
    leftHalf.add(box(-halfW + 0.10, topY0 - 0.034, -halfD + 0.12, -0.02, topY0, halfD - 0.12, dark));
    addSculptedLegEnd(leftHalf, -halfW + 0.15, -1);
    tableRoot.add(leftHalf);

    // Right Half (slides +0.30m East when expanding) — Matching Rounded Warm Breccia Sintered Stone Top!
    const rightHalf = new THREE.Group();
    rightHalf.add(makeHalfStoneTop(true));
    rightHalf.add(box(0.02, topY0 - 0.034, -halfD + 0.12, halfW - 0.10, topY0, halfD - 0.12, dark));
    addSculptedLegEnd(rightHalf, halfW - 0.15, 1);
    tableRoot.add(rightHalf);

    // Hidden 600mm Butterfly Center Extension Leaf (matching Warm Breccia Sintered Stone — ZERO fluted oak!)
    const centerLeaf = new THREE.Group();
    centerLeaf.add(box(-extHalf + 0.002, topY0, -halfD, extHalf - 0.002, topY1, halfD, mats.sinteredStoneDining));
    centerLeaf.position.y = -0.055;
    centerLeaf.scale.set(0.01, 1, 0.96);
    centerLeaf.visible = false;
    tableRoot.add(centerLeaf);

    // Cozy Real-Life Dining Table Styling: Dark Tray + Fresh White Floral Bouquet in Glass Vase + 4 Place Settings!
    tableRoot.add(box(-0.17, topY1, -0.11, 0.17, topY1 + 0.016, 0.11, mats.carpentryCharcoal)); // Center serving tray
    // Clear glass cylinder vase + soft olive stems + blooming creamy-white hydrangea/rose clusters!
    tableRoot.add(cyl(0.048, 0.054, 0.17, 0.0, topY1 + 0.10, 0.0, mats.windowGlass, 18));
    const floralOffsets = [
      [-0.035, 0.22, -0.025, 0.036, mats.bedLinenWhite],
      [0.038,  0.23,  0.020, 0.038, mats.ceramicWhite],
      [0.002,  0.25, -0.005, 0.042, mats.bedLinenWhite],
      [-0.028, 0.20,  0.040, 0.032, mats.ceramicWhite],
      [0.042,  0.20, -0.038, 0.030, mats.bedLinenWhite],
      [-0.068, 0.18,  0.008, 0.034, mats.cushionOlive],
      [0.068,  0.19,  0.012, 0.032, mats.cushionOlive],
      [0.005,  0.18,  0.062, 0.030, mats.cushionOlive],
      [-0.010, 0.19, -0.062, 0.030, mats.cushionOlive],
    ];
    for (const [fx, fy, fz, fr, fm] of floralOffsets) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(fr, 12, 10), fm);
      fl.position.set(fx, topY1 + fy, fz);
      fl.castShadow = true;
      tableRoot.add(fl);
    }
    // 4 Refined Ceramic Dinner Plates + Folded Warm Linen Napkins + Wine Glasses (brings warmth & life like reference photo!)
    for (const [px, pz] of [[-0.34, -0.24], [0.34, -0.24], [-0.34, 0.24], [0.34, 0.24]]) {
      tableRoot.add(cyl(0.105, 0.095, 0.010, px, topY1 + 0.005, pz, mats.ceramicWhite, 22));
      tableRoot.add(cyl(0.072, 0.068, 0.012, px, topY1 + 0.014, pz, mats.bedLinenWhite, 20));
      // Delicate wine glass beside each setting
      const gx = px + (px < 0 ? 0.13 : -0.13);
      const gz = pz + (pz < 0 ? 0.05 : -0.05);
      tableRoot.add(cyl(0.024, 0.024, 0.004, gx, topY1 + 0.002, gz, mats.windowGlass, 12));
      tableRoot.add(cyl(0.003, 0.003, 0.075, gx, topY1 + 0.040, gz, mats.windowGlass, 8));
      tableRoot.add(cyl(0.026, 0.016, 0.075, gx, topY1 + 0.110, gz, mats.windowGlass, 14));
    }

    // Sculpted Plush Curved-Back Luxury Dining Chair — Dark Grey Upholstered Leather/Fabric!
    const makeDiningChair = (rotY) => {
      const ch = new THREE.Group();
      ch.rotation.y = rotY;
      const legMat = mats.carpentryCharcoal;
      const uphMat = mats.diningChairDarkGrey;

      // 4 Graceful Slightly Splayed Slim Tapered Legs
      const cLegs = [
        [-0.17, -0.16, -0.205, -0.205],
        [ 0.17, -0.16,  0.205, -0.205],
        [-0.17,  0.16, -0.205,  0.195],
        [ 0.17,  0.16,  0.205,  0.195],
      ];
      for (const [tx, tz, bx, bz] of cLegs) {
        const a = new THREE.Vector3(tx, 0.43, tz);
        const b = new THREE.Vector3(bx, 0.0, bz);
        const d = new THREE.Vector3().subVectors(b, a);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, d.length(), 10), legMat);
        leg.position.copy(a).addScaledVector(d, 0.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        leg.castShadow = true;
        ch.add(leg);
      }

      // Plush Rounded-Pill Upholstered Seat Cushion (beveled ExtrudeGeometry — ZERO blocky square edges!)
      const sSh = new THREE.Shape();
      const sw = 0.215, sd = 0.205, sr = 0.085;
      sSh.moveTo(-sw + sr, -sd);
      sSh.lineTo(sw - sr, -sd);
      sSh.quadraticCurveTo(sw, -sd, sw, -sd + sr);
      sSh.lineTo(sw, sd - sr);
      sSh.quadraticCurveTo(sw, sd, sw - sr, sd);
      sSh.lineTo(-sw + sr, sd);
      sSh.quadraticCurveTo(-sw, sd, -sw, sd - sr);
      sSh.lineTo(-sw, -sd + sr);
      sSh.quadraticCurveTo(-sw, -sd, -sw + sr, -sd);
      const seatGeo = new THREE.ExtrudeGeometry(sSh, {
        depth: 0.052, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 4, curveSegments: 16,
      });
      seatGeo.rotateX(-Math.PI / 2);
      const seat = new THREE.Mesh(seatGeo, uphMat);
      seat.position.y = 0.428;
      seat.castShadow = true;
      seat.receiveShadow = true;
      ch.add(seat);

      // Curved Wrap-Around Plush Crescent Backrest (sweeps smoothly around rear -Z edge like the photo!)
      const rOut = 0.242, rIn = 0.186;
      const bSh = new THREE.Shape();
      // Arc centered at (0, 0) from angle 0.18*PI to 0.82*PI -> after rotateX(-PI/2) sits at rear (-Z) wrapping forward!
      const a0 = Math.PI * 0.16, a1 = Math.PI * 0.84;
      bSh.absarc(0, 0, rOut, a0, a1, false);
      bSh.absarc(0, 0, rIn, a1, a0, true);
      bSh.closePath();
      const backGeo = new THREE.ExtrudeGeometry(bSh, {
        depth: 0.175, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.014, bevelSegments: 4, curveSegments: 24,
      });
      backGeo.rotateX(-Math.PI / 2);
      const back = new THREE.Mesh(backGeo, uphMat);
      back.position.set(0, 0.595, 0.025);
      back.castShadow = true;
      back.receiveShadow = true;
      ch.add(back);

      // Sleek Matte-Black Rear Tubular Backrest Support Uprights + Wrap-Around Spine Bar (signature detail from photo!)
      for (const sx of [-0.155, 0.155]) {
        ch.add(cyl(0.011, 0.011, 0.24, sx, 0.54, -0.17, legMat, 10, -0.18, 0));
      }
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.228, 0.675, -0.055),
        new THREE.Vector3(-0.185, 0.675, -0.165),
        new THREE.Vector3( 0.000, 0.675, -0.225),
        new THREE.Vector3( 0.185, 0.675, -0.165),
        new THREE.Vector3( 0.228, 0.675, -0.055),
      ]);
      const wrapRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.010, 8, false), legMat);
      wrapRail.castShadow = true;
      ch.add(wrapRail);

      return ch;
    };

    // 4 Everyday Chairs (2 North facing +Z, 2 South facing -Z — smoothly slide outward when table expands!)
    const chairNW = makeDiningChair(0);        // Faces South (+Z) toward table
    const chairNE = makeDiningChair(0);
    const chairSW = makeDiningChair(Math.PI);  // Faces North (-Z) toward table
    const chairSE = makeDiningChair(Math.PI);
    chairNW.position.set(-0.32, 0, -0.52);
    chairNE.position.set(0.32, 0, -0.52);
    chairSW.position.set(-0.32, 0, 0.52);
    chairSE.position.set(0.32, 0, 0.52);
    tableRoot.add(chairNW, chairNE, chairSW, chairSE);

    // 4 Extra Guest Chairs (appear smoothly when expanded to 8-Seater Hosting Mode!)
    const guestN = makeDiningChair(0);               // Center North
    const guestS = makeDiningChair(Math.PI);         // Center South
    const guestW = makeDiningChair(Math.PI / 2);     // West Head (faces East +X)
    const guestE = makeDiningChair(-Math.PI / 2);    // East Head (faces West -X)
    const guestChairs = [
      { obj: guestN, start: [0, 0, -0.78], end: [0, 0, -0.54] },
      { obj: guestS, start: [0, 0, 0.78],  end: [0, 0, 0.54] },
      { obj: guestW, start: [-1.32, 0, 0], end: [-1.06, 0, 0] },
      { obj: guestE, start: [1.32, 0, 0],  end: [1.06, 0, 0] },
    ];
    for (const gc of guestChairs) {
      gc.obj.position.set(...gc.start);
      gc.obj.scale.setScalar(0.001);
      gc.obj.visible = false;
      tableRoot.add(gc.obj);
    }

    tagInteractive(tableRoot, 'dining_expandable_table');

    doors.push({
      id: 'dining_expandable_table',
      name: 'Expandable Dining Table (4 ↔ 8 Seater)',
      room: 'Dining Area',
      type: 'expandable_table',
      isOpen: false,
      progress: 0,
      get hint() {
        return this.isOpen
          ? 'Click to collapse Dining Table back to 4-Seater (1,300 × 850 mm)'
          : 'Click to expand Dining Table to 8-Seater Guest Mode (1,900 × 850 mm)';
      },
      toggle() { this.isOpen = !this.isOpen; },
      applyProgress(p) {
        // 1. Slide left & right table halves smoothly apart (+/-300 mm)
        leftHalf.position.x = -extHalf * p;
        rightHalf.position.x = extHalf * p;

        // 2. Pop up hidden 600mm center butterfly leaf flush with tabletop
        const leafP = THREE.MathUtils.clamp((p - 0.18) / 0.82, 0, 1);
        centerLeaf.visible = leafP > 0.01;
        centerLeaf.scale.set(Math.max(0.01, leafP), 1, 0.96 + 0.04 * leafP);
        centerLeaf.position.y = THREE.MathUtils.lerp(-0.055, 0, leafP);

        // 3. Glide everyday 4 chairs outward to make room for center guest chairs
        const outerX = THREE.MathUtils.lerp(0.32, 0.62, p);
        chairNW.position.x = -outerX;
        chairNE.position.x = outerX;
        chairSW.position.x = -outerX;
        chairSE.position.x = outerX;

        // 4. Smoothly reveal & slide 4 extra guest chairs into position (Total = 8 seats!)
        const chairP = THREE.MathUtils.clamp((p - 0.25) / 0.75, 0, 1);
        for (const gc of guestChairs) {
          gc.obj.visible = chairP > 0.02;
          gc.obj.scale.setScalar(Math.max(0.001, chairP));
          gc.obj.position.set(
            THREE.MathUtils.lerp(gc.start[0], gc.end[0], chairP),
            0,
            THREE.MathUtils.lerp(gc.start[2], gc.end[2], chairP)
          );
        }
      },
    });

    register('Expandable Dining Table & Chairs (4 ↔ 8 Seater)', 'Furniture & Decor', 'Dining Area', g);
  }

  // ==========================================================================
  // 9. SERVICE YARD FLIPPABLE WINDOW COFFEE COUNTER & TALL BAR CHAIR
  //    Mounted flush to West window wall (X = 4.295) just below the 1,000 mm window sill!
  //    - Span: Z = 6.96..8.08 (1,120 mm wide), Top Height = 980 mm (matches stepped detergent shelf!)
  //    - Folded Down (Default): Folds flush against wall (only ~33 mm thick!) & bar chair tucks neatly closer
  //    - Flipped Up (Click to Flip!): Smoothly flips 90° up to a 380 mm deep oak coffee counter with
  //      locking steel support brackets, warm ceramic coffee cup, and tall bar chair sliding into seating position!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const wallX = 4.295;
    const z0 = 6.96, z1 = 8.08; // 1,120 mm span under window (clears Bath 2 wall Z=6.661 & detergent shelf Z=8.215!)
    const topY = 0.980;         // Matches stepped detergent shelf (980 mm), 20 mm neatly under 1,000 mm window sill!
    const depth = 0.380;        // 380 mm comfortable coffee/laptop bar depth
    const thick = 0.026;
    const oak = mats.oakWood;
    const walnut = mats.walnutWood;
    const boucle = mats.boucleCream;
    const black = mats.matteBlack;
    const chrome = mats.brushedSteel;

    // Slim Wall-Mounted Oak Mounting Cleat & 2 Collapsible Steel Folding Brackets (flush to West wall X=4.295!)
    g.add(box(wallX, topY - 0.045, z0 + 0.02, wallX + 0.018, topY - 0.002, z1 - 0.02, walnut));
    const bracketZs = [z0 + 0.18, z1 - 0.18];
    const bracketArms = [];
    const bracketStruts = [];
    for (const bz of bracketZs) {
      // Fixed vertical steel rail on wall
      g.add(box(wallX, topY - 0.34, bz - 0.016, wallX + 0.014, topY - 0.025, bz + 0.016, black));
      // Hinged horizontal support arm (swings flush down at -90° with zero wall penetration!)
      const bPivot = new THREE.Group();
      bPivot.position.set(wallX + 0.020, topY - 0.028, bz);
      bPivot.add(box(0, -0.016, -0.011, depth - 0.05, 0, 0.011, black));
      bPivot.rotation.z = -Math.PI / 2;
      g.add(bPivot);
      bracketArms.push(bPivot);

      // Hinged diagonal locking brace pivoted at bottom of wall rail (folds straight vertical against wall at p=0!)
      const sPivot = new THREE.Group();
      sPivot.position.set(wallX + 0.014, topY - 0.30, bz);
      sPivot.add(box(-0.006, 0, -0.008, 0.006, 0.378, 0.008, black));
      sPivot.rotation.z = 0;
      sPivot.scale.y = 0.68;
      g.add(sPivot);
      bracketStruts.push(sPivot);
    }

    // Hinged Sintered-Stone Flippable Countertop Pivot (hinge at X = wallX + 0.020, Y = topY - thick/2)
    const flipPivot = new THREE.Group();
    flipPivot.position.set(wallX + 0.020, topY - thick / 2, (z0 + z1) / 2);
    const len = z1 - z0;
    flipPivot.add(box(0, -thick / 2, -len / 2, depth, thick / 2, len / 2, mats.sinteredStoneKitchen));
    flipPivot.add(box(depth - 0.010, -thick / 2, -len / 2, depth + 0.002, thick / 2, len / 2, black));
    for (const hz of [-len * 0.34, len * 0.34]) {
      flipPivot.add(cyl(0.009, 0.009, 0.06, 0.002, -thick / 2 - 0.004, hz, chrome, 10, Math.PI / 2, 0));
    }

    // Warm Ceramic Coffee Cup, Coaster & Small Plate (appear cleanly once flipped UP!)
    const coffeeProps = new THREE.Group();
    coffeeProps.add(cyl(0.052, 0.052, 0.008, depth * 0.52, thick / 2 + 0.004, -0.10, walnut, 16));         // Walnut coaster
    coffeeProps.add(cyl(0.038, 0.032, 0.082, depth * 0.52, thick / 2 + 0.049, -0.10, mats.ceramicWhite, 16)); // Coffee mug
    coffeeProps.add(cyl(0.033, 0.033, 0.005, depth * 0.52, thick / 2 + 0.082, -0.10, walnut, 14));         // Coffee crema top
    coffeeProps.add(cyl(0.085, 0.070, 0.014, depth * 0.50, thick / 2 + 0.007, 0.14, mats.travertine, 18)); // Pastry plate
    coffeeProps.visible = false;
    coffeeProps.scale.setScalar(0.001);
    flipPivot.add(coffeeProps);

    flipPivot.rotation.z = -Math.PI / 2; // Starts flush against the wall!
    g.add(flipPivot);

    // Accompany Tall Bar Chair (Seat H = 685 mm -> 295 mm knee clearance under 980 mm counter; Back H = 950 mm below window sill!)
    // Facing West (-X) toward the Service Yard window view!
    // Smoothly tucks closer to the wall (X = 4.64) when table is folded down, and glides to X = 4.88 when flipped UP!
    const barChair = new THREE.Group();
    const chairZ = 7.46; // Centered comfortably on window view, clearing BOTH North-folded bifold (Z=7.29..7.41) & extended laundry tray (Z=7.765)!
    const chairClosedX = 4.64;
    const chairOpenX = 4.88;
    barChair.position.set(chairClosedX, 0, chairZ);

    const seatY = 0.685;
    // 4 Slim Tapered Matte-Black Steel Bar Stool Legs (slightly splayed outward for stability!)
    const legSpecs = [
      [-0.16, -0.16, -0.19, -0.19],
      [0.16, -0.16, 0.19, -0.19],
      [-0.16, 0.16, -0.19, 0.19],
      [0.16, 0.16, 0.19, 0.19],
    ];
    for (const [tx, tz, bx, bz] of legSpecs) {
      const mx = (tx + bx) / 2, mz = (tz + bz) / 2;
      const leg = cyl(0.012, 0.010, seatY - 0.02, mx, (seatY - 0.02) / 2, mz, black, 10);
      leg.rotation.z = Math.atan2(bx - tx, seatY);
      leg.rotation.x = -Math.atan2(bz - tz, seatY);
      barChair.add(leg);
      barChair.add(cyl(0.012, 0.012, 0.032, bx, 0.016, bz, mats.brushedBrass, 10)); // Brass foot tips!
    }
    // Horizontal Footrest Stretcher Bars (Y = 0.24 m — ergonomic bar stool footrest!)
    barChair.add(box(-0.18, 0.23, -0.18, -0.162, 0.25, 0.18, black)); // Front footrest (West side!)
    barChair.add(box(0.162, 0.23, -0.18, 0.18, 0.25, 0.18, black));   // Rear stretcher
    barChair.add(box(-0.18, 0.23, -0.18, 0.18, 0.25, -0.162, black)); // North stretcher
    barChair.add(box(-0.18, 0.23, 0.162, 0.18, 0.25, 0.18, black));   // South stretcher
    // Matte-Black Steel Seat Base + Plush Warm Taupe-Leather Seat Cushion (matching Dining chairs — Minimal Wood!)
    barChair.add(box(-0.19, seatY - 0.028, -0.19, 0.19, seatY - 0.004, 0.19, black));
    barChair.add(box(-0.195, seatY - 0.004, -0.195, 0.195, seatY + 0.036, 0.195, mats.taupeLeather));
    // Sculpted Low Backrest on East (+X) side so sitter faces West (-X) out the window! (Top at Y = 0.955m, below 1.00m sill!)
    barChair.add(cyl(0.012, 0.012, 0.25, 0.175, seatY + 0.125, -0.16, black, 10));
    barChair.add(cyl(0.012, 0.012, 0.25, 0.175, seatY + 0.125, 0.16, black, 10));
    barChair.add(box(0.165, seatY + 0.15, -0.195, 0.20, seatY + 0.27, 0.195, mats.taupeLeather));
    barChair.add(box(0.148, seatY + 0.16, -0.175, 0.168, seatY + 0.26, 0.175, mats.taupeLeather));

    g.add(barChair);

    // Clicking either the flippable countertop, brackets, or bar chair flips the coffee bar up/down!
    tagInteractive(flipPivot, 'yard_flip_table');
    for (const ba of bracketArms) tagInteractive(ba, 'yard_flip_table');
    for (const bs of bracketStruts) tagInteractive(bs, 'yard_flip_table');
    tagInteractive(barChair, 'yard_flip_table');

    doors.push({
      id: 'yard_flip_table',
      name: 'Flippable Window Coffee Counter',
      room: 'Service Yard',
      type: 'expandable_table', // Reuses smooth 0..1 applyProgress animation loop!
      isOpen: false,
      progress: 0,
      get hint() {
        return this.isOpen
          ? 'Click to fold Window Coffee Counter flush against the wall'
          : 'Click to flip UP Window Coffee Counter (1,120 × 380 mm)';
      },
      toggle() { this.isOpen = !this.isOpen; },
      applyProgress(p) {
        // Flip tabletop & folding steel support brackets smoothly from -90° (flush) to 0° (horizontal!)
        const rotZ = THREE.MathUtils.lerp(-Math.PI / 2, 0, p);
        flipPivot.rotation.z = rotZ;
        for (const ba of bracketArms) ba.rotation.z = rotZ;
        // Swing diagonal locking brace smoothly from vertical wall rail (0°) out to 46.7° supporting arm!
        const strutRot = THREE.MathUtils.lerp(0, -0.815, p);
        const strutScale = THREE.MathUtils.lerp(0.68, 1.0, p);
        for (const bs of bracketStruts) {
          bs.rotation.z = strutRot;
          bs.scale.y = strutScale;
        }

        // Glide tall bar chair smoothly between tucked position (X=4.64) and seated coffee position (X=4.88)!
        barChair.position.x = THREE.MathUtils.lerp(chairClosedX, chairOpenX, p);

        // Reveal coffee cup & pastry plate cleanly once tabletop is nearly horizontal
        const cupP = THREE.MathUtils.clamp((p - 0.72) / 0.28, 0, 1);
        coffeeProps.visible = cupP > 0.02;
        coffeeProps.scale.setScalar(Math.max(0.001, cupP));
      },
    });

    register('Service Yard Flippable Coffee Counter & Bar Chair', 'Furniture & Decor', 'Service Yard', g);
  }

  // ==========================================================================
  // 9B. SERVICE YARD CORNER ROBOT VACUUM ALL-IN-ONE BASE STATION
  //     Tucked cleanly into the North-East Corner of the Service Yard (X = 5.19..5.60, Z = 6.67..7.18)!
  //     - Backed against Bath 2's solid North wall (Z = 6.661) & beside the East half-wall (X = 5.635, H = 915 mm)
  //     - 100% clear of Bifold Door (Z = 7.26..8.20, 80 mm North clearance!), Flippable Coffee Counter & Bar Chair!
  //     - Faces South (+Z) so robot vacuum rolls straight out into aisle and through the bifold doorway into Kitchen/Living!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const cx = 5.395; // Centered neatly in North-East corner (X = 5.195..5.595 -> 400 mm W, 40 mm crisp shadow gap off East wall!)
    const wallZ = 6.668;
    const dockW = 0.400; // 400 mm flagship All-in-One Omni Base Station width
    const dockD = 0.340; // 340 mm main tower depth (Z = 6.668..7.008)
    const dockH = 0.560; // 560 mm tower height (sits cleanly 355 mm below East fixed glass sill at 915 mm!)
    const bayH = 0.135;  // Open lower robot docking & mop-washing garage height

    const bodyWhite = mats.carpentryWhite;
    const trimDark = mats.carpentryCharcoal;
    const black = mats.matteBlack;
    const chrome = mats.brushedSteel;

    // Wall-mounted Waterproof 13A Power Socket & Slim Cord behind/beside Dock on North Wall (Z = 6.661)
    g.add(box(cx - 0.25, 0.34, wallZ - 0.007, cx - 0.16, 0.43, wallZ + 0.012, bodyWhite));
    g.add(box(cx - 0.235, 0.365, wallZ + 0.010, cx - 0.175, 0.405, wallZ + 0.018, trimDark));

    // A) Main All-in-One Self-Emptying & Auto-Mop-Washing Dock Tower (Roborock / Dreame Flagship Aesthetic!)
    //    Solid back & side cheek walls forming the recessed lower robot docking bay (Y = 0.02..0.135)
    g.add(box(cx - dockW / 2, 0.0, wallZ, cx + dockW / 2, 0.022, wallZ + dockD, trimDark)); // Weighted base plate
    g.add(box(cx - dockW / 2, 0.022, wallZ, cx + dockW / 2, dockH, wallZ + 0.085, bodyWhite)); // Rear tower core
    g.add(box(cx - dockW / 2, 0.022, wallZ, cx - dockW / 2 + 0.036, bayH, wallZ + dockD, bodyWhite)); // West bay cheek
    g.add(box(cx + dockW / 2 - 0.036, 0.022, wallZ, cx + dockW / 2, bayH, wallZ + dockD, bodyWhite)); // East bay cheek
    // Upper Main Housing (Clean Water Tank + Dirty Water Tank + Auto-Empty Dust Bag Compartment, Y = 0.135..0.545)
    g.add(box(cx - dockW / 2, bayH, wallZ, cx + dockW / 2, dockH - 0.014, wallZ + dockD, bodyWhite));
    // Flush Top Water-Tank Access Lid with subtle dark perimeter reveal seam
    g.add(box(cx - dockW / 2 + 0.006, dockH - 0.016, wallZ + 0.006, cx + dockW / 2 - 0.006, dockH - 0.008, wallZ + dockD - 0.006, trimDark, false, false));
    g.add(box(cx - dockW / 2 + 0.004, dockH - 0.008, wallZ + 0.004, cx + dockW / 2 - 0.004, dockH, wallZ + dockD - 0.004, bodyWhite));
    // Front Sculpted Vertically-Ribbed Dust-Bag Cover Plate + Subtle Champagne/Silver Accent Strip + Soft White Status LED!
    const frontZ = wallZ + dockD;
    g.add(box(cx - dockW / 2 + 0.018, bayH + 0.018, frontZ - 0.004, cx + dockW / 2 - 0.018, dockH - 0.065, frontZ + 0.008, mats.travertine));
    for (let rx = cx - 0.155; rx <= cx + 0.156; rx += 0.024) {
      g.add(box(rx - 0.003, bayH + 0.024, frontZ + 0.006, rx + 0.003, dockH - 0.072, frontZ + 0.012, bodyWhite, false, false));
    }
    // Sleek dark horizontal IR docking sensor & status light strip right above the docking bay
    g.add(box(cx - dockW / 2 + 0.016, bayH + 0.002, frontZ - 0.002, cx + dockW / 2 - 0.016, bayH + 0.018, frontZ + 0.009, black, false, false));
    g.add(box(cx - 0.036, dockH - 0.044, frontZ - 0.001, cx + 0.036, dockH - 0.036, frontZ + 0.008, mats.warmLed, false, false)); // Soft standby LED bar

    // B) Dark Sloped Entry / Mop-Wash Boarding Ramp extending South to Z = 7.175 (85 mm clear of Bifold Door at Z = 7.26!)
    const rampZ0 = frontZ;
    const rampZ1 = frontZ + 0.165; // Ends at Z = 7.173 m!
    g.add(box(cx - dockW / 2 + 0.006, 0.0, rampZ0, cx + dockW / 2 - 0.006, 0.014, rampZ1 - 0.035, trimDark, false, true));
    g.add(box(cx - dockW / 2 + 0.010, 0.0, rampZ1 - 0.035, cx + dockW / 2 - 0.010, 0.007, rampZ1, trimDark, false, true));
    // Tactile wheel traction ridges on ramp
    for (const rSide of [-0.115, 0.115]) {
      for (let rz = rampZ0 + 0.022; rz <= rampZ1 - 0.022; rz += 0.022) {
        g.add(box(cx + rSide - 0.028, 0.013, rz - 0.003, cx + rSide + 0.028, 0.017, rz + 0.003, black, false, false));
      }
    }

    // C) Docked Round Flagship LiDAR Robot Vacuum (Ø350 mm x 94 mm, nestled cleanly on the docking tray!)
    const vacR = 0.172;
    const vacZ = frontZ - 0.015; // Half tucked into auto-wash bay, half proudly visible on ramp (extends to Z = 7.165!)
    const vacY0 = 0.018;
    // Lower charcoal shock-absorbing bumper skirt + outer chassis
    g.add(cyl(vacR, vacR, 0.056, cx, vacY0 + 0.028, vacZ, trimDark, 28));
    // Sleek matte warm-white top cover disc with brushed metallic trim bezel
    g.add(cyl(vacR - 0.006, vacR - 0.002, 0.024, cx, vacY0 + 0.068, vacZ, bodyWhite, 28));
    g.add(cyl(vacR - 0.016, vacR - 0.016, 0.004, cx, vacY0 + 0.081, vacZ, chrome, 28));
    // Signature raised 360° LDS LiDAR laser navigation turret on top
    g.add(cyl(0.048, 0.050, 0.020, cx, vacY0 + 0.090, vacZ - 0.015, black, 20));
    g.add(cyl(0.044, 0.044, 0.006, cx, vacY0 + 0.101, vacZ - 0.015, bodyWhite, 20));
    // Front AI obstacle-avoidance camera window facing South (+Z)
    g.add(box(cx - 0.036, vacY0 + 0.016, vacZ + vacR - 0.006, cx + 0.036, vacY0 + 0.044, vacZ + vacR + 0.004, black, false, false));
    // Subtle glowing power button ring on front top deck
    g.add(cyl(0.011, 0.011, 0.004, cx, vacY0 + 0.082, vacZ + 0.095, mats.warmLed, 14));

    register('Service Yard Robot Vacuum Base Station', 'Appliances', 'Service Yard', g);
  }

  // ==========================================================================
  // 10. BEDROOM 3 INTERACTIVE 3-STAGE PRIVACY BLINDS ON L-SHAPED FIXED GLASS PANEL
  //     Covers BOTH East arm (behind Sofa: X=9.14, Z=2.34..3.48) and South arm (Corridor: Z=3.49, X=7.53..9.14)
  //     3-Click Interaction:
  //       Stage 0 (Default): Raised cleanly into top pelmet (full daylight)
  //       1st Click (Stage 1): Lowered with horizontal open slats (filtered daylight)
  //       2nd Click (Stage 2): Slats tilt 85° FULLY CLOSED (overlapping 46mm slats -> 100% solid privacy!)
  //       3rd Click (Stage 0): Smoothly opens slats & raises back up!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const yTop = 2.070, yBot = 1.035;
    const headMat = mats.carpentryWhite;
    const slatMat = mats.carpentryTaupe;
    const cordMat = mats.carpentryCharcoal;

    // Top concealed pelmet headrails along both East & South arms of the L-glass panel
    const ex = 9.138, ez0 = 2.345, ez1 = 3.490;
    const sz = 3.490, sx0 = 7.535, sx1 = 9.152;
    g.add(box(ex - 0.028, yTop - 0.036, ez0, ex + 0.022, yTop + 0.004, ez1, headMat));
    g.add(box(sx0, yTop - 0.036, sz - 0.028, sx1, yTop + 0.004, sz + 0.022, headMat));

    // Invisible lightweight click hit-plane over glass interior so user can click anywhere on the glass to cycle blinds!
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false });
    g.add(box(ex - 0.032, yBot, ez0, ex - 0.028, yTop, ez1, hitMat, false, false));
    g.add(box(sx0, yBot, sz - 0.032, sx1, yTop, sz - 0.028, hitMat, false, false));

    // 24 Overlapping 46 mm Venetian Slats + Weighted Bottom Bar on BOTH Arms!
    // Pitch when lowered = 993mm / 24 = 41.4 mm; 46 mm slat tilted to 85° overlaps by 4.4 mm -> 100% solid privacy!
    const slatCount = 24;
    const eastSlats = [];
    const southSlats = [];
    const fullDrop = (yTop - 0.042) - yBot;
    const stackedDrop = 0.072; // Tight top stack when raised

    for (let i = 0; i < slatCount; i++) {
      const frac = (i + 1) / slatCount;
      const isBottomBar = i === slatCount - 1;
      const sh = isBottomBar ? 0.016 : 0.0045;
      const sd = isBottomBar ? 0.030 : 0.046;
      const mat = isBottomBar ? headMat : slatMat;

      // Build slat centered on its own pivot so rotating around Z (East) or X (South) tilts cleanly in place!
      const es = new THREE.Mesh(new THREE.BoxGeometry(sd, sh, (ez1 - ez0) - 0.012), mat);
      es.position.set(ex, (yTop - 0.042) - frac * stackedDrop, (ez0 + ez1) / 2);
      es.castShadow = true;
      es.receiveShadow = true;
      g.add(es);
      eastSlats.push({ mesh: es, frac, isBottomBar });

      const ss = new THREE.Mesh(new THREE.BoxGeometry((sx1 - sx0) - 0.012, sh, sd), mat);
      ss.position.set((sx0 + sx1) / 2, (yTop - 0.042) - frac * stackedDrop, sz);
      ss.castShadow = true;
      ss.receiveShadow = true;
      g.add(ss);
      southSlats.push({ mesh: ss, frac, isBottomBar });
    }

    // Thin vertical ladder cords that stretch cleanly down with the bottom bar
    const cordMeshes = [];
    for (const cz of [ez0 + 0.22, ez1 - 0.22]) {
      const cm = new THREE.Mesh(new THREE.BoxGeometry(0.003, 1, 0.003), cordMat);
      cm.position.set(ex - 0.002, yTop - 0.042 - stackedDrop / 2, cz);
      cm.scale.y = stackedDrop;
      g.add(cm);
      cordMeshes.push(cm);
    }
    for (const cx of [sx0 + 0.24, (sx0 + sx1) / 2, sx1 - 0.24]) {
      const cm = new THREE.Mesh(new THREE.BoxGeometry(0.003, 1, 0.003), cordMat);
      cm.position.set(cx, yTop - 0.042 - stackedDrop / 2, sz - 0.002);
      cm.scale.y = stackedDrop;
      g.add(cm);
      cordMeshes.push(cm);
    }

    tagInteractive(g, 'bed3_glass_blinds');

    doors.push({
      id: 'bed3_glass_blinds',
      name: 'Bedroom 3 L-Glass Privacy Blinds',
      room: 'Bedroom 3 (Study)',
      type: 'custom',
      stage: 0, // 0 = Raised Open, 1 = Lowered Horizontal (Filtered Light), 2 = Lowered Tilted FULLY CLOSED!
      dropProgress: 0,
      tiltProgress: 0,
      get hint() {
        if (this.stage === 0) return 'Click (1/3) to LOWER Bedroom 3 L-Glass Blinds (slats open)';
        if (this.stage === 1) return 'Click (2/3) to TILT Bedroom 3 L-Glass Blinds FULLY CLOSED';
        return 'Click (3/3) to RAISE Bedroom 3 L-Glass Blinds back up';
      },
      toggle() {
        this.stage = (this.stage + 1) % 3;
      },
      update(dt) {
        const targetDrop = (this.stage >= 1 || this.tiltProgress > 0.08) ? 1 : 0;
        const targetTilt = this.stage === 2 ? 1 : 0;
        const dDiff = targetDrop - this.dropProgress;
        const tDiff = targetTilt - this.tiltProgress;
        if (Math.abs(dDiff) < 0.001 && Math.abs(tDiff) < 0.001) return;

        this.dropProgress += dDiff * Math.min(1, dt * 6.5);
        this.tiltProgress += tDiff * Math.min(1, dt * 8.0);

        const drop = THREE.MathUtils.lerp(stackedDrop, fullDrop, this.dropProgress);
        // Horizontal open slats (0.08 rad) in Stage 1 -> Fully overlapping vertical shut (1.48 rad ≈ 85°) in Stage 2!
        const tilt = THREE.MathUtils.lerp(0.06, 1.48, this.tiltProgress);

        for (const s of eastSlats) {
          s.mesh.position.y = (yTop - 0.042) - s.frac * drop;
          if (!s.isBottomBar) s.mesh.rotation.z = tilt;
        }
        for (const s of southSlats) {
          s.mesh.position.y = (yTop - 0.042) - s.frac * drop;
          if (!s.isBottomBar) s.mesh.rotation.x = -tilt;
        }
        for (const cm of cordMeshes) {
          cm.scale.y = Math.max(0.01, drop);
          cm.position.y = (yTop - 0.042) - drop / 2;
        }
      },
    });

    register('Bedroom 3 L-Glass Privacy Blinds (3-Stage Interactive)', 'Architecture & Millwork', 'Bedroom 3 (Study)', g);
  }

  // ==========================================================================
  // 10B. BEDROOM 3 INTERACTIVE CEILING-TO-FLOOR S-FOLD CURTAINS (North Window)
  //      Wall-to-wall recessed ceiling track (X=6.24..8.90, Z=0.25, Y=2.57..2.60)
  //      Drapes ceiling-to-floor hovering cleanly 25 mm above floor (Y = 0.025..2.565 m)!
  //      Click to draw CLOSED across the entire window or OPEN neatly into the side stacks!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const xMin = 6.245, xMax = 8.895, xMid = (xMin + xMax) / 2; // 2,650 mm full wall-to-wall span!
    const zTrack = 0.255;
    const yTop = 2.565, yBot = 0.025; // Clean 25 mm hover above oak floor!
    const curH = yTop - yBot;
    const halfSpan = (xMax - xMin) / 2; // 1,325 mm per curtain panel when closed

    // Slim white ceiling curtain track & recessed pelmet rail
    g.add(box(xMin, 2.572, zTrack - 0.038, xMax, H, zTrack + 0.038, mats.carpentryWhite));
    g.add(box(xMin, 2.562, zTrack - 0.010, xMax, 2.574, zTrack + 0.010, mats.carpentryCharcoal));

    // Build realistic pleated S-fold fabric panel anchored at local x = 0 extending to x = +dir * halfSpan
    const buildPleatedCurtain = (dir) => {
      const grp = new THREE.Group();
      const folds = 12;
      const segW = halfSpan / folds;
      const amp = 0.044; // Soft S-fold ripple depth (stays inside Z = 0.21..0.30, clearing window & desks!)
      for (let i = 0; i < folds; i++) {
        const x0 = dir * (i * segW);
        const x1 = dir * ((i + 1) * segW);
        const zA = i % 2 === 0 ? -amp : amp;
        const zB = i % 2 === 0 ? amp : -amp;
        const dx = x1 - x0;
        const dz = zB - zA;
        const w = Math.hypot(dx, dz) + 0.008;
        const ang = Math.atan2(-dz, dx);
        const pleatMat = i % 2 === 0 ? mats.bedLinenWhite : mats.carpentryTaupe; // Subtle warm fold shading!
        const strip = new THREE.Mesh(new THREE.BoxGeometry(w, curH, 0.010), pleatMat);
        strip.position.set((x0 + x1) / 2, yBot + curH / 2, (zA + zB) / 2);
        strip.rotation.y = ang;
        strip.castShadow = true;
        strip.receiveShadow = true;
        grp.add(strip);
      }
      return grp;
    };

    const leftPanel = buildPleatedCurtain(1);
    leftPanel.position.set(xMin, 0, zTrack);
    const rightPanel = buildPleatedCurtain(-1);
    rightPanel.position.set(xMax, 0, zTrack);

    // Default OPEN state: stacked neatly at sides (scaleX = 0.25 -> ~330 mm stack clearing the 6.56..8.48 window!)
    const openScale = 0.25;
    leftPanel.scale.x = openScale;
    rightPanel.scale.x = openScale;
    g.add(leftPanel, rightPanel);

    tagInteractive(g, 'bed3_curtains');

    doors.push({
      id: 'bed3_curtains',
      name: 'Bedroom 3 Ceiling-to-Floor Curtains',
      room: 'Bedroom 3 (Study)',
      type: 'expandable_table',
      isOpen: false, // false = Drawn Open (Stacked at sides), true = Drawn Closed (Full window cover)
      progress: 0,
      get hint() {
        return this.isOpen
          ? 'Click to OPEN Bedroom 3 Ceiling-to-Floor Curtains'
          : 'Click to CLOSE Bedroom 3 Ceiling-to-Floor Curtains';
      },
      toggle() { this.isOpen = !this.isOpen; },
      applyProgress(p) {
        const sx = THREE.MathUtils.lerp(openScale, 1.0, p);
        leftPanel.scale.x = sx;
        rightPanel.scale.x = sx;
      },
    });

    register('Bedroom 3 Ceiling-to-Floor Curtains (Interactive)', 'Architecture & Millwork', 'Bedroom 3 (Study)', g);
  }

  // ==========================================================================
  // 10C. INTERACTIVE CEILING-TO-FLOOR CURTAINS FOR LIVING ROOM, BEDROOM 2 & MAIN BEDROOM
  //      All tracks tucked invisibly inside the hollow recessed ceiling pelmets (Y = 2.57 m)
  //      draping smoothly to 25 mm above the floor!
  //      - Living Room: Translucent Sheer Day Curtains (starts drawn CLOSED filtering daylight; click to open/close!)
  //      - Bedroom 2: Warm Cashmere-Linen S-Fold Curtains (starts neatly framed open; click to draw closed/open!)
  //      - Main Bedroom: Heavy Hotel-Grade Espresso-Taupe Blackout Curtains + Inner Sheer Day Layer (click to draw closed/open!)
  // ==========================================================================
  {
    const addPelmetCurtainSet = ({
      id, name, room,
      xMin, xMax, zTrack,
      matA, matB,
      folds = 14, amp = 0.042, thick = 0.010,
      openScale = 0.24,
      initiallyClosed = false,
      castShadow = true,
      addInnerSheer = false,
    }) => {
      const g = new THREE.Group();
      const yTop = 2.565, yBot = 0.025;
      const curH = yTop - yBot;
      const halfSpan = (xMax - xMin) / 2;

      // Slim concealed ceiling track tucked invisibly inside the hollow recessed pelmet pocket
      g.add(box(xMin, 2.566, zTrack - 0.014, xMax, 2.586, zTrack + 0.014, mats.carpentryCharcoal, false, false));

      const buildPleatPanel = (dir, m1, m2, zAmp, pThick, cast) => {
        const grp = new THREE.Group();
        const segW = halfSpan / folds;
        for (let i = 0; i < folds; i++) {
          const x0 = dir * (i * segW);
          const x1 = dir * ((i + 1) * segW);
          const zA = i % 2 === 0 ? -zAmp : zAmp;
          const zB = i % 2 === 0 ? zAmp : -zAmp;
          const dx = x1 - x0;
          const dz = zB - zA;
          const w = Math.hypot(dx, dz) + 0.008;
          const ang = Math.atan2(-dz, dx);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(w, curH, pThick), i % 2 === 0 ? m1 : m2);
          strip.position.set((x0 + x1) / 2, yBot + curH / 2, (zA + zB) / 2);
          strip.rotation.y = ang;
          strip.castShadow = cast;
          strip.receiveShadow = true;
          grp.add(strip);
        }
        return grp;
      };

      // Optional permanent soft sheer day-curtain backing behind Main Bedroom heavy blackout drapes!
      if (addInnerSheer) {
        const sheerZ = zTrack - 0.068;
        g.add(box(xMin, 2.566, sheerZ - 0.010, xMax, 2.584, sheerZ + 0.010, mats.carpentryWhite, false, false));
        const shL = buildPleatPanel(1, mats.sheerDayCurtain, mats.sheerDayCurtain, 0.026, 0.006, false);
        shL.position.set(xMin, 0, sheerZ);
        const shR = buildPleatPanel(-1, mats.sheerDayCurtain, mats.sheerDayCurtain, 0.026, 0.006, false);
        shR.position.set(xMax, 0, sheerZ);
        g.add(shL, shR);
      }

      const leftP = buildPleatPanel(1, matA, matB, amp, thick, castShadow);
      leftP.position.set(xMin, 0, zTrack);
      const rightP = buildPleatPanel(-1, matA, matB, amp, thick, castShadow);
      rightP.position.set(xMax, 0, zTrack);

      const initScale = initiallyClosed ? 1.0 : openScale;
      leftP.scale.x = initScale;
      rightP.scale.x = initScale;
      g.add(leftP, rightP);

      tagInteractive(g, id);
      doors.push({
        id, name, room,
        type: 'expandable_table',
        isOpen: initiallyClosed, // isOpen = true means DRAWN CLOSED (scale 1.0); false = OPEN (stacked neatly at sides)
        progress: initiallyClosed ? 1 : 0,
        get hint() {
          return this.isOpen ? `Click to OPEN ${name}` : `Click to CLOSE ${name}`;
        },
        toggle() { this.isOpen = !this.isOpen; },
        applyProgress(p) {
          const sx = THREE.MathUtils.lerp(openScale, 1.0, p);
          leftP.scale.x = sx;
          rightP.scale.x = sx;
        },
      });

      register(name, 'Architecture & Millwork', room, g);
    };

    // 1. Living Room Sheer Day Curtains (tucked cleanly inside hollow North pelmet pocket Z=1.52..1.72, starts drawn CLOSED!)
    addPelmetCurtainSet({
      id: 'living_day_curtains',
      name: 'Living Room Sheer Day Curtains (Interactive)',
      room: 'Living / Dining',
      xMin: 9.260, xMax: 12.350, zTrack: 1.625,
      matA: mats.sheerDayCurtain, matB: mats.sheerDayCurtain,
      folds: 16, amp: 0.042, thick: 0.007,
      openScale: 0.20, initiallyClosed: true, castShadow: false,
    });

    // 2. Bedroom 2 Ceiling-to-Floor Curtains (tucked cleanly inside hollow North pelmet pocket Z=0.16..0.335!)
    addPelmetCurtainSet({
      id: 'bed2_curtains',
      name: 'Bedroom 2 Ceiling-to-Floor Curtains (Interactive)',
      room: 'Bedroom 2',
      xMin: 3.430, xMax: 6.100, zTrack: 0.255,
      matA: mats.dimoutCurtainLight, matB: mats.dimoutCurtainFold,
      folds: 14, amp: 0.042, thick: 0.011,
      openScale: 0.25, initiallyClosed: false, castShadow: true,
    });

    // 3. Main Bedroom Heavy Blackout Curtains + Soft Inner Sheer Day Layer (tucked inside hollow pelmet pocket Z=0.16..0.345!)
    addPelmetCurtainSet({
      id: 'mbr_blackout_curtains',
      name: 'Main Bedroom Blackout Curtains (Interactive)',
      room: 'Main Bedroom',
      xMin: 0.320, xMax: 3.095, zTrack: 0.278,
      matA: mats.blackoutCurtain, matB: mats.blackoutCurtainFold,
      folds: 14, amp: 0.044, thick: 0.014,
      openScale: 0.26, initiallyClosed: false, castShadow: true,
      addInnerSheer: true,
    });
  }

  // ==========================================================================
  // 11. BEDROOM 3 DUAL-STUDY & SINGLE GUEST ROOM SUITE (X=6.229..9.122, Z=0.160..3.487)
  //     Optimized Singapore Interior Designer Layout:
  //     A) WEST WALL (X=6.229): Dual Independent Motorized Standing Desks side-by-side!
  //        - Desk 1 (North Z=0.22..1.52, 1,300x620mm): Full Desktop PC + 32" Ultrawide Monitor + Arm!
  //        - Desk 2 (South Z=1.62..2.82, 1,200x620mm): Open Laptop on Stand + 27" External Monitor!
  //        - 2 Ergonomic High-Back Mesh Task Chairs + 2 Interactive Rolling Pedestal Drawers!
  //        - Full-Width Overhead Wall Study Cabinets + Open Oak LED Shelf (Y=1.64..2.60, clears standing height!)
  //     B) EAST WALL (X=7.95..8.91, Z=0.20..2.22): Custom Platform Single Guest Bed (960x2,020mm)
  //        - Leaves 1,090 mm wide clear central spine between Desks & Bed!
  //        - 2 Deep Interactive Under-Bed Pull-Out Storage Drawers + Acoustic Oak Headboard + Reading Sconce!
  //     C) SOUTH-EAST CORNER UNDER L-GLASS (Y=0..0.98m): L-Shaped Low Credenza & Bedside Sideboard
  //        - Doubles as Guest Bedside Table + 4 Interactive Cupboards + Open Book Cubbies (zero glass blockage!)
  // ==========================================================================
  {
    const g = new THREE.Group();
    const oak = mats.oakWood;
    const walnut = mats.walnutWood;
    const taupe = mats.carpentryTaupe;
    const white = mats.carpentryWhite;
    const dark = mats.carpentryCharcoal;
    const black = mats.matteBlack;
    const chrome = mats.brushedSteel;
    const brass = mats.brushedBrass;
    const boucle = mats.boucleCream;
    const t = 0.018;

    // Helper: Ergonomic High-Back Mesh Task Chair facing West (-X) toward the West desk wall!
    const buildErgonomicChair = (cx, cz) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      // 5-Star caster wheelbase + central pneumatic column
      ch.add(cyl(0.024, 0.026, 0.34, 0, 0.24, 0, black, 14));
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const arm = box(-0.015, 0.055, 0, 0.015, 0.080, 0.28, dark);
        arm.rotation.y = ang;
        arm.position.set(Math.sin(ang) * 0.14, 0.068, Math.cos(ang) * 0.14);
        ch.add(arm);
        ch.add(cyl(0.026, 0.026, 0.024, Math.sin(ang) * 0.27, 0.026, Math.cos(ang) * 0.27, black, 10, 0, Math.PI / 2));
      }
      // Seat pan + breathable charcoal cushion
      ch.add(box(-0.24, 0.415, -0.24, 0.24, 0.468, 0.24, dark));
      ch.add(box(-0.22, 0.468, -0.22, 0.22, 0.492, 0.22, mats.bedDuvetWarmGrey));
      // Adjustable T-Armrests (North & South sides)
      for (const az of [-0.255, 0.255]) {
        ch.add(box(-0.02, 0.45, az - 0.015, 0.02, 0.65, az + 0.015, black));
        ch.add(box(-0.11, 0.64, az - 0.036, 0.13, 0.668, az + 0.036, dark));
      }
      // High-Back Ergonomic Mesh Backrest + Lumbar Bar + Headrest (on East +X side so user faces West -X!)
      ch.add(box(0.20, 0.44, -0.20, 0.24, 0.99, 0.20, black));
      ch.add(box(0.185, 0.48, -0.175, 0.21, 0.95, 0.175, mats.carpentryCharcoal)); // Mesh panel
      ch.add(box(0.165, 0.58, -0.15, 0.195, 0.66, 0.15, dark));                     // Lumbar pad
      ch.add(box(0.19, 0.99, -0.025, 0.225, 1.07, 0.025, black));                  // Headrest neck
      ch.add(box(0.16, 1.04, -0.13, 0.22, 1.15, 0.13, dark));                      // Contoured headrest!
      return ch;
    };

    // Helper: Motorized Height-Adjustable Standing Desk (Seated 730mm <-> Standing 1,140mm!)
    const buildAdjustableDesk = ({ id, name, z0, z1, frameMat, buildEquipmentFn }) => {
      const dGrp = new THREE.Group();
      const x0 = 6.245, x1 = 6.865; // 620 mm ergonomic desk depth
      const zMid = (z0 + z1) / 2;
      const seatedY = 0.730;
      const liftDist = 0.410; // Smoothly rises +410 mm to 1,140 mm standing height!

      // Stationary Lower Motorized T-Feet & Outer Leg Columns (bolted to floor, Y = 0..0.64 m)
      for (const lz of [z0 + 0.11, z1 - 0.11]) {
        dGrp.add(box(x0 + 0.04, 0.0, lz - 0.032, x1 - 0.04, 0.028, lz + 0.032, frameMat));      // T-foot base
        dGrp.add(box(x0 + 0.26, 0.028, lz - 0.034, x0 + 0.33, 0.62, lz + 0.034, frameMat));     // Outer lower column
      }

      // Telescoping Inner Leg Columns (extend cleanly upward with the moving desktop!)
      const innerCols = [];
      for (const lz of [z0 + 0.11, z1 - 0.11]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.052, 1, 0.052), chrome);
        col.position.set(x0 + 0.295, 0.62, lz);
        col.castShadow = true;
        dGrp.add(col);
        innerCols.push(col);
      }

      // Moving Desktop Assembly (starts at Y = 0 relative to seatedY = 0.730 -> lifts +0.410m!)
      const topGrp = new THREE.Group();
      topGrp.position.y = 0;
      // Under-frame steel crossbar + oak tabletop (28 mm thick, top surface at Y = seatedY!)
      topGrp.add(box(x0 + 0.18, seatedY - 0.062, z0 + 0.09, x1 - 0.18, seatedY - 0.028, z1 - 0.09, frameMat));
      topGrp.add(box(x0, seatedY - 0.028, z0, x1, seatedY, z1, oak));
      // Digital Height-Memory Keypad Controller on East front edge!
      topGrp.add(box(x1 - 0.04, seatedY - 0.052, z1 - 0.18, x1 + 0.015, seatedY - 0.026, z1 - 0.07, black));
      topGrp.add(box(x1 + 0.014, seatedY - 0.044, z1 - 0.145, x1 + 0.018, seatedY - 0.033, z1 - 0.105, mats.warmLed, false, false));

      // Populate Desk Equipment (PC or Laptop/Monitor) directly on topGrp so everything rides up & down smoothly!
      buildEquipmentFn(topGrp, x0, x1, z0, z1, seatedY, zMid);

      dGrp.add(topGrp);
      tagInteractive(dGrp, id);
      g.add(dGrp);

      const updateCols = (p) => {
        const yOff = liftDist * p;
        topGrp.position.y = yOff;
        const colTop = seatedY - 0.03 + yOff;
        const colBot = 0.56;
        const colH = Math.max(0.05, colTop - colBot);
        for (const c of innerCols) {
          c.scale.y = colH;
          c.position.y = colBot + colH / 2;
        }
      };
      updateCols(0);

      doors.push({
        id, name, room: 'Bedroom 3 (Study)',
        type: 'expandable_table',
        isOpen: false,
        progress: 0,
        get hint() {
          return this.isOpen
            ? `Click to LOWER ${name} to Seated Height (730 mm)`
            : `Click to RAISE ${name} to Standing Height (1,140 mm)`;
        },
        toggle() { this.isOpen = !this.isOpen; },
        applyProgress: updateCols,
      });
    };

    // --- DESK 1 (NORTH, Z=0.42..1.66, 1,240mm — shifted South to give 260mm clear curtain drop space!) ---
    buildAdjustableDesk({
      id: 'bed3_desk_pc',
      name: 'Standing Desk 1 (Desktop PC)',
      z0: 0.42, z1: 1.66,
      frameMat: black,
      buildEquipmentFn: (tg, x0, x1, z0, z1, y, zMid) => {
        // Large Dark Felt Desk Mat
        tg.add(box(x0 + 0.24, y, zMid - 0.28, x1 - 0.05, y + 0.005, zMid + 0.34, dark));
        // 32" Ultrawide Monitor on Articulating Desk-Clamp Arm (facing East +X toward sitter!)
        tg.add(box(x0 + 0.03, y, zMid - 0.04, x0 + 0.11, y + 0.025, zMid + 0.04, black));      // Clamp base
        tg.add(cyl(0.016, 0.016, 0.34, x0 + 0.07, y + 0.18, zMid, black, 12));                 // Vertical arm pole
        tg.add(box(x0 + 0.07, y + 0.28, zMid - 0.02, x0 + 0.18, y + 0.31, zMid + 0.02, black));// Arm reach
        tg.add(box(x0 + 0.16, y + 0.15, zMid - 0.34, x0 + 0.185, y + 0.48, zMid + 0.38, black)); // Ultrawide panel
        tg.add(box(x0 + 0.185, y + 0.165, zMid - 0.325, x0 + 0.192, y + 0.465, zMid + 0.365, mats.tvScreen)); // Screen
        tg.add(box(x0 + 0.18, y + 0.48, zMid - 0.20, x0 + 0.21, y + 0.495, zMid + 0.20, black)); // Monitor light bar
        tg.add(box(x0 + 0.19, y + 0.476, zMid - 0.19, x0 + 0.205, y + 0.482, zMid + 0.19, mats.warmLed, false, false));
        // Full Mid-Tower Desktop PC on North End (Z=0.46..0.67) w/ Glass Side Panel & Subtle LED!
        tg.add(box(x0 + 0.08, y, z0 + 0.04, x0 + 0.50, y + 0.44, z0 + 0.25, black));
        tg.add(box(x0 + 0.12, y + 0.04, z0 + 0.248, x0 + 0.46, y + 0.40, z0 + 0.256, mats.windowGlass, false, false)); // Tempered glass window
        tg.add(box(x0 + 0.15, y + 0.18, z0 + 0.18, x0 + 0.42, y + 0.21, z0 + 0.23, mats.warmLed, false, false));       // GPU accent light
        // Mechanical Keyboard + Wireless Mouse + Pair of Compact Studio Speakers
        tg.add(box(x0 + 0.38, y + 0.005, zMid - 0.16, x0 + 0.52, y + 0.026, zMid + 0.18, mats.carpentryCharcoal));
        tg.add(box(x0 + 0.41, y + 0.005, zMid + 0.22, x0 + 0.50, y + 0.032, zMid + 0.28, black)); // Mouse
        tg.add(box(x0 + 0.08, y, z1 - 0.16, x0 + 0.20, y + 0.17, z1 - 0.05, dark));              // South speaker
        tg.add(cyl(0.035, 0.035, 0.01, x0 + 0.202, y + 0.09, z1 - 0.105, brass, 14, 0, Math.PI / 2));
      },
    });
    g.add(buildErgonomicChair(7.04, 1.06));

    // --- DESK 2 (SOUTH, Z=1.76..2.94, 1,180mm — keeps 100mm lift gap & 547mm clear sliding-door entry!) ---
    buildAdjustableDesk({
      id: 'bed3_desk_laptop',
      name: 'Standing Desk 2 (Laptop & Monitor)',
      z0: 1.76, z1: 2.94,
      frameMat: white,
      buildEquipmentFn: (tg, x0, x1, z0, z1, y, zMid) => {
        // Warm Taupe Desk Mat
        tg.add(box(x0 + 0.24, y, zMid - 0.34, x1 - 0.05, y + 0.005, zMid + 0.34, taupe));
        // 27" External Monitor (South-center Z=2.17..2.77)
        const mz = zMid + 0.12;
        tg.add(box(x0 + 0.07, y, mz - 0.10, x0 + 0.22, y + 0.014, mz + 0.10, chrome));
        tg.add(box(x0 + 0.11, y + 0.014, mz - 0.025, x0 + 0.145, y + 0.28, mz + 0.025, chrome));
        tg.add(box(x0 + 0.15, y + 0.14, mz - 0.30, x0 + 0.174, y + 0.45, mz + 0.30, dark));
        tg.add(box(x0 + 0.174, y + 0.155, mz - 0.285, x0 + 0.180, y + 0.435, mz + 0.285, mats.tvScreen));
        // Sleek Silver Aluminum Laptop on Ergonomic Riser Stand (North side)
        const lz = z0 + 0.24;
        tg.add(box(x0 + 0.16, y, lz - 0.11, x0 + 0.36, y + 0.012, lz + 0.11, chrome));           // Riser base
        tg.add(box(x0 + 0.20, y + 0.012, lz - 0.09, x0 + 0.24, y + 0.10, lz + 0.09, chrome));    // Riser post
        const lBase = box(-0.11, 0, -0.155, 0.11, 0.012, 0.155, chrome);
        lBase.position.set(x0 + 0.25, y + 0.095, lz);
        lBase.rotation.z = -0.22; // Ergonomic typing tilt
        tg.add(lBase);
        const lLid = box(-0.006, 0, -0.155, 0.006, 0.21, 0.155, chrome);
        lLid.position.set(x0 + 0.15, y + 0.115, lz);
        lLid.rotation.z = 0.22;   // Angled open laptop screen!
        tg.add(lLid);
        const lScr = box(0.006, 0.012, -0.142, 0.010, 0.198, 0.142, mats.tvScreen);
        lScr.position.set(x0 + 0.15, y + 0.115, lz);
        lScr.rotation.z = 0.22;
        tg.add(lScr);
        // Compact Wireless White Keyboard, Mouse, Warm Brass Desk Lamp & Ceramic Tumbler
        tg.add(box(x0 + 0.39, y + 0.005, mz - 0.15, x0 + 0.51, y + 0.020, mz + 0.15, white));
        tg.add(box(x0 + 0.42, y + 0.005, mz + 0.19, x0 + 0.50, y + 0.026, mz + 0.25, white));
        tg.add(cyl(0.06, 0.06, 0.016, x0 + 0.14, y + 0.008, z1 - 0.11, brass, 14));              // Brass desk lamp
        tg.add(cyl(0.008, 0.008, 0.34, x0 + 0.14, y + 0.17, z1 - 0.11, brass, 10));
        tg.add(cyl(0.055, 0.078, 0.085, x0 + 0.18, y + 0.32, z1 - 0.11, mats.carpentryWhite, 16));
        tg.add(cyl(0.036, 0.032, 0.11, x0 + 0.45, y + 0.055, z0 + 0.12, mats.carpentrySage, 14));// Coffee tumbler
      },
    });
    g.add(buildErgonomicChair(7.04, 2.36));

    // --- 2 UNDER-DESK ROLLING PEDESTALS (Interactive! Clears Seated Height 730mm & Curtain Drop!) ---
    const buildPedestal = (prefix, pz0, pz1) => {
      const px0 = 6.27, px1 = 6.76, ph = 0.56;
      g.add(box(px0, 0.04, pz0, px1 - 0.02, 0.058, pz1, taupe));           // Bottom
      g.add(box(px0, 0.04, pz0, px0 + 0.018, ph - 0.018, pz1, taupe));     // Back (West)
      g.add(box(px0, 0.04, pz0, px1 - 0.02, ph - 0.018, pz0 + 0.018, taupe)); // North side
      g.add(box(px0, 0.04, pz1 - 0.018, px1 - 0.02, ph - 0.018, pz1, taupe)); // South side
      g.add(box(px0, ph - 0.018, pz0, px1, ph, pz1, oak));                 // Oak top deck
      for (const [cx, cz] of [[px0 + 0.05, pz0 + 0.05], [px1 - 0.06, pz0 + 0.05], [px0 + 0.05, pz1 - 0.05], [px1 - 0.06, pz1 - 0.05]]) {
        g.add(cyl(0.020, 0.020, 0.036, cx, 0.020, cz, black, 10));
      }
      addPullOutDrawer(g, doors, {
        id: `${prefix}_drw_top`, name: `${prefix === 'bed3_ped1' ? 'Desk 1' : 'Desk 2'} Pedestal Top Drawer`, room: 'Bedroom 3 (Study)',
        x0: px0 + 0.02, y0: 0.34, z0: pz0 + 0.01, x1: px1, y1: ph - 0.022, z1: pz1 - 0.01,
        pullAxis: 'x', pullDistance: 0.34, frontMat: white, boxMat: oak, handleMat: brass,
      });
      addPullOutDrawer(g, doors, {
        id: `${prefix}_drw_bot`, name: `${prefix === 'bed3_ped1' ? 'Desk 1' : 'Desk 2'} Pedestal File Drawer`, room: 'Bedroom 3 (Study)',
        x0: px0 + 0.02, y0: 0.045, z0: pz0 + 0.01, x1: px1, y1: 0.335, z1: pz1 - 0.01,
        pullAxis: 'x', pullDistance: 0.36, frontMat: white, boxMat: oak, handleMat: brass,
      });
    };
    buildPedestal('bed3_ped1', 0.44, 0.82); // Tucked cleanly under North end of Desk 1
    buildPedestal('bed3_ped2', 2.54, 2.92); // Tucked cleanly under South end of Desk 2

    // (Overhead wall shelves/cabinets removed per user request for an airy, open West study wall!)

    // --- CUSTOM PLATFORM SINGLE GUEST BED + 2 INTERACTIVE UNDER-BED DRAWERS (X=7.95..8.91, Z=0.34..2.32) ---
    // Shifted slightly South to Z=0.34 (clears ceiling-to-floor curtains!) with LOW headboard (Y=660mm) that does NOT block the window!
    const bx0 = 7.95, bx1 = 8.91, bz0 = 0.34, bz1 = 2.32; // 960 x 1,980 mm compact platform frame (fits SG 910x1,900 Single mattress!)
    // Platform base box (Y = 0..0.34 m) + recessed plinth
    g.add(box(bx0 + 0.03, 0.0, bz0 + 0.03, bx1, 0.05, bz1 - 0.03, dark));
    g.add(box(bx0, 0.31, bz0, bx1, 0.345, bz1, oak));                               // Platform deck
    g.add(box(bx0, 0.05, bz0, bx1, 0.345, bz0 + 0.04, oak));                        // Head end frame
    g.add(box(bx0, 0.05, bz1 - 0.04, bx1, 0.345, bz1, oak));                        // Foot end frame
    g.add(box(bx1 - 0.03, 0.05, bz0, bx1, 0.345, bz1, oak));                        // East back panel
    g.add(box(bx0 + 0.02, 0.05, 1.32, bx1 - 0.03, 0.31, 1.34, taupe));              // Center divider between drawers

    // 2 Deep Interactive Under-Bed Pull-Out Storage Drawers (slide West -X into central aisle!)
    addPullOutDrawer(g, doors, {
      id: 'bed3_bed_drw1', name: 'Single Bed Storage Drawer (North)', room: 'Bedroom 3 (Study)',
      x0: bx0, y0: 0.055, z0: bz0 + 0.045, x1: bx1 - 0.04, y1: 0.305, z1: 1.315,
      pullAxis: 'x', pullDistance: -0.50, frontMat: oak, boxMat: white, handleMat: brass,
      contentsFn: (dg) => {
        dg.add(box(bx0 + 0.08, 0.08, bz0 + 0.12, bx0 + 0.52, 0.26, 0.78, mats.bedLinenWhite)); // Spare guest duvet
        dg.add(box(bx0 + 0.08, 0.08, 0.84, bx0 + 0.50, 0.25, 1.24, mats.bedDuvetSand));        // Extra pillows
      },
    });
    addPullOutDrawer(g, doors, {
      id: 'bed3_bed_drw2', name: 'Single Bed Storage Drawer (South)', room: 'Bedroom 3 (Study)',
      x0: bx0, y0: 0.055, z0: 1.345, x1: bx1 - 0.04, y1: 0.305, z1: bz1 - 0.045,
      pullAxis: 'x', pullDistance: -0.50, frontMat: oak, boxMat: white, handleMat: brass,
      contentsFn: (dg) => {
        dg.add(box(bx0 + 0.08, 0.08, 1.44, bx0 + 0.55, 0.26, 2.20, mats.rugWoven)); // Stored luggage / linens
      },
    });

    // LOW-PROFILE Upholstered Taupe-Leather Headboard & Smooth Daybed Wall Liner (ZERO Fluted Panels!)
    g.add(box(bx1 - 0.025, 0.345, bz0, bx1, 0.780, bz1, mats.taupeLeather));         // Smooth upholstered side liner
    g.add(box(bx0, 0.345, bz0, bx1 - 0.02, 0.660, bz0 + 0.068, mats.taupeLeather)); // Low sleek padded headboard!
    // Warm Brass Bedside Reading Sconce mounted cleanly on East RC wall
    g.add(cyl(0.036, 0.036, 0.022, bx1 - 0.02, 1.15, bz0 + 0.42, brass, 14, 0, Math.PI / 2));
    g.add(cyl(0.032, 0.048, 0.11, bx1 - 0.08, 1.15, bz0 + 0.42, mats.warmLed, 14));

    // Standard Singapore Single Mattress (910 x 1,900 x 210 mm) + Soft Duvet + Pillows!
    g.add(box(bx0 + 0.025, 0.345, bz0 + 0.072, bx1 - 0.025, 0.550, bz1 - 0.035, mats.bedLinenWhite));
    g.add(box(bx0 + 0.015, 0.42, bz0 + 0.60, bx1 - 0.015, 0.575, bz1 - 0.02, mats.bedDuvetSand));     // Cozy duvet cover
    g.add(box(bx0 + 0.012, 0.48, bz0 + 0.56, bx1 - 0.012, 0.582, bz0 + 0.76, mats.bedLinenWhite));    // Folded-back white cuff
    g.add(box(bx0 + 0.14, 0.550, bz0 + 0.12, bx1 - 0.14, 0.675, bz0 + 0.44, mats.bedLinenWhite));     // Sleeping pillow
    g.add(box(bx0 + 0.24, 0.555, bz0 + 0.42, bx1 - 0.26, 0.70, bz0 + 0.55, mats.cushionOlive));       // Olive accent cushion

    // --- L-SHAPED LOW CREDENZA & GUEST BEDSIDE SIDEBOARD UNDER L-GLASS PANEL (Y = 0..0.96 m < 1.00 m Sill!) ---
    // East Arm starts cleanly at Z = 2.34 (right after shifted Single Bed at Z = 2.32!)
    const crH = 0.960;
    g.add(box(8.69, 0.0, 2.35, 9.122, 0.07, 3.487, dark));
    g.add(box(7.52, 0.0, 3.13, 8.69, 0.07, 3.487, dark));
    // East Arm hollow carcass (X=8.68..9.122, Z=2.34..3.487)
    g.add(box(8.68, 0.07, 2.34, 9.122, 0.07 + t, 3.487, taupe));                // Bottom
    g.add(box(9.122 - t, 0.07, 2.34, 9.122, crH - 0.025, 3.487, taupe));        // Back against East half-wall
    g.add(box(8.68, 0.07, 2.34, 9.122, crH - 0.025, 2.34 + t, taupe));          // North end cheek beside Bed
    g.add(box(8.69, 0.50, 2.36, 9.10, 0.52, 3.10, oak));                        // Inner shelf
    // South Arm hollow carcass (X=7.52..9.122, Z=3.12..3.487)
    g.add(box(7.52, 0.07, 3.12, 8.68, 0.07 + t, 3.487, taupe));                 // Bottom
    g.add(box(7.52, 0.07, 3.487 - t, 9.122, crH - 0.025, 3.487, taupe));        // Back against South half-wall
    g.add(box(7.52, 0.07, 3.12, 7.52 + t, crH - 0.025, 3.487, taupe));          // West end cheek near doorway
    g.add(box(7.54, 0.50, 3.14, 9.10, 0.52, 3.46, oak));                        // Inner shelf
    // Warm Oak Continuous L-Shaped Top Slab (Y = 0.935..0.960, right under 1,000 mm glass sill!)
    g.add(box(8.65, crH - 0.025, 2.33, 9.122, crH, 3.487, oak));
    g.add(box(7.51, crH - 0.025, 3.09, 8.65, crH, 3.487, oak));
    // Warm Bedside Table Lamp & Guest Charging Pad on East Arm beside Single Bed!
    g.add(cyl(0.055, 0.068, 0.14, 8.88, crH + 0.07, 2.52, mats.travertine, 16));
    g.add(cyl(0.095, 0.115, 0.14, 8.88, crH + 0.21, 2.52, mats.bedLinenWhite, 18));
    g.add(cyl(0.060, 0.048, 0.11, 7.75, crH + 0.055, 3.28, mats.ceramicWhite, 14)); // Ceramic plant pot under South glass
    g.add(cyl(0.085, 0.040, 0.11, 7.75, crH + 0.14, 3.28, mats.cushionOlive, 12));

    // Interactive Credenza Doors (East Arm facing West -X, South Arm facing North -Z!)
    addHingedCabDoor(g, doors, {
      id: 'bed3_cred_e1', name: 'Bedside Credenza Door (North)', room: 'Bedroom 3 (Study)',
      hingeX: 8.672, hingeZ: 2.346, y0: 0.075, y1: crH - 0.030, width: 0.372,
      axis: 'z', leafDir: 1, openAngleDeg: -95,
      doorMat: white, handleMat: brass, handlePos: 'high', handleSide: -1, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'bed3_cred_e2', name: 'Bedside Credenza Door (South)', room: 'Bedroom 3 (Study)',
      hingeX: 8.672, hingeZ: 3.092, y0: 0.075, y1: crH - 0.030, width: 0.372,
      axis: 'z', leafDir: -1, openAngleDeg: 95,
      doorMat: white, handleMat: brass, handlePos: 'high', handleSide: -1, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'bed3_cred_s1', name: 'Study Credenza Door (West)', room: 'Bedroom 3 (Study)',
      hingeX: 7.526, hingeZ: 3.112, y0: 0.075, y1: crH - 0.030, width: 0.562,
      axis: 'x', leafDir: 1, openAngleDeg: 95,
      doorMat: white, handleMat: brass, handlePos: 'high', handleSide: -1, mats,
    });
    addHingedCabDoor(g, doors, {
      id: 'bed3_cred_s2', name: 'Study Credenza Door (East)', room: 'Bedroom 3 (Study)',
      hingeX: 8.654, hingeZ: 3.112, y0: 0.075, y1: crH - 0.030, width: 0.562,
      axis: 'x', leafDir: -1, openAngleDeg: -95,
      doorMat: white, handleMat: brass, handlePos: 'high', handleSide: -1, mats,
    });

    register('Bedroom 3 Dual-Study & Single Guest Suite', 'Furniture & Decor', 'Bedroom 3 (Study)', g);
  }

  // ==========================================================================
  // 12. DEDICATED HDB 4-Room HDB DB BOX & FOYER UTILITY CABINET
  //     Exact SketchUp Recess right beside Big Main Door: X = 10.703..10.940, Z = 6.865..7.562 (697 W x 237 D!)
  //     - Upper Bay (Y=1.05..2.18 m): HDB Electrical Distribution Board (MCB/ELCB breakers), OpenNet Fibre TP & Wi-Fi Router!
  //     - Lower Bay (Y=0.06..1.04 m): Foyer storage for bike floor pump, cycling helmet & umbrellas!
  //     - Enclosed by 4 Interactive Matching Fluted-Oak Doors swinging cleanly West (-X) into Foyer!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const dx0 = 10.703, dx1 = 10.940, dz0 = 6.865, dz1 = 7.562;
    const oak = mats.oakWood;
    const taupe = mats.carpentryTaupe;
    const white = mats.carpentryWhite;
    const dark = mats.carpentryCharcoal;
    const black = mats.matteBlack;
    const chrome = mats.brushedSteel;
    const t = 0.018;

    // Hollow Recessed Carcass (open on West -X face into Foyer!)
    g.add(box(dx0 + 0.02, 0.0, dz0, dx1, 0.06, dz1, dark));                      // Recessed plinth
    g.add(box(dx0 + 0.02, 0.06, dz0, dx1, 0.06 + t, dz1, taupe));                // Bottom deck
    g.add(box(dx0 + 0.02, 1.035, dz0, dx1, 1.055, dz1, taupe));                  // Mid divider (Utility below / DB Box above!)
    g.add(box(dx0 + 0.02, 2.162, dz0, dx1, 2.180, dz1, taupe));                  // Top deck below shelter vent grille
    g.add(box(dx1 - t, 0.06, dz0, dx1, 2.18, dz1, white));                       // Back liner against Shelter RC wall
    g.add(box(dx0 + 0.02, 0.06, dz0, dx1, 2.18, dz0 + t, taupe));                // North side cheek
    g.add(box(dx0 + 0.02, 0.06, dz1 - t, dx1, 2.18, dz1, taupe));                // South side cheek next to Main Door pier!

    // --- UPPER BAY: HDB Electrical Distribution Board (DB Box) + OpenNet Fibre TP + Wi-Fi Router! ---
    // White powder-coated metal DB enclosure (Y = 1.44..1.98, Z = 6.96..7.46)
    g.add(box(dx1 - 0.13, 1.44, 6.96, dx1 - t, 1.98, 7.46, white));
    g.add(box(dx1 - 0.135, 1.56, 7.01, dx1 - 0.125, 1.84, 7.41, dark));          // DIN-rail breaker recess
    // Row of realistic MCB miniature circuit breakers + red main ELCB switch + yellow safety label!
    for (let i = 0; i < 8; i++) {
      const bz = 7.04 + i * 0.044;
      g.add(box(dx1 - 0.155, 1.65, bz, dx1 - 0.132, 1.78, bz + 0.032, white));
      g.add(box(dx1 - 0.164, 1.71, bz + 0.008, dx1 - 0.152, 1.745, bz + 0.024, i === 0 ? mats.cushionTerracotta : black));
    }
    g.add(box(dx1 - 0.136, 1.88, 7.16, dx1 - 0.128, 1.94, 7.28, mats.brushedBrass)); // Electrical warning sticker
    // Router / ONT shelf at Y = 1.055..1.40: OpenNet Fibre Termination Point + Wi-Fi Router + Power Socket!
    g.add(box(dx1 - 0.075, 1.18, 6.94, dx1 - t, 1.32, 7.08, mats.ceramicWhite));     // NetLink/OpenNet Fibre TP box
    g.add(box(dx0 + 0.06, 1.055, 7.14, dx1 - 0.04, 1.115, 7.38, black));             // Matte-black Wi-Fi Router
    g.add(box(dx0 + 0.056, 1.078, 7.22, dx0 + 0.062, 1.092, 7.26, mats.warmLed, false, false)); // Status LED
    for (const az of [7.18, 7.34]) {
      g.add(cyl(0.005, 0.005, 0.14, dx1 - 0.05, 1.18, az, black, 8));                // Dual router antennas
    }
    g.add(box(dx1 - 0.045, 1.16, 7.42, dx1 - t, 1.26, 7.51, white));                 // 13A router power socket

    // --- LOWER BAY UNDER DB BOX: 3 SLANTED (48°) SPACE-SAVING SHOE SHELVES FOR SHALLOW 237mm DEPTH! ---
    // At 48° tilt, a 280mm adult shoe projects only ~187mm horizontally — fitting cleanly behind closed doors!
    const shoeCols = [mats.carpentryWhite, mats.carpentryTaupe, mats.carpentryCharcoal, mats.leatherTan, mats.carpentrySage, mats.bedLinenWhite];
    const slantShelfYs = [0.22, 0.53, 0.84];
    slantShelfYs.forEach((sy, tierIdx) => {
      const shelfGrp = new THREE.Group();
      shelfGrp.position.set(dx0 + 0.136, sy, (dz0 + dz1) / 2);
      // Tilt downward toward Foyer (-X) around Z axis: positive +0.84 rad (~48°) tilts left(-X) edge DOWN, right(+X) edge UP!
      shelfGrp.rotation.z = 0.84;
      const sw = (dz1 - dz0) - t * 2 - 0.006;
      const sd = 0.232; // 232mm angled board keeps shoes 15mm clear behind closed fluted doors!
      shelfGrp.add(box(-sd / 2, -0.008, -sw / 2, sd / 2, 0.008, sw / 2, oak));                    // Slanted oak board
      shelfGrp.add(box(-sd / 2, 0.008, -sw / 2, -sd / 2 + 0.016, 0.032, sw / 2, black));          // Front heel-stop lip!
      // 3 Pairs of Sleek Shoes neatly resting slanted along each tier (9 pairs total!)
      for (let p = 0; p < 3; p++) {
        const pz = -sw / 2 + 0.11 + p * 0.21;
        const sMat = shoeCols[(tierIdx * 3 + p) % shoeCols.length];
        for (const off of [-0.044, 0.044]) {
          // Shoe sole + upper resting right against the front heel-stop lip!
          shelfGrp.add(box(-sd / 2 + 0.022, 0.008, pz + off - 0.032, sd / 2 - 0.02, 0.026, pz + off + 0.032, mats.bedLinenWhite));
          shelfGrp.add(box(-sd / 2 + 0.030, 0.026, pz + off - 0.030, sd / 2 - 0.04, 0.072, pz + off + 0.030, sMat));
        }
      }
      g.add(shelfGrp);
    });

    // Helper: Smooth Matte Cashmere-Greige Concealed DB Box Door (ZERO Fluted Panels — matches Bomb Shelter wall!)
    const addFlutedDbDoor = (id, name, hingeZ, y0, y1, width, leafDir, openDeg) => {
      const pivot = new THREE.Group();
      pivot.position.set(dx0 + 0.011, 0, hingeZ);
      const lz0 = leafDir > 0 ? 0 : -width;
      const lz1 = leafDir > 0 ? width : 0;
      pivot.add(box(-0.012, y0, lz0, 0.011, y1, lz1, mats.carpentryGreige));
      // Subtle matte-charcoal architectural perimeter shadow reveal
      pivot.add(box(-0.014, y0, lz0, -0.010, y1, lz0 + 0.004, dark));
      pivot.add(box(-0.014, y0, lz1 - 0.004, -0.010, y1, lz1, dark));
      // Slim recessed matte-black finger pull near center meeting stile
      const pz = leafDir > 0 ? width - 0.026 : -width + 0.010;
      const pyMid = (y0 + y1) / 2;
      pivot.add(box(-0.018, pyMid - 0.09, pz, -0.004, pyMid + 0.09, pz + 0.016, black));
      tagInteractive(pivot, id);
      g.add(pivot);
      doors.push({
        id, name, room: 'Foyer / Entrance', pivot,
        type: 'hinged',
        openRad: THREE.MathUtils.degToRad(openDeg),
        currentRad: 0, isOpen: false,
        hint: `Click to open / close ${name}`,
        toggle() { this.isOpen = !this.isOpen; },
      });
    };

    const halfW = (dz1 - dz0) / 2 - 0.004; // ~344 mm per door leaf!
    // Upper DB Box Double Doors (Y = 1.055..2.175) — swing outward West (-X) into Foyer!
    addFlutedDbDoor('foyer_db_up_n', 'HDB DB Box Door (Left)', dz0 + 0.002, 1.055, 2.175, halfW, 1, -95);
    addFlutedDbDoor('foyer_db_up_s', 'HDB DB Box Door (Right)', dz1 - 0.002, 1.055, 2.175, halfW, -1, 95);
    // Lower Slanted Shoe Cabinet Double Doors (Y = 0.062..1.045)
    addFlutedDbDoor('foyer_db_low_n', 'Under-DB Slanted Shoe Door (Left)', dz0 + 0.002, 0.062, 1.045, halfW, 1, -95);
    addFlutedDbDoor('foyer_db_low_s', 'Under-DB Slanted Shoe Door (Right)', dz1 - 0.002, 0.062, 1.045, halfW, -1, 95);

    register('HDB 4-Room HDB Dedicated DB Box & Slanted Shoe Cabinet', 'Architecture & Millwork', 'Foyer / Entrance', g);
  }

  // ==========================================================================
  // 12B. INTERACTIVE 3-TIER TILT-OUT FOYER SHOE CABINET (Replaces Static SketchUp GLB!)
  //      Exact SketchUp Footprint along Kitchen East Wall: X = 9.234..9.600, Z = 6.530..7.270, Y = 0..1.160 m
  //      - Slim 366 mm walnut cabinet right below the Foyer Wall Frame (Y=1.53..2.08)
  //      - 3 Independently Interactive Bottom-Hinged Tilt-Out Shoe Drawers (`foyer_shoe_1/2/3`)
  //        that tilt cleanly outward East (+X) into the Foyer revealing organized sneakers & loafers!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const sx0 = 9.234, sx1 = 9.600, sz0 = 6.530, sz1 = 7.270, sh = 1.160;
    const walnut = mats.walnutWood;
    const oak = mats.oakWood;
    const black = mats.matteBlack;
    const brass = mats.brushedBrass;
    const t = 0.018;

    // Slim Matte-Charcoal Outer Shell & Sintered Stone Top (Modern Luxury — Minimal Wood!)
    g.add(box(sx0, 0.0, sz0 + 0.02, sx1 - 0.03, 0.06, sz1 - 0.02, mats.matteBlack));        // Plinth
    g.add(box(sx0, 0.06, sz0, sx1, 0.06 + t, sz1, mats.carpentryCharcoal));                  // Bottom
    g.add(box(sx0, sh - 0.022, sz0, sx1 + 0.008, sh, sz1, mats.sinteredStoneDining));        // Sintered stone top!
    g.add(box(sx0, 0.06, sz0, sx0 + t, sh, sz1, mats.carpentryCharcoal));                    // Back
    g.add(box(sx0, 0.06, sz0, sx1, sh, sz0 + t, mats.carpentryCharcoal));                    // North side gable
    g.add(box(sx0, 0.06, sz1 - t, sx1, sh, sz1, mats.carpentryCharcoal));                    // South side gable
    // Subtle dark-stone catchall dish on top of shoe cabinet
    g.add(box(sx0 + 0.08, sh, sz0 + 0.14, sx1 - 0.08, sh + 0.018, sz0 + 0.34, mats.carpentryGreige));

    const tiers = [
      { id: 'foyer_shoe_1', name: 'Foyer Shoe Cabinet Drawer (Bottom)', y0: 0.080, y1: 0.426, col: mats.carpentryWhite },
      { id: 'foyer_shoe_2', name: 'Foyer Shoe Cabinet Drawer (Middle)', y0: 0.432, y1: 0.778, col: mats.carpentryTaupe },
      { id: 'foyer_shoe_3', name: 'Foyer Shoe Cabinet Drawer (Top)',    y0: 0.784, y1: 1.132, col: mats.bedLinenWhite },
    ];
    for (const tr of tiers) {
      const h = tr.y1 - tr.y0;
      const w = (sz1 - sz0) - t * 2 - 0.008;
      // Bottom-hinged at East front bottom edge (X = sx1 - 0.010, Y = tr.y0); rotates -44° around Z -> tilts OUTWARD East (+X)!
      addFlapDoor(g, doors, {
        id: tr.id,
        name: tr.name,
        room: 'Foyer / Entrance',
        hingeX: sx1 - 0.010,
        hingeY: tr.y0,
        hingeZ: (sz0 + sz1) / 2,
        rotAxis: 'z',
        openAngleDeg: -44,
        buildLeafFn: (p) => {
          // Crisp matte-charcoal front fascia + slim gunmetal top pull bar
          p.add(box(-0.010, 0.002, -w / 2, 0.010, h - 0.002, w / 2, mats.carpentryCharcoal));
          p.add(box(0.010, h - 0.052, -0.095, 0.026, h - 0.036, 0.095, mats.brushedGunmetal));
          // Internal side cheeks & angled shoe cradle shelf extending West (-X) inside the cabinet!
          p.add(box(-0.26, 0.012, -w / 2 + 0.008, -0.010, h - 0.035, -w / 2 + 0.022, oak));
          p.add(box(-0.26, 0.012, w / 2 - 0.022, -0.010, h - 0.035, w / 2 - 0.008, oak));
          p.add(box(-0.26, 0.012, -w / 2 + 0.014, -0.010, 0.028, w / 2 - 0.014, oak)); // Cradle floor
          p.add(box(-0.15, 0.028, -w / 2 + 0.014, -0.136, h - 0.065, w / 2 - 0.014, oak)); // Mid divider for 2-row shoes
          // 3 Pairs of Clean White Sneakers / Casual Shoes sitting neatly upright inside each tilt-out bin!
          for (let s = 0; s < 3; s++) {
            const sz = -w / 2 + 0.12 + s * 0.22;
            for (const off of [-0.044, 0.044]) {
              p.add(box(-0.125, 0.032, sz + off - 0.030, -0.025, 0.255, sz + off + 0.030, tr.col));
              p.add(box(-0.028, 0.032, sz + off - 0.031, -0.014, 0.255, sz + off + 0.031, mats.carpentryCharcoal)); // Sole
            }
          }
        },
      });
    }

    register('Interactive Foyer 3-Tier Tilt-Out Shoe Cabinet', 'Furniture & Decor', 'Foyer / Entrance', g);
  }

  // ==========================================================================
  // 13. 2021 CANNONDALE SUPERSIX EVO HI-MOD DISC SRAM RED eTAP AXS (LAVENDER)
  //     Parked neatly INSIDE the Bomb Shelter (X=12.02, Z=6.38, under the cleared Y=1.28m metal rack!)
  //     Exact Gen 3 Size 54 geometry: 700c wheels (680mm OD), 1,008mm wheelbase (1,688mm total L), 940mm saddle H!
  //     Colorway: Gloss Metallic Lavender (LAV) carbon frame, dropped seatstays, HollowGram 45 SL KNØT carbon wheels,
  //     SRAM Red eTap AXS 12-speed machined silver chainring + wireless derailleur, HollowGram SAVE aero cockpit!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const bike = new THREE.Group();
    // Parked upright along the East side of the Bomb Shelter (front wheel pointing North -Z at Z=5.54, rear at Z=7.22!)
    bike.position.set(12.02, 0.0, 6.38);

    // Authentic 2021 Cannondale SuperSix EVO Hi-MOD Gloss Metallic Lavender ("LAV") + Carbon/SRAM Red PBR materials!
    const lavenderMat = new THREE.MeshStandardMaterial({
      color: 0xc2b0e6,       // Iconic 2021 Cannondale Lavender (LAV) gloss finish!
      roughness: 0.20,
      metalness: 0.32,
      clippingPlanes: mats.oakWood.clippingPlanes,
      clipShadows: true,
    });
    const carbonBlack = new THREE.MeshStandardMaterial({
      color: 0x191c22,
      roughness: 0.30,
      metalness: 0.18,
      clippingPlanes: mats.oakWood.clippingPlanes,
      clipShadows: true,
    });
    const tireRubber = new THREE.MeshStandardMaterial({
      color: 0x202328,
      roughness: 0.85,
      metalness: 0.02,
      clippingPlanes: mats.oakWood.clippingPlanes,
      clipShadows: true,
    });
    const sramSilver = mats.brushedSteel;

    // Helper: 3D Tube connecting any two 3D points (x,y,z) -> (x2,y2,z2)
    const addTube = (p1, p2, r1, r2, mat, seg = 12) => {
      const a = new THREE.Vector3(...p1);
      const b = new THREE.Vector3(...p2);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, seg), mat);
      mesh.position.copy(a).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      bike.add(mesh);
      return mesh;
    };

    // Exact Gen 3 Size 54 Coordinates in Bike Local Space (Bike faces North -Z; X = left/right; Y = height from floor!)
    const wheelR = 0.340;       // 700x28c outer radius (680 mm diameter)
    const hubY = wheelR;        // 0.340 m
    const zFront = -0.504;      // Wheelbase = 1,008 mm (-0.504 .. +0.504)
    const zRear  =  0.504;
    const bbY = hubY - 0.072;   // 72 mm bottom bracket drop -> Y = 0.268 m
    const bbZ = zRear - 0.402;  // 408 mm chainstay -> Z = +0.102 m

    // Key Gen 3 Frame Nodes (Size 54: Stack 554mm, Reach 384mm, Seat Tube 515mm, Head Tube 153mm!)
    const bb      = [0, bbY, bbZ];                      // Bottom Bracket (0, 0.268, 0.102)
    const stTop   = [0, bbY + 0.495, bbZ + 0.145];      // Seat Tube cluster (0, 0.763, 0.247)
    const stDrop  = [0, bbY + 0.385, bbZ + 0.112];      // ICONIC Gen 3 Dropped Seatstay junction!
    const htTop   = [0, bbY + 0.554, bbZ - 0.384];      // Head Tube top (0, 0.822, -0.282)
    const htBot   = [0, bbY + 0.412, bbZ - 0.432];      // Head Tube bottom (0, 0.680, -0.330)
    const fHub    = [0, hubY, zFront];                  // Front axle (0, 0.340, -0.504)
    const rHub    = [0, hubY, zRear];                   // Rear axle (0, 0.340, +0.504)

    // --- 1. HOLLOWGRAM 45 SL KNØT CARBON 700c WHEELSET + 160mm CENTERLOCK DISC ROTORS ---
    // Single outer tire torus + crisp flat-sided extruded 45mm aero carbon rim (ZERO double-tire artifact!)
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, wheelR - 0.022, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, wheelR - 0.066, 0, Math.PI * 2, true); // Clean 44mm deep carbon aero rim!
    rimShape.holes.push(rimHole);
    const sharedRimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.022, bevelEnabled: false, curveSegments: 40 });
    sharedRimGeo.translate(0, 0, -0.011);
    sharedRimGeo.rotateY(Math.PI / 2); // Align wheel ring in YZ plane!

    const buildWheel = (hz, isRear) => {
      const wg = new THREE.Group();
      wg.position.set(0, hubY, hz);
      // Single sleek 26 mm matte-black road tire wrapping directly over the outer rim edge
      const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.013, 0.013, 14, 44), tireRubber);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      // Flat-sided 45 mm HollowGram Satin-Carbon Aero Rim (flush against tire inner bead!)
      const rim = new THREE.Mesh(sharedRimGeo, carbonBlack);
      rim.castShadow = true;
      rim.receiveShadow = true;
      wg.add(rim);
      // Hub shell + 160 mm stainless Centerlock Disc Brake Rotor (on left/West -X side!)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, isRear ? 0.135 : 0.10, 14), carbonBlack);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.080, 0.080, 0.004, 24), sramSilver);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = -0.042;
      wg.add(rotor);
      // 16 Fine Stainless Aero Spokes connecting hub straight to inner carbon rim edge!
      const spokeLen = wheelR - 0.066;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, spokeLen, 6), sramSilver);
        sp.position.set(i % 2 === 0 ? -0.010 : 0.010, Math.sin(ang) * spokeLen / 2, Math.cos(ang) * spokeLen / 2);
        sp.rotation.x = Math.PI / 2 - ang;
        wg.add(sp);
      }
      // SRAM Red XG-1290 12-Speed Silver Cassette on Rear Drive Side (+X!)
      if (isRear) {
        for (let c = 0; c < 5; c++) {
          const cog = new THREE.Mesh(new THREE.CylinderGeometry(0.058 - c * 0.008, 0.058 - c * 0.008, 0.004, 18), sramSilver);
          cog.rotation.z = Math.PI / 2;
          cog.position.x = 0.032 + c * 0.006;
          wg.add(cog);
        }
      }
      bike.add(wg);
    };
    buildWheel(zFront, false);
    buildWheel(zRear, true);

    // --- 2. GEN 3 SUPERSIX EVO HI-MOD LAVENDER AERO CARBON FRAME ---
    addTube(bb, htBot, 0.024, 0.026, lavenderMat, 14);      // Aero truncated-airfoil Down Tube
    addTube(stTop, htTop, 0.018, 0.022, lavenderMat, 14);   // Sloping Top Tube
    addTube(bb, stTop, 0.020, 0.018, lavenderMat, 14);      // Aero D-profile Seat Tube
    addTube(htBot, htTop, 0.023, 0.022, lavenderMat, 14);   // Integrated Head Tube
    // Subtle dark-silver Cannondale top-tube badge stripe
    addTube([0, bbY + 0.542, bbZ - 0.25], [0, bbY + 0.556, bbZ - 0.34], 0.019, 0.020, sramSilver, 12);
    // Integrated Lavender Aero Fork Blades (left & right to front hub!)
    addTube([0.016, htBot[1], htBot[2]], [0.050, hubY, zFront], 0.018, 0.011, lavenderMat, 10);
    addTube([-0.016, htBot[1], htBot[2]], [-0.050, hubY, zFront], 0.018, 0.011, lavenderMat, 10);
    // Rear Triangle: Lavender Chainstays + ICONIC DROPPED SEATSTAYS!
    addTube([0.024, bbY, bbZ], [0.068, hubY, zRear], 0.014, 0.009, lavenderMat, 10);
    addTube([-0.024, bbY, bbZ], [-0.068, hubY, zRear], 0.014, 0.009, lavenderMat, 10);
    addTube([0.016, stDrop[1], stDrop[2]], [0.066, hubY + 0.01, zRear], 0.009, 0.008, lavenderMat, 10);
    addTube([-0.016, stDrop[1], stDrop[2]], [-0.066, hubY + 0.01, zRear], 0.009, 0.008, lavenderMat, 10);

    // --- 3. SRAM RED eTAP AXS 12-SPEED DRIVETRAIN ---
    // Signature Machined-Silver 1-Piece SRAM Red Direct-Mount Chainring (48/35T) on Drive Side (+X)!
    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.006, 26), sramSilver);
    chainring.rotation.z = Math.PI / 2;
    chainring.position.set(0.048, bbY, bbZ);
    bike.add(chainring);
    const spiderCut = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.008, 16), carbonBlack);
    spiderCut.rotation.z = Math.PI / 2;
    spiderCut.position.set(0.050, bbY, bbZ);
    bike.add(spiderCut);
    // Gloss Carbon SRAM Red Crankarms + Clipless Road Pedals
    addTube([0.058, bbY, bbZ], [0.064, bbY - 0.172, bbZ + 0.02], 0.014, 0.011, carbonBlack, 10);
    addTube([-0.058, bbY, bbZ], [-0.064, bbY + 0.172, bbZ - 0.02], 0.014, 0.011, carbonBlack, 10);
    bike.add(box(0.060, bbY - 0.180, bbZ - 0.015, 0.125, bbY - 0.165, bbZ + 0.055, carbonBlack));
    // SRAM Red Flat-Top Silver Chain (upper & lower runs) + Wireless eTap AXS Rear Derailleur!
    addTube([0.048, bbY + 0.095, bbZ], [0.046, hubY + 0.048, zRear], 0.004, 0.004, sramSilver, 6);
    addTube([0.048, bbY - 0.095, bbZ], [0.052, hubY - 0.085, zRear - 0.02], 0.004, 0.004, sramSilver, 6);
    bike.add(box(0.042, hubY - 0.115, zRear - 0.035, 0.072, hubY - 0.015, zRear + 0.028, carbonBlack)); // eTap AXS RD + battery!
    // Dual Carbon Bottle Cages inside main triangle
    addTube([0, bbY + 0.12, bbZ - 0.11], [0, bbY + 0.25, bbZ - 0.22], 0.006, 0.006, carbonBlack, 8);
    addTube([0, bbY + 0.14, bbZ + 0.04], [0, bbY + 0.28, bbZ + 0.08], 0.006, 0.006, carbonBlack, 8);

    // --- 4. HOLLOWGRAM 27 SL KNØT SEATPOST, SHORT-NOSE SADDLE & SAVE AERO DROP COCKPIT ---
    const saddleY = 0.940;
    const spTop = [0, saddleY - 0.035, stTop[2] + 0.048];
    addTube(stTop, spTop, 0.014, 0.013, carbonBlack, 10);               // HollowGram D-shaped Carbon Seatpost
    // Sleek Black Short-Nose Racing Saddle (Y = 0.94 m)
    bike.add(box(-0.072, saddleY - 0.024, spTop[2] - 0.135, 0.072, saddleY, spTop[2] + 0.115, carbonBlack));
    // HollowGram KNØT Integrated Aero Stem + 420 mm SAVE Drop Handlebars + SRAM Red AXS Hoods!
    const stemEnd = [0, htTop[1] + 0.038, htTop[2] - 0.105];
    addTube([0, htTop[1], htTop[2]], [0, htTop[1] + 0.035, htTop[2] - 0.01], 0.017, 0.016, carbonBlack, 10);
    addTube([0, htTop[1] + 0.032, htTop[2] - 0.01], stemEnd, 0.016, 0.015, carbonBlack, 10);
    // Horizontal aero bar top (420 mm wide: X = -0.21 .. +0.21)
    addTube([-0.205, stemEnd[1], stemEnd[2]], [0.205, stemEnd[1], stemEnd[2]], 0.014, 0.014, carbonBlack, 10);
    // Left & Right Curved Aero Drops + SRAM Red eTap AXS Brake/Shift Hoods!
    for (const sx of [-0.205, 0.205]) {
      const hoodTop = [sx, stemEnd[1] + 0.055, stemEnd[2] - 0.088];
      addTube([sx, stemEnd[1], stemEnd[2]], [sx, stemEnd[1], stemEnd[2] - 0.075], 0.013, 0.013, carbonBlack, 10);
      addTube([sx, stemEnd[1], stemEnd[2] - 0.075], [sx, stemEnd[1] - 0.115, stemEnd[2] - 0.068], 0.013, 0.012, carbonBlack, 10);
      addTube([sx, stemEnd[1] - 0.115, stemEnd[2] - 0.068], [sx, stemEnd[1] - 0.125, stemEnd[2] + 0.025], 0.012, 0.012, carbonBlack, 10);
      // SRAM Red eTap AXS sculpted hood & carbon brake lever!
      addTube([sx, stemEnd[1] - 0.005, stemEnd[2] - 0.072], hoodTop, 0.016, 0.014, carbonBlack, 10);
      addTube([sx, stemEnd[1] - 0.005, stemEnd[2] - 0.090], [sx, stemEnd[1] - 0.095, stemEnd[2] - 0.095], 0.006, 0.004, sramSilver, 8);
    }

    // Sleek Minimalist Floor Rear-Hub Parking Stand holding the SuperSix EVO upright inside the Bomb Shelter!
    bike.add(box(-0.16, 0.0, zRear - 0.16, 0.16, 0.018, zRear + 0.18, carbonBlack));
    addTube([-0.14, 0.018, zRear], [-0.075, hubY, zRear], 0.010, 0.009, carbonBlack, 8);
    addTube([0.14, 0.018, zRear], [0.075, hubY, zRear], 0.010, 0.009, carbonBlack, 8);

    g.add(bike);
    register('2021 Cannondale SuperSix EVO Hi-MOD (Lavender)', 'Furniture & Decor', 'Household Shelter', g);
  }

  // ==========================================================================
  // 14. BATH / WC 1 & BATH / WC 2 DESIGNER MIRRORS, BASIN TAP & SINGLE-POLE TOWEL BARS
  //     - Bath 1: Modern backlit asymmetric arch mirror (brushed brass) + vanity lip shelf + slim single-pole towel bar
  //               shifted cleanly onto the North door wall opposite the shower (X=1.32..1.92, Z=4.806)!
  //     - Bath 2: Missing matte-black basin mixer water tap + modern backlit rounded-rectangle mirror (R=68mm)
  //               + space-saving single-pole towel bar (only 72mm projection!) on East wall!
  // ==========================================================================
  {
    const g = new THREE.Group();
    const black = mats.matteBlack;
    const brass = mats.brushedBrass;
    const mirrorMat = mats.mirror;
    const ledMat = mats.warmLed;

    // --- A) BATH 1 MODERN DESIGNER BACKLIT ASYMMETRIC ARCH MIRROR (East wall X=3.408, Z=5.21, Y=1.12..2.02) ---
    {
      const buildAsymArchLayer = (w, h, depth, mat) => {
        const hw = w / 2, hh = h / 2, rBot = 0.036;
        const sh = new THREE.Shape();
        // Sleek flat bottom with gentle rounded bottom corners + crisp left side + sweeping modern asymmetric top arch!
        sh.moveTo(-hw + rBot, -hh);
        sh.lineTo(hw - rBot, -hh);
        sh.quadraticCurveTo(hw, -hh, hw, -hh + rBot);
        sh.lineTo(hw, hh * 0.08);
        // Sculptural asymmetric dome sweeping smoothly up to top-left peak & flowing down left side!
        sh.bezierCurveTo(hw, hh * 0.88, hw * 0.15, hh * 1.04, -hw * 0.35, hh * 0.96);
        sh.bezierCurveTo(-hw * 0.85, hh * 0.88, -hw, hh * 0.56, -hw, hh * 0.22);
        sh.lineTo(-hw, -hh + rBot);
        sh.quadraticCurveTo(-hw, -hh, -hw + rBot, -hh);
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 28 });
        geo.rotateY(-Math.PI / 2); // Local +Z depth -> world -X (facing West into Bath 1!)
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };

      const m1 = new THREE.Group();
      m1.position.set(3.408, 1.56, 5.21); // 640 mm W x 900 mm H centered above Bath 1 Vanity!
      const halo = buildAsymArchLayer(0.665, 0.925, 0.010, ledMat);
      halo.castShadow = false;
      m1.add(halo);
      regEmissive('bath1_lights', halo);
      const frame = buildAsymArchLayer(0.652, 0.912, 0.016, black);
      frame.position.x = -0.005;
      m1.add(frame);
      const glass = buildAsymArchLayer(0.626, 0.886, 0.006, mirrorMat);
      glass.position.x = -0.018;
      m1.add(glass);
      // Subtle illuminated circular touch-defogger sensor ring at bottom center
      const touchRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0022, 8, 20), ledMat);
      touchRing.rotation.y = Math.PI / 2;
      touchRing.position.set(-0.025, -0.34, 0);
      m1.add(touchRing);
      regEmissive('bath1_lights', touchRing);
      regAnchor('bath1_lights', [3.38, 1.56, 5.21], 0.24);
      g.add(m1);

      // Slim Travertine & Matte-Black Vanity Accessory Ledge cleanly above Bath 1 Basin Tap (Y=1.055m > 0.991m tap!)
      g.add(box(3.318, 1.045, 4.92, 3.408, 1.066, 5.50, mats.travertine));
      g.add(box(3.316, 1.043, 4.92, 3.324, 1.068, 5.50, black));
      g.add(cyl(0.022, 0.022, 0.095, 3.36, 1.114, 5.02, mats.ceramicWhite, 12));
      g.add(cyl(0.020, 0.020, 0.075, 3.36, 1.104, 5.42, mats.carpentrySage, 12));
    }

    // --- B) BATH 1 SLIM SINGLE-POLE TOWEL BAR (Shifted to North Door Wall Opposite Shower: Z=4.806, X=1.32..1.92!) ---
    {
      const ty = 1.48, tx0 = 1.32, tx1 = 1.92, tzWall = 4.808, tzPole = tzWall + 0.068; // Only 68mm space-saving projection!
      for (const tx of [tx0, tx1]) {
        g.add(cyl(0.022, 0.022, 0.014, tx, ty, tzWall + 0.007, black, 14, Math.PI / 2, 0));     // Wall rosette flange
        g.add(cyl(0.009, 0.009, 0.060, tx, ty, tzWall + 0.038, black, 12, Math.PI / 2, 0));     // Single standoff arm
      }
      g.add(cyl(0.009, 0.009, (tx1 - tx0) + 0.04, (tx0 + tx1) / 2, ty, tzPole, black, 14, 0, Math.PI / 2)); // Single towel pole!
      // Neatly folded waffle-cotton bath towel draped over the single pole
      g.add(box(1.44, ty - 0.36, tzPole - 0.022, 1.80, ty + 0.012, tzPole + 0.024, mats.bedDuvetSand));
    }

    // --- C) BATH 2 MISSING MATTE-BLACK BASIN MIXER WATER TAP (Centered on Bath 2 Vanity: X=4.966, Z=6.465, Y=0.95..1.14!) ---
    {
      const fx = 4.966, fz = 6.468, fy = 0.948;
      g.add(cyl(0.028, 0.030, 0.012, fx, fy + 0.006, fz, black, 16));                           // Deck escutcheon ring
      g.add(cyl(0.021, 0.023, 0.165, fx, fy + 0.090, fz, black, 16));                           // Vertical matte-black mixer body
      g.add(box(fx - 0.014, fy + 0.125, fz - 0.145, fx + 0.014, fy + 0.145, fz, black));        // Clean forward spout over basin!
      g.add(cyl(0.012, 0.011, 0.022, fx, fy + 0.118, fz - 0.132, mats.brushedSteel, 12));       // Recessed aerator nozzle
      g.add(box(fx - 0.012, fy + 0.172, fz - 0.055, fx + 0.012, fy + 0.186, fz + 0.022, black));// Top single-lever mixer handle!
    }

    // --- D) BATH 2 MODERN BACKLIT ROUNDED-RECTANGLE MIRROR (South wall Z=6.562, X=4.966, Y=1.12..1.96, R=68mm!) ---
    {
      const buildRoundRectLayer = (w, h, r, depth, mat) => {
        const hw = w / 2, hh = h / 2;
        const sh = new THREE.Shape();
        sh.moveTo(-hw + r, -hh);
        sh.lineTo(hw - r, -hh);
        sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
        sh.lineTo(hw, hh - r);
        sh.quadraticCurveTo(hw, hh, hw - r, hh);
        sh.lineTo(-hw + r, hh);
        sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
        sh.lineTo(-hw, -hh + r);
        sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 20 });
        geo.rotateY(Math.PI); // Local +Z depth -> world -Z (facing North into Bath 2!)
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };

      const m2 = new THREE.Group();
      m2.position.set(4.966, 1.58, 6.560); // 680 mm W x 840 mm H rounded-edge rectangular mirror cleanly above basin tap!
      const halo = buildRoundRectLayer(0.706, 0.866, 0.074, 0.010, ledMat);
      halo.castShadow = false;
      m2.add(halo);
      regEmissive('bath2_lights', halo);
      const frame = buildRoundRectLayer(0.692, 0.852, 0.068, 0.016, black);
      frame.position.z = -0.005;
      m2.add(frame);
      const glass = buildRoundRectLayer(0.664, 0.824, 0.056, 0.006, mirrorMat);
      glass.position.z = -0.018;
      m2.add(glass);
      // Subtle illuminated circular touch-defogger button ring at lower center
      const touchRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0022, 8, 20), ledMat);
      touchRing2.position.set(0, -0.32, -0.025);
      m2.add(touchRing2);
      regEmissive('bath2_lights', touchRing2);
      regAnchor('bath2_lights', [4.966, 1.58, 6.53], 0.24);
      g.add(m2);
    }

    // --- E) BATH 2 SLIM SINGLE-POLE TOWEL BAR (East wall X=5.362, Z=5.02..5.62, only 68mm space-saving projection!) ---
    {
      const ty = 1.48, tz0 = 5.02, tz1 = 5.62, txWall = 5.360, txPole = txWall - 0.068;
      for (const tz of [tz0, tz1]) {
        g.add(cyl(0.022, 0.022, 0.014, txWall - 0.007, ty, tz, black, 14, 0, Math.PI / 2));     // Wall rosette flange
        g.add(cyl(0.009, 0.009, 0.060, txWall - 0.038, ty, tz, black, 12, 0, Math.PI / 2));     // Single standoff arm
      }
      g.add(cyl(0.009, 0.009, (tz1 - tz0) + 0.04, txPole, ty, (tz0 + tz1) / 2, black, 14, Math.PI / 2, 0)); // Single pole!
      // Neatly draped cream bath towel
      g.add(box(txPole - 0.022, ty - 0.36, 5.14, txPole + 0.022, ty + 0.012, 5.50, mats.bedLinenWhite));
    }

    register('Bath 1 & Bath 2 Mirrors, Basin Tap & Single-Pole Towel Bars', 'Bathroom Fixtures', 'Whole Unit', g);
  }

  return { entries, doors };
}
