import * as THREE from 'three';

// ============================================================================
// Photorealistic Architectural PBR Material Library — "Warm Cozy Modern Luxury"
// - Real high-res architectural stone, marble & herringbone photography textures
// - Auto-coupled bump maps + MeshPhysicalMaterial clearcoat for lifelike reflections
// - Warm cashmere-latte, creamy alabaster, champagne marble & 3000K architectural glow
// - Zero fluted panels, minimal wood (no Scandi look), minimal-to-zero gold!
// ============================================================================

const textureLoader = new THREE.TextureLoader();

function loadPbrPhotoPair(url, repeatX = 1, repeatY = 1) {
  const map = textureLoader.load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 16;

  // Separate non-sRGB handle for bump / micro-relief highlights along grout lines, grain & stone veins
  const bump = textureLoader.load(url);
  bump.colorSpace = THREE.NoColorSpace;
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeatX, repeatY);
  bump.anisotropy = 16;

  return { map, bump };
}

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1, isLinear = false) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

// Fine Architectural Venetian Plaster / Limewash Micro-Texture (eliminates flat plastic walls!)
function createPlasterMicroBump() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const p = i >> 2;
      const x = p % w, y = (p / w) | 0;
      const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const v = 122 + Math.floor(Math.abs(n) * 18);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 8, 8, true);
}

// Tactile Woven Bouclé / Linen Fabric Texture (color + micro-weave bump)
function createFabricTexture(baseHex = '#efe8de', weaveHex = '#dcd2c4') {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = weaveHex;
    for (let y = 0; y < h; y += 3) {
      for (let x = (y % 6 === 0 ? 0 : 1); x < w; x += 3) {
        ctx.fillRect(x, y, 2, 1);
      }
    }
    ctx.fillStyle = 'rgba(255,250,244,0.16)';
    for (let y = 1; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }
  }, 8, 8);
}

// Fine Soft-Touch Pebbled Leather Micro-Bump for Dining Chairs & Upholstered Headboards
function createLeatherBumpTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const x = (i * 73.7) % w;
      const y = (i * 139.3) % h;
      const r = 1.2 + (i % 3) * 0.7;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(205,205,205,0.22)' : 'rgba(55,55,55,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 5, 5, true);
}

function createReededGlassTexture(reeds = 36) {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    const rw = w / reeds;
    for (let i = 0; i < reeds; i++) {
      const x = i * rw;
      const grad = ctx.createLinearGradient(x, 0, x + rw, 0);
      grad.addColorStop(0.00, '#9ba8b0');
      grad.addColorStop(0.20, '#eff4f6');
      grad.addColorStop(0.48, '#ffffff');
      grad.addColorStop(0.76, '#d6dee2');
      grad.addColorStop(1.00, '#8d9aa2');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, rw + 0.5, h);
    }
  }, 1, 1);
}

// Clean Bright Normal Silver Mirror Reflection Texture (ensures bathroom & bedroom mirrors read crisp silver, NEVER dark/tinted!)
function createNormalMirrorTexture() {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0.00, '#f4f8fc');
    grad.addColorStop(0.28, '#e3ebf3');
    grad.addColorStop(0.50, '#fafdff');
    grad.addColorStop(0.72, '#dce5ee');
    grad.addColorStop(1.00, '#eef3f8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Subtle diagonal specular glass reflection streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(w * 0.12, 0);
    ctx.lineTo(w * 0.30, 0);
    ctx.lineTo(0, h * 0.30);
    ctx.lineTo(0, h * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(w * 0.52, 0);
    ctx.lineTo(w * 0.62, 0);
    ctx.lineTo(0, h * 0.62);
    ctx.lineTo(0, h * 0.52);
    ctx.closePath();
    ctx.fill();
  }, 1, 1);
}

// Soft Radial Ambient-Occlusion Contact Shadow Texture (grounds furniture & kills floating "Roblox" look!)
export function createContactShadowTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.5);
    g.addColorStop(0.0, 'rgba(32, 24, 16, 0.42)');
    g.addColorStop(0.55, 'rgba(32, 24, 16, 0.22)');
    g.addColorStop(0.85, 'rgba(32, 24, 16, 0.06)');
    g.addColorStop(1.0, 'rgba(32, 24, 16, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 1, 1);
}

