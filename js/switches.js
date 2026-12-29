import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/CSS2DRenderer.js';

// ============================================================================
// Electrical Circuit Registry & Legrand Mallia Senses Interactive Switch System
//   - Realistic Singapore BS 86x86mm / 146x86mm frameless Legrand switches
//   - Individual interactive rockers on 1-Gang, 2-Gang, 3-Gang & 4-Gang plates
//   - Dedicated 20A Double-Pole Water Heater Switches (w/ red-orange neon!)
//     for both Bath / WC 1 and Bath / WC 2
//   - Hovering over ANY individual switch gang highlights the exact light(s),
//     fan(s), or water heater it controls with pulsing 3D X-ray rings & callouts!
// ============================================================================

const CIRCUIT_DEFS = [
  // Living & Foyer
  { id: 'foyer_lights',        name: 'Foyer Recessed Downlights',          room: 'Foyer / Entrance',  kind: 'light',  defaultOn: true },
  { id: 'living_cove',         name: 'Living Room Curvy Cove Light',       room: 'Living / Dining',   kind: 'light',  defaultOn: true },
  { id: 'living_fan',          name: 'Living Room 52" Ceiling Fan',        room: 'Living / Dining',   kind: 'fan',    defaultOn: true },
  { id: 'living_fan_light',    name: 'Living Room Fan LED Light',          room: 'Living / Dining',   kind: 'light',  defaultOn: true },
  { id: 'shelter_light',       name: 'Bomb Shelter Ceiling Light',         room: 'Household Shelter', kind: 'light',  defaultOn: true },

  // Corridor, Dining, Kitchen & Service Yard
  { id: 'corridor_lights',     name: 'Corridor Downlights',                room: 'Corridor',          kind: 'light',  defaultOn: true },
  { id: 'dining_light',        name: 'Dining Linear Tube Pendant',         room: 'Dining Area',       kind: 'light',  defaultOn: true },
  { id: 'coffee_lights',       name: 'Coffee Bar Accent Downlights',       room: 'Dining Area',       kind: 'light',  defaultOn: true },
  { id: 'kitchen_fan',         name: 'Kitchen / Dining Oscillating Fan',   room: 'Kitchen',           kind: 'fan',    defaultOn: true },
  { id: 'kitchen_track',       name: 'Kitchen Ceiling Track Light',        room: 'Kitchen',           kind: 'light',  defaultOn: true },
  { id: 'kitchen_backsplash',  name: 'Kitchen Backsplash Under-Cab LED',   room: 'Kitchen',           kind: 'light',  defaultOn: true },
  { id: 'yard_light',          name: 'Service Yard Ceiling Light',         room: 'Service Yard',      kind: 'light',  defaultOn: true },

  // Bathrooms (Lights + Dedicated 20A Instant Water Heaters!)
  { id: 'bath1_lights',        name: 'Bath 1 Ceiling, Box-Up & Mirror',    room: 'Bath / WC 1',       kind: 'light',  defaultOn: true },
  { id: 'bath1_heater',        name: 'Bath 1 Instant Water Heater (20A)',  room: 'Bath / WC 1',       kind: 'heater', defaultOn: false },
  { id: 'bath2_lights',        name: 'Bath 2 Ceiling, Box-Up & Mirror',    room: 'Bath / WC 2',       kind: 'light',  defaultOn: true },
  { id: 'bath2_heater',        name: 'Bath 2 Instant Water Heater (20A)',  room: 'Bath / WC 2',       kind: 'heater', defaultOn: false },

  // Bedrooms
  { id: 'mbr_aisle_lights',    name: 'Main Bed Foyer & Wardrobe Lights',   room: 'Main Bedroom',      kind: 'light',  defaultOn: true },
  { id: 'mbr_fan',             name: 'Main Bedroom 46" Ceiling Fan',       room: 'Main Bedroom',      kind: 'fan',    defaultOn: true },
  { id: 'mbr_fan_light',       name: 'Main Bedroom Fan LED Light',         room: 'Main Bedroom',      kind: 'light',  defaultOn: true },
  { id: 'mbr_wardrobe_lights', name: 'Master Wardrobe & Cloud Mirror LED', room: 'Main Bedroom',      kind: 'light',  defaultOn: true },
  { id: 'bed2_fan',            name: 'Bedroom 2 44" Ceiling Fan',          room: 'Bedroom 2',         kind: 'fan',    defaultOn: true },
  { id: 'bed2_fan_light',      name: 'Bedroom 2 Fan LED Light',            room: 'Bedroom 2',         kind: 'light',  defaultOn: true },
  { id: 'bed3_fan',            name: 'Bedroom 3 42" Ceiling Fan',          room: 'Bedroom 3 (Study)', kind: 'fan',    defaultOn: true },
  { id: 'bed3_fan_light',      name: 'Bedroom 3 Fan LED Light',            room: 'Bedroom 3 (Study)', kind: 'light',  defaultOn: true },
  { id: 'bed3_desk_lights',    name: 'Bedroom 3 Study Desk Downlights',    room: 'Bedroom 3 (Study)', kind: 'light',  defaultOn: true },
];

