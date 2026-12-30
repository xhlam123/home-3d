# 4-Room HDB — Interactive 3D Home Tour

An interactive, 1:1 millimeter-scale 3D interior design walkthrough of a Singapore 4-Room HDB BTO apartment (12,555 × 9,150 mm, 2,600 mm ceiling height), optimized for mobile and desktop browsers.

👉 **Launch the Live 3D Tour:** https://xhlam123.github.io/home-3d/

---

## About This Project

This web application is a static, view-only 3D architectural showcase built to visualize spatial layout, cabinetry proportions, material pairings, lighting moods, and room-to-room flow prior to renovation. Every room and structural opening is modeled at true 1:1 scale in Three.js with physically based materials (PBR) and warm 3000K architectural lighting.

### Highlights & Interactive Elements

- **Three Viewing Modes:**
  - **Orbit (Dollhouse):** Opens with the ceiling hidden for an instant top-down 3D overview of the full apartment.
  - **Walk (First-Person):** Step inside any room at eye level with full HDB ceilings, recessed coves, ceiling fans, and backlit frosted acrylic bathroom box-ups.
  - **2D Plan:** Clean orthographic top-down architectural view.
- **Interactive Millwork & Fixtures (Tap or Click in 3D):**
  - **Doors & Windows:** Angled-louver mild steel main gate and weathered stone laminate main door with smart digital locks, Master Bedroom & Toilet sliding doors, Service Yard bifold glass door, 2-stage slide-and-swing Service Yard window, and Bathroom windows.
  - **Lighting, Fans & Legrand Wall Switches:** Interactive 1- to 4-gang matte dark-graphite Legrand switches and dedicated 20A toilet water heater switches throughout the unit—hovering any individual rocker highlights the exact light(s), spinning ceiling/oscillating fan, curvy living cove, kitchen track light, backsplash LED, or water heater it controls, and clicking toggles it on or off.
  - **Kitchen & Dining:** Mocha brown lower/upper cabinets, oven & fridge compartments, peninsula storage, flip-up Service Yard coffee counter, switch-controlled oscillating kitchen/dining corner fan, and an **expandable 4 ↔ 8-seater dining table**.
  - **Bedrooms & Living:** Master sliding & curved-corner wardrobes, integrated rounded vanity drawer, dual height-adjustable study desks, motorized-style curtains & tiltable blinds, Bomb Shelter concealed door & illuminated glass display niches, and tilt-out foyer shoe cabinet.
- **Architectural Overlays:**
  - **Ceiling Toggle:** Switch the full HDB slab, coves, and soffits on or off at any time.
  - **Common Corridor & Lift Lobby Toggle:** Step outside the main gate to explore the 1:1 common corridor, 3-lift lobby, staircase, wash area with refuse & recycling chutes, and neighbouring unit perimeter shells.
  - **System 4 Air-Con Focus:** X-ray view highlighting all 4 indoor fan coil units, the outdoor condenser on the 3 m² air-con ledge, boxed-up refrigerant trunking, and gravity condensate drains.
  - **HDB Dimensions & Reference Sheet:** Toggle official room measurements or inspect the 4-room layout sheet with pinch-to-zoom.

---

## Controls

### Mobile / Handphone
- **Orbit Mode:** 1-finger drag to rotate · 2-finger pinch to zoom · 2-finger drag to pan.
- **Walk Mode:** Drag anywhere to look around 360° · Hold the on-screen **Walk D-Pad** (`▲ ▼ ◀ ▶`) to move.
- **Quick Room Jump:** Swipe and tap any room pill along the bottom bar.
- **Interact:** Tap any door, cabinet, curtain, blind, desk, table, or fan.

### Desktop
- **Orbit Mode:** Left-drag to rotate · Right-drag to pan · Scroll to zoom · `WASD` / Arrow keys to pan.
- **Walk Mode:** Drag to look around · `WASD` / Arrow keys to walk · `Shift` to move faster · `Q` / `E` to adjust eye height.
- **Shortcuts:** `1` Orbit · `2` Walk · `3` 2D Plan · `O` Toggle Ceiling · `L` Air-Con Focus · `H` HDB Dimensions · `U` Switch Units (`mm`/`cm`/`m`/`ft`).

---

## Technical Overview

- **Rendering:** Vanilla JavaScript (ES Modules) + Three.js WebGL PBR renderer with custom warm interior IBL environment and CSS2D architectural labels.
- **Hosting:** 100% static client-side web app hosted on GitHub Pages — no backend server, database, or login required.
- **View-Only:** All interactions run locally in the visitor's browser and reset on page refresh.