// Soft Warm Downlight / Pin-Spot Lens Bloom Glow Texture (matches starry ceiling lights in reference photo!)
export function createLightHaloTexture() {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0.0, 'rgba(255, 248, 232, 0.95)');
    g.addColorStop(0.22, 'rgba(255, 224, 170, 0.55)');
    g.addColorStop(0.55, 'rgba(255, 198, 120, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 185, 95, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 1, 1);
}

// Sleek Illuminated Push-Pull Digital Smart Lock Keypad Texture (for Main Stone Door & Metal Gate!)
function createDigitalLockKeypadTexture() {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    // Deep glossy jet-black tempered glass background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#14181f');
    bg.addColorStop(0.5, '#090c11');
    bg.addColorStop(1, '#11151c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle brushed top metallic bezel line & fingerprint scanner pad
    ctx.fillStyle = '#1e242d';
    ctx.fillRect(20, 18, w - 40, 56);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 18, w - 40, 56);
    // Glowing cyan/white biometric ring icon
    ctx.beginPath();
    ctx.arc(w / 2, 46, 15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, 46, 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle status indicator LED bar
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillRect(w / 2 - 22, 92, 44, 4);

    // Crisp illuminated 3x4 numeric touch keypad (1..9, *, 0, #)
    const keys = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['*', '0', '#'],
    ];
    ctx.font = '600 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const kx = 54 + c * 74;
        const ky = 152 + r * 68;
        ctx.fillText(keys[r][c], kx, ky);
      }
    }

    // NFC / RFID Card Tap Zone Icon at bottom of glass
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w / 2 - 26, 424, 52, 34);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.fillRect(w / 2 - 26, 434, 52, 6);
  }, 1, 1);
}