export function createCircuitManager(mats) {
  const map = new Map();
  for (const def of CIRCUIT_DEFS) {
    map.set(def.id, {
      ...def,
      isOn: def.defaultOn,
      emissives: [],   // { mesh, onMat, offMat }
      visibles: [],    // THREE.Object3D (halos, glow washes, LED dots)
      pointLights: [], // { light, baseIntensity }
      fans: [],        // { rotor, swivelHead?, axis, speed, curSpeed, oscAmp, oscFreq, baseYaw, oscPhase }
      anchors: [],     // { pos: [x,y,z], radius, label? }
      gangs: [],       // Switch gang controllers bound to this circuit (supports 2-way synced switches!)
    });
  }

  const get = (id) => map.get(id);

  const applyCircuitState = (c) => {
    for (const em of c.emissives) {
      em.mesh.material = c.isOn ? em.onMat : em.offMat;
    }
    for (const v of c.visibles) {
      v.visible = c.isOn;
    }
    for (const pl of c.pointLights) {
      pl.light.intensity = c.isOn ? pl.baseIntensity : 0;
    }
    for (const g of c.gangs) {
      g.syncVisual(c.isOn);
    }
  };

  return {
    circuits: map,
    get,
    registerEmissive(id, mesh, offMat = null) {
      const c = map.get(id);
      if (!c || !mesh) return;
      c.emissives.push({ mesh, onMat: mesh.material, offMat: offMat || mats.ledOff });
      if (!c.isOn) mesh.material = offMat || mats.ledOff;
    },
    registerVisible(id, obj) {
      const c = map.get(id);
      if (!c || !obj) return;
      c.visibles.push(obj);
      obj.visible = c.isOn;
    },
    registerPointLight(id, light, baseIntensity) {
      const c = map.get(id);
      if (!c || !light) return;
      const bi = baseIntensity !== undefined ? baseIntensity : light.intensity;
      c.pointLights.push({ light, baseIntensity: bi });
      light.intensity = c.isOn ? bi : 0;
    },
    registerFan(id, { rotor, swivelHead = null, axis = 'y', speed = 6.5, oscAmp = 0, oscFreq = 0, baseYaw = 0 }) {
      const c = map.get(id);
      if (!c || !rotor) return;
      c.fans.push({
        rotor,
        swivelHead,
        axis,
        speed,
        curSpeed: c.isOn ? speed : 0,
        oscAmp,
        oscFreq,
        baseYaw,
        oscPhase: 0,
      });
    },
    registerAnchor(id, pos, radius = 0.24, label = null) {
      const c = map.get(id);
      if (!c) return;
      c.anchors.push({ pos, radius, label });
    },
    bindGang(id, gangCtrl) {
      const c = map.get(id);
      if (!c) return;
      c.gangs.push(gangCtrl);
      gangCtrl.syncVisual(c.isOn);
    },
    toggle(id) {
      const c = map.get(id);
      if (!c) return null;
      c.isOn = !c.isOn;
      applyCircuitState(c);
      return c;
    },
    setState(id, val) {
      const c = map.get(id);
      if (!c) return;
      c.isOn = !!val;
      applyCircuitState(c);
    },
    update(dt) {
      for (const c of map.values()) {
        // Smooth fan spin-up & coast-down + smooth oscillation
        for (const f of c.fans) {
          const targetSpd = c.isOn ? f.speed : 0;
          f.curSpeed += (targetSpd - f.curSpeed) * Math.min(1, dt * 3.2);
          if (Math.abs(f.curSpeed) > 0.02) {
            f.rotor.rotation[f.axis] += f.curSpeed * dt;
          }
          if (f.swivelHead && f.oscAmp > 0 && Math.abs(f.curSpeed) > 0.4) {
            const ratio = Math.min(1, Math.abs(f.curSpeed / (f.speed || 1)));
            f.oscPhase += dt * f.oscFreq * ratio;
            f.swivelHead.rotation.y = f.baseYaw + Math.sin(f.oscPhase) * f.oscAmp;
          }
        }
        // Smooth mechanical rocker tilt animation on every switch gang
        for (const g of c.gangs) {
          const targetTilt = c.isOn ? g.onTiltRad : g.offTiltRad;
          const diff = targetTilt - g.curTiltRad;
          if (Math.abs(diff) > 0.001) {
            g.curTiltRad += diff * Math.min(1, dt * 18.0);
            g.rockerPivot.rotation.x = g.curTiltRad;
          }
        }
      }
    },
  };
}