export function createMaterialLibrary(cutPlane) {
  const clip = [cutPlane];

  const makeStd = (params) => new THREE.MeshStandardMaterial({
    clippingPlanes: clip,
    clipShadows: true,
    ...params,
  });

  const makePhys = (params) => new THREE.MeshPhysicalMaterial({
    clippingPlanes: clip,
    clipShadows: true,
    ...params,
  });

  // Load 6 Real Photorealistic Architectural Material Textures!
  const floorMarbleLiving = loadPbrPhotoPair('./assets/textures/floor_large_marble.jpg', 2.6, 2.6);
  const floorMarbleKitchen = loadPbrPhotoPair('./assets/textures/floor_large_marble.jpg', 2.2, 2.2);
  const floorHerringbone = loadPbrPhotoPair('./assets/textures/floor_herringbone.jpg', 2.8, 2.8);
  const kitchenStone = loadPbrPhotoPair('./assets/textures/stone_kitchen_sintered.jpg?v=2', 1.25, 1.0);
  const diningStone = loadPbrPhotoPair('./assets/textures/stone_dining_sintered.jpg', 1.0, 1.0);
  const tvMarble = loadPbrPhotoPair('./assets/textures/marble_tv_feature.jpg', 1.0, 1.0);
  const bathLightWall = loadPbrPhotoPair('./assets/textures/floor_large_marble.jpg', 1.4, 1.6);
  const bathLightFloor = loadPbrPhotoPair('./assets/textures/floor_large_marble.jpg', 1.3, 1.3);
  const bathDarkWall = loadPbrPhotoPair('./assets/textures/bath_dark_stone.jpg', 1.4, 1.6);
  const bathDarkFloor = loadPbrPhotoPair('./assets/textures/bath_dark_stone.jpg', 1.3, 1.3);
  const bath2SageWallTex = loadPbrPhotoPair('./assets/textures/bath2_sage_vertical.jpg', 1.15, 1.55);
  const bath2SageFloorTex = loadPbrPhotoPair('./assets/textures/bath2_sage_vertical.jpg', 1.15, 1.15);
  const bath2TerrazzoWallTex = loadPbrPhotoPair('./assets/textures/bath2_terrazzo.jpg', 1.4, 1.6);
  const bath2TerrazzoFloorTex = loadPbrPhotoPair('./assets/textures/bath2_terrazzo.jpg', 1.3, 1.3);
  const bath2BeigeStoneTex = loadPbrPhotoPair('./assets/textures/floor_large_marble.jpg', 0.9, 0.9);
  const mainDoorStoneTex = loadPbrPhotoPair('./assets/textures/main_door_stone.jpg', 0.85, 1.85);
  const digitalKeypadTex = createDigitalLockKeypadTexture();

  const plasterBump = createPlasterMicroBump();
  const leatherBump = createLeatherBumpTexture();
  const boucleTex = createFabricTexture('#f0e9df', '#ddd3c4');
  const rugTex = createFabricTexture('#dad1c5', '#c5b9aa');

  // Warm Architectural Metals — Minimal to ZERO Yellow Gold (Warm Brushed Titanium / Dark Gunmetal!)
  const gunmetalMat = makePhys({
    color: 0x4b4845,
    roughness: 0.28,
    metalness: 0.82,
    clearcoat: 0.25,
    envMapIntensity: 1.25,
  });
  const satinNickelMat = makePhys({
    color: 0xb6b1aa,
    roughness: 0.24,
    metalness: 0.84,
    envMapIntensity: 1.30,
  });

  return {
    // Structural & Interior Walls — Warm Cozy Creamy Greige-Alabaster Plaster (Matches Reference Photo!)
    wallInterior: makeStd({
      color: 0xefe8de,
      roughness: 0.86,
      metalness: 0.0,
      bumpMap: plasterBump,
      bumpScale: 0.0022,
      envMapIntensity: 0.72,
    }),
    wallExterior: makeStd({ color: 0xddd9d2, roughness: 0.90, metalness: 0.0 }),
    wallConcreteRC: makeStd({ color: 0xa09d98, roughness: 0.90, metalness: 0.0, bumpMap: plasterBump, bumpScale: 0.004 }),
    wallTopCap: makeStd({ color: 0x3b3733, roughness: 0.84, metalness: 0.05 }),
    ceilingPlaster: makeStd({
      color: 0xf7f2ea,
      roughness: 0.88,
      metalness: 0.0,
      bumpMap: plasterBump,
      bumpScale: 0.0015,
      envMapIntensity: 0.85,
    }),
    ceilingConcrete: makeStd({ color: 0xcbc7c0, roughness: 0.90, metalness: 0.0 }),
    ceilingTopSlab: makeStd({ color: 0xe3dfd8, roughness: 0.90, metalness: 0.02 }),
    skirting: makeStd({ color: 0xe8e0d5, roughness: 0.56, metalness: 0.0 }),

    // Luxury Two-Tone Bathroom Tiles: Warm Light Champagne Marble (Dry) + Warm Dark Pietra Stone (Wet Shower!)
    bathWallTile: makePhys({
      map: bathLightWall.map,
      bumpMap: bathLightWall.bump,
      bumpScale: 0.003,
      roughness: 0.26,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.15,
    }),
    bathDarkStoneWall: makePhys({
      map: bathDarkWall.map,
      bumpMap: bathDarkWall.bump,
      bumpScale: 0.009,
      roughness: 0.56,
      metalness: 0.04,
      clearcoat: 0.12,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.95,
    }),
    bathFloorLightMarble: makePhys({
      map: bathLightFloor.map,
      bumpMap: bathLightFloor.bump,
      bumpScale: 0.004,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.05,
    }),
    bathFloorDarkStone: makePhys({
      map: bathDarkFloor.map,
      bumpMap: bathDarkFloor.bump,
      bumpScale: 0.010,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.85,
    }),

    // Bath / WC 2 Custom Resort-Luxury Palette:
    // - Shower Zone: Vertical Stacked Sage Green Glazed Tiles
    // - Dry Walls & Floor: Warm Creamy Terrazzo Tiles
    // - Vanity Basin & Lower Shelf: Warm Honed Beige Stone!
    bath2SageVertical: makePhys({
      map: bath2SageWallTex.map,
      bumpMap: bath2SageWallTex.bump,
      bumpScale: 0.006,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.58,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.15,
    }),
    bath2SageFloor: makePhys({
      map: bath2SageFloorTex.map,
      bumpMap: bath2SageFloorTex.bump,
      bumpScale: 0.007,
      roughness: 0.54,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.36,
      envMapIntensity: 0.95,
    }),
    bath2TerrazzoWall: makePhys({
      map: bath2TerrazzoWallTex.map,
      bumpMap: bath2TerrazzoWallTex.bump,
      bumpScale: 0.004,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.08,
    }),
    bath2TerrazzoFloor: makePhys({
      map: bath2TerrazzoFloorTex.map,
      bumpMap: bath2TerrazzoFloorTex.bump,
      bumpScale: 0.005,
      roughness: 0.40,
      metalness: 0.02,
      clearcoat: 0.24,
      clearcoatRoughness: 0.30,
      envMapIntensity: 1.00,
    }),
    bath2BeigeStone: makePhys({
      color: 0xe6d9c7,
      map: bath2BeigeStoneTex.map,
      bumpMap: bath2BeigeStoneTex.bump,
      bumpScale: 0.0045,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.05,
    }),

    // Main Entrance Stone Laminate Door + Matte Charcoal Steel Gate + Smart Push-Pull Digital Lock
    mainDoorStone: makePhys({
      map: mainDoorStoneTex.map,
      bumpMap: mainDoorStoneTex.bump,
      bumpScale: 0.0055,
      roughness: 0.62,
      metalness: 0.02,
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.92,
    }),
    gateSteel: makePhys({
      color: 0x22252a,
      roughness: 0.42,
      metalness: 0.58,
      clearcoat: 0.16,
      clearcoatRoughness: 0.36,
      envMapIntensity: 1.05,
    }),
    digitalLockGunmetal: makePhys({
      color: 0x2d3138,
      roughness: 0.24,
      metalness: 0.82,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.35,
    }),
    // Legrand Mallia Senses Designer Switches & Unlit Fixture States
    ledOff: makeStd({
      color: 0x3b3834,
      roughness: 0.42,
      metalness: 0.08,
    }),
    acrylicOff: makePhys({
      color: 0xd8d3cb,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.45,
      envMapIntensity: 0.9,
    }),
    legrandPlate: makePhys({
      color: 0x34373c, // Legrand Mallia Senses Dark Silver / Matte Graphite Bezel
      roughness: 0.30,
      metalness: 0.65,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.25,
    }),
    legrandRocker: makePhys({
      color: 0x2a2d32, // Frameless satin-matte charcoal-graphite tactile rocker
      roughness: 0.34,
      metalness: 0.50,
      clearcoat: 0.22,
      clearcoatRoughness: 0.26,
      envMapIntensity: 1.15,
    }),
    legrandRockerHover: makePhys({
      color: 0x3b4856,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.55,
      clearcoat: 0.35,
    }),
    legrandLedOn: makeStd({
      color: 0xfff5d6,
      emissive: 0xffd080,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
    legrandLedOff: makeStd({
      color: 0x1b1d21,
      roughness: 0.5,
    }),
    legrandHeaterNeonOn: makeStd({
      color: 0xff5a36,
      emissive: 0xff3b14,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    }),
    legrandHeaterNeonOff: makeStd({
      color: 0x451a14,
      roughness: 0.45,
    }),
    heaterPowerLedOn: makeStd({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    }),
    digitalLockKeypad: makePhys({
      map: digitalKeypadTex,
      emissive: 0x94d2f8,
      emissiveMap: digitalKeypadTex,
      emissiveIntensity: 0.38,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    }),

    // Flooring — Glossy Large-Format Champagne Marble (Main) + Rich Warm Walnut Herringbone Vinyl (Bedrooms!)
    floorLiving: makePhys({
      map: floorMarbleLiving.map,
      bumpMap: floorMarbleLiving.bump,
      bumpScale: 0.0035,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.35,
    }),
    floorBedroom: makePhys({
      map: floorHerringbone.map,
      bumpMap: floorHerringbone.bump,
      bumpScale: 0.0075,
      roughness: 0.40,
      metalness: 0.03,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
      envMapIntensity: 1.05,
    }),
    floorBath: makePhys({
      map: bathLightFloor.map,
      bumpMap: bathLightFloor.bump,
      bumpScale: 0.004,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
    }),
    floorKitchen: makePhys({
      map: floorMarbleKitchen.map,
      bumpMap: floorMarbleKitchen.bump,
      bumpScale: 0.004,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.20,
      envMapIntensity: 1.18,
    }),
    floorOutdoor: makeStd({ color: 0xb7b4ae, roughness: 0.92, metalness: 0.0, bumpMap: plasterBump, bumpScale: 0.005 }),
    floorShelter: makeStd({ color: 0xc4c0b8, roughness: 0.86, metalness: 0.0 }),

    // Warm Modern Luxury Smooth Satin Cabinetry (Matches Photo's Warm Cashmere-Latte & Mushroom-Cream!)
    // ZERO fluted panels, minimal wood (NO Scandi look!)
    carpentryGreige: makePhys({
      color: 0xc2b3a1,
      roughness: 0.40,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
      envMapIntensity: 0.95,
    }),
    carpentryTaupe: makePhys({
      color: 0xd5c9b9,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.40,
      envMapIntensity: 0.92,
    }),
    carpentryStone: makePhys({
      color: 0xb0a394,
      roughness: 0.44,
      metalness: 0.03,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
    }),
    carpentrySage: makeStd({ color: 0xb4b8ae, roughness: 0.54, metalness: 0.02 }),
    // Unified Luxury Mocha Brown Kitchen Carpentry Palette (Lower, Upper, Oven Tower, Above-Fridge, Peninsula & Coffee Bar!)
    kitchenSageLower: makePhys({
      color: 0x6b5444,
      roughness: 0.42,
      metalness: 0.03,
      clearcoat: 0.16,
      clearcoatRoughness: 0.40,
      envMapIntensity: 0.92,
    }),
    kitchenBeigeUpper: makePhys({
      color: 0x6b5444,
      roughness: 0.42,
      metalness: 0.03,
      clearcoat: 0.16,
      clearcoatRoughness: 0.40,
      envMapIntensity: 0.92,
    }),
    carpentryWhite: makePhys({
      color: 0xf1ebe1,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35,
      envMapIntensity: 0.95,
    }),
    carpentryCharcoal: makePhys({
      color: 0x312c29,
      roughness: 0.38,
      metalness: 0.08,
      clearcoat: 0.22,
      clearcoatRoughness: 0.34,
      envMapIntensity: 1.05,
    }),
    // Minimal wood aliases -> smooth warm cashmere-latte & deep smoked espresso!
    oakWood: makePhys({
      color: 0xc2b3a1,
      roughness: 0.40,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
    }),
    walnutWood: makePhys({
      color: 0x3f352e,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.18,
      clearcoatRoughness: 0.36,
    }),
    teakWood: makeStd({ color: 0x52453b, roughness: 0.48, metalness: 0.04 }),
    flutedOak: makePhys({
      color: 0xc2b3a1,
      roughness: 0.40,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.38,
    }),
    flutedWalnut: makeStd({ color: 0x3f352e, roughness: 0.44, metalness: 0.04 }),

    // Real Photorealistic Sintered Stones & Bookmatched Luxury Marble!
    sinteredStoneKitchen: makePhys({
      map: kitchenStone.map,
      bumpMap: kitchenStone.bump,
      bumpScale: 0.0025,
      roughness: 0.20,
      metalness: 0.02,
      clearcoat: 0.62,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.25,
    }),
    sinteredStoneDining: makePhys({
      map: diningStone.map,
      bumpMap: diningStone.bump,
      bumpScale: 0.003,
      roughness: 0.18,
      metalness: 0.03,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.35,
    }),
    marbleTvFeature: makePhys({
      map: tvMarble.map,
      bumpMap: tvMarble.bump,
      bumpScale: 0.0025,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.30,
    }),
    quartz: makePhys({
      map: kitchenStone.map,
      bumpMap: kitchenStone.bump,
      bumpScale: 0.0025,
      roughness: 0.20,
      metalness: 0.02,
      clearcoat: 0.62,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.25,
    }),
    travertine: makeStd({ color: 0xdfd5c7, roughness: 0.50, metalness: 0.02, bumpMap: plasterBump, bumpScale: 0.004 }),
    ceramicWhite: makePhys({ color: 0xfbf8f3, roughness: 0.12, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),

    // Architectural Hardware & Metals (Warm Matte Black, Dark Titanium Gunmetal, Satin Nickel — ZERO Tacky Gold!)
    matteBlack: makePhys({ color: 0x22201e, roughness: 0.32, metalness: 0.66, clearcoat: 0.18, envMapIntensity: 1.15 }),
    brushedGunmetal: gunmetalMat,
    brushedNickel: satinNickelMat,
    brushedSteel: makePhys({ color: 0xc2beb8, roughness: 0.22, metalness: 0.86, envMapIntensity: 1.35 }),
    brushedBrass: gunmetalMat, // Zero yellow gold anywhere!
    shelterSteelDoor: makeStd({ color: 0x77736e, roughness: 0.44, metalness: 0.55 }),

    // Warm Cozy Soft Furnishings & Tactile Textiles (Matches Photo's Warm Mink-Taupe, Cream Bouclé & Soft Linen!)
    boucleCream: makeStd({ map: boucleTex, bumpMap: boucleTex, bumpScale: 0.005, roughness: 0.90, metalness: 0.0 }),
    taupeLeather: makePhys({
      color: 0x9f9081,
      roughness: 0.44,
      metalness: 0.04,
      bumpMap: leatherBump,
      bumpScale: 0.0035,
      sheen: 0.35,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xcabcae),
    }),
    diningChairDarkGrey: makePhys({
      color: 0x45484d,
      roughness: 0.48,
      metalness: 0.04,
      bumpMap: leatherBump,
      bumpScale: 0.0035,
      sheen: 0.32,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color(0x6b7078),
    }),
    rugWoven: makeStd({ map: rugTex, bumpMap: rugTex, bumpScale: 0.008, roughness: 0.94, metalness: 0.0 }),
    cushionTerracotta: makeStd({ color: 0xa27862, roughness: 0.88, metalness: 0.0, bumpMap: boucleTex, bumpScale: 0.004 }),
    cushionOlive: makeStd({ color: 0x7a8172, roughness: 0.88, metalness: 0.0, bumpMap: boucleTex, bumpScale: 0.004 }),
    bedLinenWhite: makeStd({ color: 0xf7f3ec, roughness: 0.86, metalness: 0.0, bumpMap: boucleTex, bumpScale: 0.003 }),
    bedDuvetWarmGrey: makeStd({ color: 0x8f8880, roughness: 0.88, metalness: 0.0, bumpMap: boucleTex, bumpScale: 0.004 }),
    bedDuvetSand: makeStd({ color: 0xc4b7a7, roughness: 0.88, metalness: 0.0, bumpMap: boucleTex, bumpScale: 0.004 }),
    leatherTan: makePhys({ color: 0x8d725c, roughness: 0.46, metalness: 0.04, bumpMap: leatherBump, bumpScale: 0.003 }),

    // Crystal-Clear Normal Silver Mirror (for Bath 1, Bath 2, Master Wardrobe Cloud Mirror & Vanity Mirror — NEVER dark/tinted!)
    mirror: makePhys({
      color: 0xf6f9fc,
      map: createNormalMirrorTexture(),
      roughness: 0.05,
      metalness: 0.36,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.25,
    }),
    tintedMirror: makePhys({
      color: 0x9e8970,
      roughness: 0.06,
      metalness: 0.86,
      clearcoat: 0.95,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.65,
    }),
    tintedWardrobeGlass: makePhys({
      color: 0x3b3128,
      transparent: true,
      opacity: 0.40,
      roughness: 0.06,
      metalness: 0.22,
      clearcoat: 0.90,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
      depthWrite: false,
    }),
    tvScreen: makePhys({ color: 0x101318, roughness: 0.08, metalness: 0.25, clearcoat: 0.90, clearcoatRoughness: 0.06 }),
    warmLed: new THREE.MeshStandardMaterial({
      color: 0xfff5e2,
      emissive: 0xffc875,
      emissiveIntensity: 1.85,
      roughness: 0.22,
      clippingPlanes: clip,
    }),
    pendantGlowWhite: new THREE.MeshStandardMaterial({
      color: 0xfff8ee,
      emissive: 0xffd79b,
      emissiveIntensity: 0.95,
      roughness: 0.32,
      clippingPlanes: clip,
    }),
    // Smooth Satin Backlit Frosted Acrylic Diffuser Panel for HDB BTO Toilet Ceiling Box-Ups!
    acrylicLightPanel: new THREE.MeshPhysicalMaterial({
      color: 0xfffaf0,
      emissive: 0xffe2b3,
      emissiveIntensity: 0.82,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
      clippingPlanes: clip,
    }),
    // Translucent Airy Sheer Day Curtains (Living Room & Main Bed Inner Layer — soft light-filtering ivory voile!)
    sheerDayCurtain: new THREE.MeshPhysicalMaterial({
      color: 0xfbf7f0,
      transparent: true,
      opacity: 0.56,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.70,
      sheenColor: new THREE.Color(0xfffaf2),
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes: clip,
    }),
    // Heavy Hotel-Grade Matte Blackout Curtains (Main Bedroom — dense warm espresso-taupe drape, 100% opaque!)
    blackoutCurtain: makeStd({
      color: 0x4b433d,
      map: createFabricTexture('#524942', '#3f3832'),
      bumpMap: boucleTex,
      bumpScale: 0.005,
      roughness: 0.92,
      metalness: 0.0,
    }),
    blackoutCurtainFold: makeStd({
      color: 0x3c3530,
      map: createFabricTexture('#433b35', '#322c27'),
      bumpMap: boucleTex,
      bumpScale: 0.005,
      roughness: 0.94,
      metalness: 0.0,
    }),
    // Soft Warm Cashmere-Linen Dimout Curtains (Bedroom 2 & Bedroom 3)
    dimoutCurtainLight: makeStd({
      color: 0xe6ddd1,
      map: boucleTex,
      bumpMap: boucleTex,
      bumpScale: 0.004,
      roughness: 0.90,
      metalness: 0.0,
    }),
    dimoutCurtainFold: makeStd({
      color: 0xd3c7b8,
      map: boucleTex,
      bumpMap: boucleTex,
      bumpScale: 0.004,
      roughness: 0.92,
      metalness: 0.0,
    }),
    windowGlass: new THREE.MeshPhysicalMaterial({
      color: 0xd9ebf5,
      transparent: true,
      opacity: 0.24,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 0.8,
      depthWrite: false,
      clippingPlanes: clip,
    }),
    showerGlass: new THREE.MeshPhysicalMaterial({
      color: 0xe2f0f5,
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      metalness: 0.05,
      depthWrite: false,
      clippingPlanes: clip,
    }),
    reededGlass: new THREE.MeshPhysicalMaterial({
      color: 0xe6eff2,
      map: createReededGlassTexture(32),
      transparent: true,
      opacity: 0.64,
      roughness: 0.20,
      metalness: 0.08,
      clearcoat: 0.5,
      depthWrite: false,
      clippingPlanes: clip,
    }),
    frostedGlass: new THREE.MeshPhysicalMaterial({
      color: 0xedeae4,
      transparent: true,
      opacity: 0.58,
      roughness: 0.38,
      metalness: 0.02,
      clippingPlanes: clip,
    }),
  };
}