// ============================================================================
// Build All Modern Legrand Mallia Senses Switches Across the Entire House
// + Hover Highlight System (3D X-Ray Glowing Rings + Floating Callout Badges!)
// ============================================================================
function makeSwitchLabelTexture(text, isHeater = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = isHeater ? '700 26px "Segoe UI", Arial, sans-serif' : '600 22px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isHeater ? '#fca5a5' : '#cbd5e1';
  ctx.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildLegrandSwitches(mats, circuits) {
  const root = new THREE.Group();
  root.name = 'Legrand Switches & Water Heater Controls';
  const gangById = new Map();
  const clip = mats.legrandPlate.clippingPlanes;

  // Build one sleek Legrand Mallia Senses plate (1-Gang, 2-Gang, 3-Gang, 4-Gang, or 20A Heater Switch)
  // facing: '+x' | '-x' | '+z' | '-z' (outward wall normal into the room!)
  const addLegrandUnit = ({ idPrefix, stationName, room, pos, facing, isHeater = false, gangs }) => {
    const unitGrp = new THREE.Group();
    unitGrp.position.set(pos[0], pos[1], pos[2]);
    if (facing === '+x') unitGrp.rotation.y = Math.PI / 2;
    else if (facing === '-x') unitGrp.rotation.y = -Math.PI / 2;
    else if (facing === '-z') unitGrp.rotation.y = Math.PI;
    // Local +Z faces outward from wall into the room!

    const count = gangs.length;
    // Authentic Singapore BS Legrand Mallia Senses proportions (slightly enlarged 1.18x for crisp 3D clickability!)
    const plateW = count >= 4 ? 0.168 : count === 3 ? 0.126 : 0.100;
    const plateH = 0.100;
    const plateD = 0.009;

    // Slim recessed matte-black shadow sub-frame + brushed dark-silver chamfered outer Legrand faceplate
    const shadowBack = new THREE.Mesh(new THREE.BoxGeometry(plateW + 0.004, plateH + 0.004, 0.003), mats.matteBlack);
    shadowBack.position.set(0, 0, 0.0015);
    unitGrp.add(shadowBack);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateD), mats.legrandPlate);
    frame.position.set(0, 0, plateD / 2 + 0.002);
    frame.castShadow = true;
    frame.receiveShadow = true;
    unitGrp.add(frame);

    // Subtle hairline recessed inner well holding the frameless edge-to-edge rockers
    const innerPadX = 0.007;
    const innerPadY = isHeater ? 0.015 : 0.010;
    const innerW = plateW - innerPadX * 2;
    const innerH = plateH - innerPadY * 2;
    const well = new THREE.Mesh(new THREE.BoxGeometry(innerW + 0.003, innerH + 0.003, 0.002), mats.matteBlack);
    well.position.set(0, isHeater ? -0.004 : 0, plateD + 0.0022);
    unitGrp.add(well);

    // Subtle engraved "HEATER 20A" header micro-label on 20A water heater switch plates!
    if (isHeater) {
      const lblMat = new THREE.MeshBasicMaterial({
        map: makeSwitchLabelTexture('WATER HEATER 20A', true),
        transparent: true,
        depthWrite: false,
        clippingPlanes: clip,
      });
      const lblPlane = new THREE.Mesh(new THREE.PlaneGeometry(plateW * 0.86, 0.018), lblMat);
      lblPlane.position.set(0, plateH / 2 - 0.010, plateD + 0.0035);
      unitGrp.add(lblPlane);
    }

    // Build each individual clickable & hoverable rocker paddle
    const gap = 0.0035;
    const rockerW = (innerW - gap * (count - 1)) / count;
    const rockerH = innerH;
    const rockerD = 0.008;

    gangs.forEach((gSpec, idx) => {
      const gangId = `${idPrefix}_g${idx + 1}`;
      const rx = -innerW / 2 + rockerW / 2 + idx * (rockerW + gap);
      const ry = isHeater ? -0.004 : 0;

      const pivot = new THREE.Group();
      pivot.position.set(rx, ry, plateD + 0.002);
      unitGrp.add(pivot);

      // Tactile frameless rocker paddle (satin charcoal-graphite)
      const rockerMesh = new THREE.Mesh(
        new THREE.BoxGeometry(rockerW, rockerH, rockerD),
        mats.legrandRocker
      );
      rockerMesh.position.set(0, 0, rockerD / 2);
      rockerMesh.castShadow = true;
      rockerMesh.receiveShadow = true;
      pivot.add(rockerMesh);

      // Subtle top metallic accent edge line (Legrand Mallia Senses signature detail!)
      const edgeAccent = new THREE.Mesh(
        new THREE.BoxGeometry(rockerW * 0.88, 0.0018, 0.0015),
        mats.brushedSteel
      );
      edgeAccent.position.set(0, rockerH / 2 - 0.003, rockerD + 0.0005);
      pivot.add(edgeAccent);

      // Illuminated LED pilot bar: bright red-orange neon bar on 20A Heater Switches, crisp warm-white indicator slit on light/fan rockers!
      const ledW = isHeater ? rockerW * 0.42 : Math.min(0.012, rockerW * 0.34);
      const ledH = isHeater ? 0.0065 : 0.0032;
      const ledMesh = new THREE.Mesh(
        new THREE.BoxGeometry(ledW, ledH, 0.002),
        isHeater ? mats.legrandHeaterNeonOff : mats.legrandLedOn
      );
      ledMesh.position.set(0, isHeater ? rockerH * 0.24 : -rockerH * 0.30, rockerD + 0.0008);
      pivot.add(ledMesh);

      // Invisible slightly enlarged hit-box for effortless clicking/hovering on individual gangs!
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(rockerW + 0.002, rockerH + 0.004, 0.018),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(0, 0, 0.009);
      pivot.add(hitBox);

      const gangCtrl = {
        id: gangId,
        circuitId: gSpec.circuitId,
        gangIndex: idx + 1,
        gangTotal: count,
        stationName,
        room,
        label: gSpec.label,
        isHeater,
        rockerPivot: pivot,
        rockerMesh,
        ledMesh,
        onTiltRad: THREE.MathUtils.degToRad(6.5),
        offTiltRad: THREE.MathUtils.degToRad(-6.5),
        curTiltRad: 0,
        isHovered: false,
        syncVisual(isOn) {
          ledMesh.material = isHeater
            ? (isOn ? mats.legrandHeaterNeonOn : mats.legrandHeaterNeonOff)
            : (isOn ? mats.legrandLedOn : mats.legrandLedOff);
        },
        setHover(hovered) {
          this.isHovered = hovered;
          rockerMesh.material = hovered ? mats.legrandRockerHover : mats.legrandRocker;
        },
      };

      // Tag every mesh in this gang so raycaster identifies the exact gang immediately!
      pivot.traverse((ch) => {
        if (ch.isMesh) ch.userData.switchGangId = gangId;
      });

      const cir = circuits.get(gSpec.circuitId);
      gangCtrl.curTiltRad = (cir && cir.isOn) ? gangCtrl.onTiltRad : gangCtrl.offTiltRad;
      pivot.rotation.x = gangCtrl.curTiltRad;
      circuits.bindGang(gSpec.circuitId, gangCtrl);
      gangById.set(gangId, gangCtrl);
    });

    root.add(unitGrp);
  };

  // ==========================================================================
  // WHOLE-HOUSE LEGRAND SWITCH PLACEMENTS (Ergonomic HDB 1,200 mm Height!)
  // Every location verified 100% clear of doors, mirrors, cabinets & sliding tracks!
  // ==========================================================================

  // 1) MAIN ENTRANCE FOYER (4-Gang Legrand on Kitchen East wall X=9.234 facing East +X into Foyer!)
  //    Shifted higher (1,340 mm) & nearer to South-West entrance corner (Z=7.42) so it sits cleanly clear of the Shoe Cabinet (Z=6.53..7.27, H=1.16m)!
  addLegrandUnit({
    idPrefix: 'sw_foyer',
    stationName: 'Foyer Master Switch (4-Gang)',
    room: 'Foyer / Entrance',
    pos: [9.234, 1.34, 7.42],
    facing: '+x',
    gangs: [
      { circuitId: 'foyer_lights',     label: 'Foyer Downlights' },
      { circuitId: 'living_cove',      label: 'Living Curvy Cove Light' },
      { circuitId: 'living_fan',       label: 'Living Ceiling Fan' },
      { circuitId: 'living_fan_light', label: 'Living Fan LED Light' },
    ],
  });

  // 2) DINING & COFFEE BAR HUB (4-Gang Legrand on Sintered Stone Backsplash X=5.762 facing East +X!)
  //    Includes Gang 4 for Kitchen / Dining Oscillating Corner Fan (controlled ONLY via switch!)
  addLegrandUnit({
    idPrefix: 'sw_dining',
    stationName: 'Dining & Fan Switch (4-Gang)',
    room: 'Dining Area',
    pos: [5.762, 1.22, 4.96],
    facing: '+x',
    gangs: [
      { circuitId: 'corridor_lights', label: 'Corridor Downlights' },
      { circuitId: 'dining_light',    label: 'Dining Tube Pendant' },
      { circuitId: 'coffee_lights',   label: 'Coffee Bar Downlights' },
      { circuitId: 'kitchen_fan',     label: 'Kitchen / Dining Oscillating Fan' },
    ],
  });

  // 3) KITCHEN WORK-ZONE SWITCH (3-Gang Legrand on Peninsula-side Backsplash X=5.762, Z=6.46 facing East +X!)
  addLegrandUnit({
    idPrefix: 'sw_kitchen',
    stationName: 'Kitchen & Yard Switch (3-Gang)',
    room: 'Kitchen',
    pos: [5.762, 1.22, 6.46],
    facing: '+x',
    gangs: [
      { circuitId: 'kitchen_track',      label: 'Kitchen Track Light' },
      { circuitId: 'kitchen_backsplash', label: 'Kitchen Backsplash LED' },
      { circuitId: 'yard_light',         label: 'Service Yard Light' },
    ],
  });

  // 4) HOUSEHOLD SHELTER (1-Gang Legrand inside West RC wall X=11.222, Z=5.80 facing East +X!)
  addLegrandUnit({
    idPrefix: 'sw_shelter',
    stationName: 'Bomb Shelter Switch (1-Gang)',
    room: 'Household Shelter',
    pos: [11.222, 1.20, 5.80],
    facing: '+x',
    gangs: [
      { circuitId: 'shelter_light', label: 'Bomb Shelter Ceiling Light' },
    ],
  });

  // 5) BATH / WC 2 EXTERIOR (Corridor Wall Z=4.701 facing North -Z, East of Bath 2 door!)
  //    1-Gang Bath 2 Light + Dedicated 20A Water Heater Switch side-by-side!
  addLegrandUnit({
    idPrefix: 'sw_bath2_lt',
    stationName: 'Bath 2 Light Switch (1-Gang)',
    room: 'Bath / WC 2',
    pos: [5.44, 1.20, 4.701],
    facing: '-z',
    gangs: [
      { circuitId: 'bath2_lights', label: 'Bath 2 Lights & Mirror' },
    ],
  });
  addLegrandUnit({
    idPrefix: 'sw_bath2_htr',
    stationName: 'Bath 2 Water Heater (20A)',
    room: 'Bath / WC 2',
    pos: [5.57, 1.20, 4.701],
    facing: '-z',
    isHeater: true,
    gangs: [
      { circuitId: 'bath2_heater', label: 'Bath 2 Instant Water Heater' },
    ],
  });

  // 6) MAIN BEDROOM ENTRY (4-Gang!) & BATH / WC 1 EXTERIOR (Unobstructed East Partition Wall X=3.109 facing West -X!)
  //    100% clear of BOTH the open Main Bedroom door (swings against Z=3.595) AND Bath 1 sliding glass door (Z=4.668)!
  addLegrandUnit({
    idPrefix: 'sw_mbr_entry',
    stationName: 'Main Bed Entry Switch (4-Gang)',
    room: 'Main Bedroom',
    pos: [3.109, 1.20, 3.45],
    facing: '-x',
    gangs: [
      { circuitId: 'mbr_aisle_lights',    label: 'Master Foyer & Aisle Lights' },
      { circuitId: 'mbr_fan',             label: 'Main Bed Ceiling Fan' },
      { circuitId: 'mbr_fan_light',       label: 'Main Bed Fan LED Light' },
      { circuitId: 'mbr_wardrobe_lights', label: 'Wardrobe & Cloud Mirror LED' },
    ],
  });
  addLegrandUnit({
    idPrefix: 'sw_bath1_lt',
    stationName: 'Bath 1 Light Switch (1-Gang)',
    room: 'Bath / WC 1',
    pos: [3.109, 1.20, 3.18],
    facing: '-x',
    gangs: [
      { circuitId: 'bath1_lights', label: 'Bath 1 Lights & Mirror' },
    ],
  });
  addLegrandUnit({
    idPrefix: 'sw_bath1_htr',
    stationName: 'Bath 1 Water Heater (20A)',
    room: 'Bath / WC 1',
    pos: [3.109, 1.20, 3.05],
    facing: '-x',
    isHeater: true,
    gangs: [
      { circuitId: 'bath1_heater', label: 'Bath 1 Instant Water Heater' },
    ],
  });

  // 7) MAIN BEDROOM BEDSIDE SWITCH (3-Gang Legrand on West Wall X=0.308, Z=2.58, Y=0.95 facing East +X!)
  //    Placed cleanly in the 353 mm wall gap BETWEEN King Bed (Z=2.402) & Husband's Wardrobe (Z=2.755) — easy reach from bed!
  //    2-Way synced with the 4-Gang Main Bed Entry Switch for all 3 lighting circuits!
  addLegrandUnit({
    idPrefix: 'sw_mbr_bed',
    stationName: 'Main Bed Bedside Switch (3-Gang)',
    room: 'Main Bedroom',
    pos: [0.308, 0.95, 2.58],
    facing: '+x',
    gangs: [
      { circuitId: 'mbr_fan_light',       label: 'Main Bed Fan LED Light (2-Way)' },
      { circuitId: 'mbr_wardrobe_lights', label: 'Wardrobe & Cloud Mirror LED (2-Way)' },
      { circuitId: 'mbr_aisle_lights',    label: 'Master Foyer & Aisle Lights (2-Way)' },
    ],
  });

  // 8) BEDROOM 2 ENTRANCE (2-Gang Legrand inside South Wall Z=3.487, X=4.96 facing North -Z!)
  addLegrandUnit({
    idPrefix: 'sw_bed2',
    stationName: 'Bedroom 2 Switch (2-Gang)',
    room: 'Bedroom 2',
    pos: [4.96, 1.20, 3.487],
    facing: '-z',
    gangs: [
      { circuitId: 'bed2_fan',       label: 'Bedroom 2 Ceiling Fan' },
      { circuitId: 'bed2_fan_light', label: 'Bedroom 2 Fan LED Light' },
    ],
  });

  // 9) BEDROOM 3 STUDY / GUEST ROOM (3-Gang Legrand inside South Wall Z=3.487, X=7.36 facing North -Z!)
  addLegrandUnit({
    idPrefix: 'sw_bed3',
    stationName: 'Bedroom 3 Switch (3-Gang)',
    room: 'Bedroom 3 (Study)',
    pos: [7.36, 1.20, 3.487],
    facing: '-z',
    gangs: [
      { circuitId: 'bed3_fan',         label: 'Bedroom 3 Ceiling Fan' },
      { circuitId: 'bed3_fan_light',   label: 'Bedroom 3 Fan LED Light' },
      { circuitId: 'bed3_desk_lights', label: 'Study Desk Spotlights' },
    ],
  });

  // ==========================================================================
  // Hover Target Highlighting Overlay (Pulsing 3D X-Ray Rings + CSS2D Callouts!)
  // ==========================================================================
  const highlightGroup = new THREE.Group();
  highlightGroup.name = 'Switch Hover Circuit Highlights';
  let activeHoverGangId = null;
  let pulseTime = 0;
  const activeRings = [];

  const clearHoverHighlights = () => {
    while (highlightGroup.children.length > 0) {
      const ch = highlightGroup.children[0];
      ch.traverse((obj) => {
        if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
          obj.element.parentNode.removeChild(obj.element);
        }
        if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
        if (obj.material && obj.material.dispose) obj.material.dispose();
      });
      highlightGroup.remove(ch);
    }
    activeRings.length = 0;
  };

  const setHoveredGang = (gangId) => {
    if (gangId === activeHoverGangId) return;
    if (activeHoverGangId && gangById.has(activeHoverGangId)) {
      gangById.get(activeHoverGangId).setHover(false);
    }
    clearHoverHighlights();
    activeHoverGangId = gangId;

    if (!gangId || !gangById.has(gangId)) return;
    const gang = gangById.get(gangId);
    gang.setHover(true);
    const cir = circuits.get(gang.circuitId);
    if (!cir) return;

    const ringHex = cir.kind === 'heater' ? 0xf97316 : cir.kind === 'fan' ? 0x38bdf8 : 0xfbbf24;
    const badgeCls = cir.kind === 'heater' ? 'sw-hl-heater' : cir.kind === 'fan' ? 'sw-hl-fan' : 'sw-hl-light';

    cir.anchors.forEach((anc, i) => {
      const r = Math.max(0.14, anc.radius || 0.24);
      // Glowing horizontal pulsing X-ray ring around each target fixture (visible even through walls!)
      const ringMat = new THREE.MeshBasicMaterial({
        color: ringHex,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.80, r, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(anc.pos[0], anc.pos[1], anc.pos[2]);
      ring.renderOrder = 955;
      highlightGroup.add(ring);

      // Vertical cross-ring so wall-mounted heaters / mirrors / track lights read crisply from any angle!
      const vRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r * 0.98, 32), ringMat.clone());
      vRing.position.set(anc.pos[0], anc.pos[1], anc.pos[2]);
      vRing.renderOrder = 955;
      highlightGroup.add(vRing);

      // Center beacon dot
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 12, 12),
        new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.95, depthTest: false })
      );
      dot.position.set(anc.pos[0], anc.pos[1], anc.pos[2]);
      dot.renderOrder = 956;
      highlightGroup.add(dot);

      activeRings.push({ ring, vRing, dot });

      // Crisp floating 3D callout badge on the first (or labeled) fixture anchor!
      if (i === 0 || anc.label) {
        const div = document.createElement('div');
        div.className = `switch-hl-label ${badgeCls}`;
        const stTxt = cir.isOn ? 'ON' : 'OFF';
        const title = anc.label || cir.name;
        div.innerHTML = `${title} <span class="sw-state ${cir.isOn ? 'on' : 'off'}">${stTxt}</span>`;
        const lbl = new CSS2DObject(div);
        lbl.position.set(anc.pos[0], anc.pos[1] + 0.16, anc.pos[2]);
        highlightGroup.add(lbl);
      }
    });
  };

  const refreshHoverLabels = () => {
    if (!activeHoverGangId) return;
    const saved = activeHoverGangId;
    activeHoverGangId = null;
    setHoveredGang(saved);
  };

  const updateHighlights = (dt) => {
    if (activeRings.length === 0) return;
    pulseTime += dt * 5.2;
    const s = 1.0 + Math.sin(pulseTime) * 0.10;
    for (const item of activeRings) {
      item.ring.scale.set(s, s, 1);
      item.vRing.rotation.y += dt * 1.4;
    }
  };

  return {
    group: root,
    highlightGroup,
    gangById,
    setHoveredGang,
    refreshHoverLabels,
    updateHighlights,
  };
}
