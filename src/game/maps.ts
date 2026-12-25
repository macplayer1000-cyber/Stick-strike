import { MapId, NavWaypoint, TacticalMap } from './types';

function connectWaypoints(waypoints: NavWaypoint[], pairs: Array<[number, number]>): void {
  for (const [a, b] of pairs) {
    const wa = waypoints.find((w) => w.id === a);
    const wb = waypoints.find((w) => w.id === b);
    if (wa && wb) {
      if (!wa.neighbors.includes(b)) wa.neighbors.push(b);
      if (!wb.neighbors.includes(a)) wb.neighbors.push(a);
    }
  }
}

// ---------------------------------------------------------------------------
// 1. DUST YARD (3200 x 2100) — CS2 Dust II Inspired Compound
// CT Spawn (top-center-left), Site B (top-left), Site A (top-right), T Spawn (bottom)
// ---------------------------------------------------------------------------
const DUST_YARD_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 1270, y: 240, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 1750, y: 1860, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 2080, y: 220, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 350, y: 315, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 1370, y: 1030, neighbors: [], tag: 'MID' },
  { id: 5, x: 760, y: 315, neighbors: [] },                  // CT -> B Doors
  { id: 6, x: 1620, y: 240, neighbors: [] },                 // CT -> A Ramp
  { id: 7, x: 2560, y: 220, neighbors: [] },                 // A Site -> A Long Top
  { id: 8, x: 2845, y: 840, neighbors: [] },                 // A Long / Pit Lane
  { id: 9, x: 2845, y: 1540, neighbors: [] },                // Long A Doors Approach
  { id: 10, x: 2350, y: 1760, neighbors: [] },               // T Outside Long
  { id: 11, x: 1940, y: 740, neighbors: [] },                // Catwalk / Short A Corner
  { id: 12, x: 2040, y: 615, neighbors: [] },                // A Short Drop / Stairs
  { id: 13, x: 1370, y: 580, neighbors: [] },                // CT Mid / Mid Doors North
  { id: 14, x: 1010, y: 1030, neighbors: [] },               // Lower B Tunnels
  { id: 15, x: 520, y: 1235, neighbors: [] },                // Upper B Tunnels Bend
  { id: 16, x: 350, y: 700, neighbors: [] },                 // B Tunnels Exit
  { id: 17, x: 720, y: 1620, neighbors: [] },                // T Outside B Tunnels
  { id: 18, x: 1480, y: 1660, neighbors: [] },               // T Mid / Suicide
  { id: 19, x: 1850, y: 675, z: 0, neighbors: [] },          // Catwalk Overlook Base
  { id: 20, x: 1665, y: 675, z: 2.6, neighbors: [] },        // Catwalk Overlook 2F
  { id: 21, x: 2220, y: 1165, z: 0, neighbors: [] },         // Mid Tower Stairs Base
  { id: 22, x: 2220, y: 975, z: 2.65, neighbors: [] },       // Mid Tower 2F
  { id: 23, x: 470, y: 495, z: 0, neighbors: [] },           // B Back Plat Base
  { id: 24, x: 230, y: 495, z: 2.55, neighbors: [] },        // B Back Plat 2F
];

connectWaypoints(DUST_YARD_WAYPOINTS, [
  [0, 5], [0, 6], [0, 13],
  [5, 3],
  [3, 16], [3, 23],
  [23, 24],
  [16, 15],
  [15, 14], [15, 17],
  [14, 4],
  [13, 4],
  [6, 2],
  [2, 7], [2, 12],
  [12, 11], [12, 19],
  [19, 20],
  [11, 4],
  [7, 8],
  [8, 9], [8, 22],
  [9, 10],
  [10, 21], [10, 1], [10, 18],
  [21, 22],
  [1, 18], [1, 17],
  [18, 4], [18, 17],
  [4, 21],
]);

// ---------------------------------------------------------------------------
// 2. MIRAGE COURT (3200 x 2100) — CS2 Mirage Inspired Arena
// CT Spawn (west), Site A (top-left), Site B (bottom-left), T Spawn (east)
// ---------------------------------------------------------------------------
const MIRAGE_COURT_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 230, y: 1050, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 2940, y: 1050, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 860, y: 340, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 860, y: 1760, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 1620, y: 1050, neighbors: [], tag: 'MID' },
  { id: 5, x: 300, y: 400, neighbors: [] },                  // CT -> Ticket / A Stairs
  { id: 6, x: 300, y: 1700, neighbors: [] },                 // CT -> Market Door
  { id: 7, x: 900, y: 1050, neighbors: [] },                 // Jungle / Window Room
  { id: 8, x: 1260, y: 600, neighbors: [] },                 // Connector (A <-> Mid)
  { id: 9, x: 1260, y: 1500, neighbors: [] },                // Catwalk / Short (Mid <-> B)
  { id: 10, x: 1640, y: 310, neighbors: [] },                // A Ramp
  { id: 11, x: 2340, y: 330, neighbors: [] },                // T Ramp / Palace Lobby
  { id: 12, x: 1640, y: 1790, neighbors: [] },               // B Apartments Hall
  { id: 13, x: 2340, y: 1770, neighbors: [] },               // T Apps Entry
  { id: 14, x: 2340, y: 1050, neighbors: [] },               // T Top Mid
  { id: 15, x: 2740, y: 580, neighbors: [] },                // T A Main Alley
  { id: 16, x: 2740, y: 1520, neighbors: [] },               // T B Main Alley
  { id: 17, x: 2150, y: 215, z: 0, neighbors: [] },          // Palace Stairs Base
  { id: 18, x: 1890, y: 235, z: 2.65, neighbors: [] },       // Palace 2F Overlook
  { id: 19, x: 460, y: 1050, z: 0, neighbors: [] },          // Window Nest Stairs Base
  { id: 20, x: 710, y: 1050, z: 2.65, neighbors: [] },       // Sniper's Window 2F
  { id: 21, x: 2140, y: 1865, z: 0, neighbors: [] },         // B Apps Stairs Base
  { id: 22, x: 1875, y: 1845, z: 2.6, neighbors: [] },       // B Apps 2F Balcony
];

connectWaypoints(MIRAGE_COURT_WAYPOINTS, [
  [0, 5], [0, 7], [0, 6], [0, 19],
  [5, 2],
  [6, 3],
  [7, 8], [7, 9], [7, 4],
  [2, 8], [2, 10],
  [3, 9], [3, 12],
  [8, 4], [8, 10],
  [9, 4], [9, 12],
  [10, 11],
  [11, 15], [11, 14], [11, 17],
  [17, 18],
  [19, 20],
  [12, 13],
  [13, 16], [13, 14], [13, 21],
  [21, 22],
  [4, 14],
  [14, 1], [15, 1], [16, 1],
]);

// ---------------------------------------------------------------------------
// 3. INFERNO ALLEY (3200 x 2100) — CS2 Inferno Inspired Tuscan Streets
// CT Spawn (east), Site A (top-right), Site B (bottom-right), T Spawn (west)
// ---------------------------------------------------------------------------
const INFERNO_ALLEY_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 2960, y: 1050, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 240, y: 1050, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 2340, y: 310, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 2340, y: 1790, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 1460, y: 1050, neighbors: [], tag: 'MID' },
  { id: 5, x: 2900, y: 380, neighbors: [] },                 // CT -> Library / Site A
  { id: 6, x: 2900, y: 1720, neighbors: [] },                // CT -> Construction / Site B
  { id: 7, x: 2040, y: 1050, neighbors: [] },                // Archway / Speedwalk
  { id: 8, x: 1650, y: 320, neighbors: [] },                 // Boiler / Short A
  { id: 9, x: 840, y: 290, neighbors: [] },                  // Alt Mid / T Apps
  { id: 10, x: 1650, y: 1790, neighbors: [] },               // Banana Car / Top Banana
  { id: 11, x: 840, y: 1770, neighbors: [] },                // Bottom Banana / Logs
  { id: 12, x: 860, y: 1050, neighbors: [] },                // T Mid Ramp
  { id: 13, x: 350, y: 440, neighbors: [] },                 // T Bridge -> Alt Mid
  { id: 14, x: 350, y: 1660, neighbors: [] },                // T Steps -> Banana
  { id: 15, x: 1015, y: 215, z: 0, neighbors: [] },          // Apartments Stairs Base
  { id: 16, x: 1280, y: 255, z: 2.6, neighbors: [] },        // Apartments Balcony 2F
  { id: 17, x: 1020, y: 1725, z: 0, neighbors: [] },         // Banana Terrace Stairs Base
  { id: 18, x: 1290, y: 1775, z: 2.55, neighbors: [] },      // Banana Terrace 2F
  { id: 19, x: 2110, y: 690, z: 0, neighbors: [] },          // Arch Guardhouse Base
  { id: 20, x: 2110, y: 950, z: 2.6, neighbors: [] },        // Arch Guardhouse 2F
];

connectWaypoints(INFERNO_ALLEY_WAYPOINTS, [
  [0, 5], [0, 6], [0, 7],
  [5, 2],
  [6, 3],
  [7, 2], [7, 3], [7, 4],
  [2, 8], [2, 19],
  [3, 10],
  [8, 4], [8, 9],
  [9, 13], [9, 15],
  [15, 16],
  [10, 4], [10, 11],
  [11, 14], [11, 17],
  [17, 18],
  [19, 20],
  [4, 12],
  [12, 1], [13, 1], [14, 1],
]);

// ---------------------------------------------------------------------------
// 4. NUKE SILO (3200 x 2100) — CS2 Nuke Inspired Industrial Complex
// CT Spawn (top-left), Reactor A (top-mid-left), Silo B (bottom-left), Yard (east), T (bottom-right)
// ---------------------------------------------------------------------------
const NUKE_SILO_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 260, y: 270, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 2920, y: 1820, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 1000, y: 360, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 390, y: 1220, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 1620, y: 1040, neighbors: [], tag: 'MID' },
  { id: 5, x: 640, y: 280, neighbors: [] },                  // Heaven / Mini
  { id: 6, x: 280, y: 740, neighbors: [] },                  // Hell / Lockers
  { id: 7, x: 1000, y: 1040, neighbors: [] },                // Control Room / Decon
  { id: 8, x: 1650, y: 360, neighbors: [] },                 // Main / Squeaky
  { id: 9, x: 2700, y: 340, neighbors: [] },                 // Outside Yard (Red/Blue Containers)
  { id: 10, x: 2720, y: 1040, neighbors: [] },               // Outside Silo Lane
  { id: 11, x: 2150, y: 1040, neighbors: [] },               // Lobby
  { id: 12, x: 1000, y: 1700, neighbors: [] },               // Ramp to B
  { id: 13, x: 1960, y: 1760, neighbors: [] },               // T Ramp Approach
  { id: 14, x: 230, y: 380, z: 0, neighbors: [] },           // Heaven Catwalk Base
  { id: 15, x: 510, y: 295, z: 2.7, neighbors: [] },         // Heaven 2F
  { id: 16, x: 2145, y: 1335, z: 0, neighbors: [] },         // Lobby Silo Base
  { id: 17, x: 2145, y: 1055, z: 2.7, neighbors: [] },        // Lobby Silo 2F
  { id: 18, x: 2970, y: 340, z: 0, neighbors: [] },          // Yard Secret Deck Base
  { id: 19, x: 2680, y: 340, z: 2.6, neighbors: [] },        // Yard Secret Deck 2F
];

connectWaypoints(NUKE_SILO_WAYPOINTS, [
  [0, 5], [0, 6], [0, 14],
  [14, 15],
  [5, 2],
  [6, 3], [6, 7],
  [2, 7], [2, 8],
  [3, 7], [3, 12],
  [7, 4],
  [8, 9], [8, 4],
  [9, 10], [9, 18],
  [18, 19],
  [10, 1], [10, 11],
  [4, 11],
  [11, 13], [11, 16],
  [16, 17],
  [7, 12],
  [12, 13],
  [13, 1], [13, 16],
]);

// ---------------------------------------------------------------------------
// 5. HAVEN SHRINE (3360 x 2240) — Expanded 3-Site Monastery (A / B / C)
// CT Spawn (west), Sites A / B / C (west-center), T Spawn (east)
// ---------------------------------------------------------------------------
const HAVEN_SHRINE_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 230, y: 1120, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 3110, y: 1120, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 860, y: 310, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 1175, y: 1120, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 860, y: 1930, neighbors: [], tag: 'SITE_C' },
  { id: 5, x: 1680, y: 1120, neighbors: [], tag: 'MID' },
  { id: 6, x: 310, y: 340, neighbors: [] },                  // CT -> A Ramp
  { id: 7, x: 690, y: 1120, neighbors: [] },                 // CT -> B Door
  { id: 8, x: 310, y: 1900, neighbors: [] },                 // CT -> C Link
  { id: 9, x: 1460, y: 600, neighbors: [] },                 // A-B Short Link
  { id: 10, x: 1515, y: 1650, neighbors: [] },               // B-C Garage Doors Link
  { id: 11, x: 1520, y: 310, neighbors: [] },                // A Long Corridor
  { id: 12, x: 2220, y: 310, neighbors: [] },                // T A Lobby
  { id: 13, x: 2940, y: 380, neighbors: [] },                // T A Garden
  { id: 14, x: 1520, y: 1930, neighbors: [] },               // C Long Tunnel
  { id: 15, x: 2220, y: 1930, neighbors: [] },               // T C Lobby
  { id: 16, x: 2940, y: 1860, neighbors: [] },               // T C Garden
  { id: 17, x: 2240, y: 1120, neighbors: [] },               // T Mid Plaza
  { id: 18, x: 2800, y: 1120, neighbors: [] },               // T Mid Arch
  { id: 19, x: 1620, y: 215, z: 0, neighbors: [] },          // A Heaven Base
  { id: 20, x: 1280, y: 280, z: 2.65, neighbors: [] },       // A Heaven 2F
  { id: 21, x: 2380, y: 1120, z: 0, neighbors: [] },         // Bell Tower Base
  { id: 22, x: 2060, y: 1120, z: 2.7, neighbors: [] },       // Bell Tower 2F
  { id: 23, x: 1620, y: 2020, z: 0, neighbors: [] },         // C Garage Overlook Base
  { id: 24, x: 1280, y: 1945, z: 2.6, neighbors: [] },       // C Garage Overlook 2F
];

connectWaypoints(HAVEN_SHRINE_WAYPOINTS, [
  [0, 6], [0, 7], [0, 8],
  [6, 2],
  [7, 3],
  [8, 4],
  [2, 9], [2, 11],
  [3, 9], [3, 10], [3, 5],
  [4, 10], [4, 14],
  [9, 5],
  [10, 5],
  [11, 12], [11, 19],
  [19, 20],
  [12, 13], [12, 17],
  [13, 1],
  [14, 15], [14, 23],
  [23, 24],
  [15, 16], [15, 17],
  [16, 1],
  [5, 17],
  [17, 18], [17, 21],
  [21, 22],
  [18, 1],
]);

// ---------------------------------------------------------------------------
// 6. LOTUS RUINS (3360 x 2240) — Expanded 3-Site Ancient Temple
// CT Spawn (east), Sites A / B / C (east-center), T Spawn (west)
// ---------------------------------------------------------------------------
const LOTUS_RUINS_WAYPOINTS: NavWaypoint[] = [
  { id: 0, x: 3130, y: 1120, neighbors: [], tag: 'CT_SPAWN' },
  { id: 1, x: 250, y: 1120, neighbors: [], tag: 'T_SPAWN' },
  { id: 2, x: 2500, y: 310, neighbors: [], tag: 'SITE_A' },
  { id: 3, x: 2160, y: 1120, neighbors: [], tag: 'SITE_B' },
  { id: 4, x: 2500, y: 1930, neighbors: [], tag: 'SITE_C' },
  { id: 5, x: 1680, y: 1120, neighbors: [], tag: 'MID' },
  { id: 6, x: 3050, y: 340, neighbors: [] },                 // CT -> A Stairs
  { id: 7, x: 2670, y: 1120, neighbors: [] },                // CT -> B Door
  { id: 8, x: 3050, y: 1900, neighbors: [] },                // CT -> C Waterfall
  { id: 9, x: 1945, y: 585, neighbors: [] },                 // Rotating Door A-B
  { id: 10, x: 1945, y: 1650, neighbors: [] },               // Rotating Door B-C
  { id: 11, x: 1840, y: 310, neighbors: [] },                // A Tree / Root
  { id: 12, x: 1140, y: 310, neighbors: [] },                // T A Lobby
  { id: 13, x: 415, y: 380, neighbors: [] },                 // T A Pillars
  { id: 14, x: 1840, y: 1930, neighbors: [] },               // C Bend
  { id: 15, x: 1140, y: 1930, neighbors: [] },               // T C Lobby
  { id: 16, x: 415, y: 1860, neighbors: [] },                // T C Mound
  { id: 17, x: 1120, y: 1120, neighbors: [] },               // T Mid Approach
  { id: 18, x: 560, y: 1120, neighbors: [] },                // T Ruins Arch
  { id: 19, x: 1740, y: 215, z: 0, neighbors: [] },          // A Treehouse Base
  { id: 20, x: 2080, y: 280, z: 2.65, neighbors: [] },       // A Treehouse 2F
  { id: 21, x: 960, y: 1120, z: 0, neighbors: [] },          // Temple Overlook Base
  { id: 22, x: 1280, y: 1120, z: 2.7, neighbors: [] },       // Temple Overlook 2F
  { id: 23, x: 1740, y: 2020, z: 0, neighbors: [] },         // C Waterfall Base
  { id: 24, x: 2080, y: 1945, z: 2.6, neighbors: [] },       // C Waterfall 2F
];

connectWaypoints(LOTUS_RUINS_WAYPOINTS, [
  [0, 6], [0, 7], [0, 8],
  [6, 2],
  [7, 3],
  [8, 4],
  [2, 9], [2, 11],
  [3, 9], [3, 10], [3, 5],
  [4, 10], [4, 14],
  [9, 5],
  [10, 5],
  [11, 12], [11, 19],
  [19, 20],
  [12, 13], [12, 17],
  [13, 1],
  [14, 15], [14, 23],
  [23, 24],
  [15, 16], [15, 17],
  [16, 1],
  [5, 17],
  [17, 18], [17, 21],
  [21, 22],
  [18, 1],
]);

export const TACTICAL_MAPS: Record<MapId, TacticalMap> = {
  dust_yard: {
    id: 'dust_yard',
    name: 'Dust Yard',
    subtitle: 'CS2 Dust II Layout · Long A, Mid Doors & B Tunnels',
    width: 3200,
    height: 2100,
    floorColor: '#d2c3aa',
    corridorColor: '#c1b196',
    walls: [
      // Outer towering perimeter fortress walls (9.2m)
      { x: 0, y: 0, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2055, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },
      { x: 3155, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },

      // Site B enclosure (Top-Left, tall 7.2m sandstone walls; B Doors at x:580..720 y:160..340, B Window at x:640 y:450..600)
      { x: 560, y: 45, w: 75, h: 120, material: 'concrete', penetrable: false, height: 16 },
      { x: 560, y: 365, w: 75, h: 280, material: 'concrete', penetrable: false, height: 16 },
      { x: 45, y: 605, w: 215, h: 70, material: 'concrete', penetrable: false, height: 16 },
      { x: 455, y: 605, w: 180, h: 70, material: 'concrete', penetrable: false, height: 16 },
      // Wallbangable B Double Doors panel inside doorway
      { x: 572, y: 165, w: 50, h: 90, material: 'wood', penetrable: true, height: 15 },

      // Upper & Lower B Tunnels corridor walls (West side)
      { x: 640, y: 740, w: 80, h: 345, material: 'concrete', penetrable: false, height: 16 },
      { x: 45, y: 1340, w: 490, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 840, y: 1340, w: 410, h: 75, material: 'concrete', penetrable: false, height: 16 },

      // CT Spawn / CT Mid framing & Mid Double Doors (choke at y:710..780)
      { x: 900, y: 375, w: 280, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1360, y: 375, w: 145, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1000, y: 710, w: 240, h: 70, material: 'concrete', penetrable: false, height: 16 },
      { x: 1430, y: 710, w: 160, h: 70, material: 'concrete', penetrable: false, height: 16 },
      // Mid Double Doors (wallbangable wood!)
      { x: 1245, y: 718, w: 65, h: 54, material: 'wood', penetrable: true, height: 15 },

      // Catwalk / Short A & Site A structural dividers
      { x: 1840, y: 45, w: 75, h: 145, material: 'concrete', penetrable: false, height: 16 },
      { x: 1860, y: 390, w: 75, h: 205, material: 'concrete', penetrable: false, height: 16 },
      { x: 1500, y: 710, w: 260, h: 70, material: 'concrete', penetrable: false, height: 16 },
      { x: 2340, y: 410, w: 80, h: 420, material: 'concrete', penetrable: false, height: 16 },

      // Long A / Pit / Long Doors (East lane, wide sniper corridor)
      { x: 2340, y: 1210, w: 80, h: 420, material: 'concrete', penetrable: false, height: 16 },
      { x: 2420, y: 1360, w: 260, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 2910, y: 1360, w: 245, h: 75, material: 'concrete', penetrable: false, height: 16 },
      // Long A Double Doors (wallbangable!)
      { x: 2685, y: 1370, w: 95, h: 54, material: 'wood', penetrable: true, height: 15 },

      // T Spawn & T Suicide Mid walls
      { x: 960, y: 1490, w: 380, h: 70, material: 'concrete', penetrable: false, height: 16 },
      { x: 1640, y: 1490, w: 460, h: 70, material: 'concrete', penetrable: false, height: 16 },

      // Site A cover (Goose corner crates + Car shipping container + Default crates)
      { x: 2040, y: 100, w: 86, h: 68, material: 'wood', penetrable: true, height: 14 },
      { x: 2210, y: 275, w: 92, h: 78, material: 'metal', penetrable: false, height: 15 },
      { x: 2075, y: 345, w: 68, h: 58, material: 'wood', penetrable: true, height: 11 }, // crouch box

      // Site B cover (Big Box, Car, Tunnel cover)
      { x: 260, y: 175, w: 84, h: 78, material: 'wood', penetrable: true, height: 15 },
      { x: 430, y: 195, w: 78, h: 64, material: 'metal', penetrable: false, height: 15 },
      { x: 140, y: 335, w: 64, h: 54, material: 'concrete', penetrable: false, height: 12 }, // low masonry half-wall

      // Mid Xbox, A Long Pit cover, Tunnels crates
      { x: 1495, y: 1100, w: 78, h: 72, material: 'wood', penetrable: true, height: 14 }, // Xbox
      { x: 2770, y: 560, w: 105, h: 70, material: 'metal', penetrable: false, height: 15 }, // A Long Blue Car
      { x: 2980, y: 1020, w: 92, h: 62, material: 'concrete', penetrable: false, height: 12 }, // Pit half-wall
      { x: 515, y: 950, w: 72, h: 66, material: 'wood', penetrable: true, height: 13 },
      { x: 1225, y: 1330, w: 74, h: 62, material: 'wood', penetrable: true, height: 13 },

      // Elevated 2F cover
      { x: 1620, y: 600, w: 58, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.6, maxElev: 3.75 },
      { x: 155, y: 465, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.55, maxElev: 3.7 },
    ],
    platforms: [
      {
        // A Short / Catwalk Overlook 2F
        x: 1580, y: 560, w: 230, h: 210, elevation: 2.6, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 635, to: 715 }, { side: 'N', from: 1665, to: 1730 }],
        pillars: true,
      },
      {
        // Mid Overlook Tower 2F + Upper Sniper Crow's Nest
        x: 2110, y: 880, w: 220, h: 210, elevation: 2.65, thickness: 0.26, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'S', from: 2180, to: 2260 }, { side: 'N', from: 2180, to: 2245 }],
        pillars: true,
      },
      {
        x: 2115, y: 895, w: 110, h: 105, elevation: 4.8, thickness: 0.22, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 918, to: 978 }],
        pillars: true,
      },
      {
        // B Site Back Plat 2F
        x: 110, y: 410, w: 260, h: 175, elevation: 2.55, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 455, to: 535 }, { side: 'N', from: 210, to: 270 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 1810, y: 640, w: 120, h: 70, dir: 'W', minElev: 0, maxElev: 2.6, material: 'concrete', steps: 10 },
      { x: 2185, y: 1090, w: 70, h: 125, dir: 'N', minElev: 0, maxElev: 2.65, material: 'metal', steps: 10 },
      { x: 370, y: 460, w: 125, h: 70, dir: 'W', minElev: 0, maxElev: 2.55, material: 'concrete', steps: 10 },
    ],
    ladders: [
      { x: 1670, y: 524, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.6 },
      { x: 2185, y: 844, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.65 },
      { x: 2225, y: 920, w: 36, h: 52, faceDir: 'W', minElev: 2.65, maxElev: 4.8 },
      { x: 212, y: 374, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.55 },
    ],
    sites: [
      { id: 'A', x: 1940, y: 100, w: 380, h: 320 },
      { id: 'B', x: 105, y: 110, w: 420, h: 280 },
    ],
    ctSpawns: [
      { x: 1015, y: 170 },
      { x: 1120, y: 170 },
      { x: 1225, y: 170 },
      { x: 1065, y: 265 },
      { x: 1180, y: 265 },
    ],
    tSpawns: [
      { x: 1645, y: 1850 },
      { x: 1750, y: 1850 },
      { x: 1855, y: 1850 },
      { x: 1700, y: 1945 },
      { x: 1805, y: 1945 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 1120, y: 220 },
      { name: 'T Spawn', x: 1750, y: 1875 },
      { name: 'Site A', x: 2130, y: 260 },
      { name: 'Site B', x: 315, y: 250 },
      { name: 'Mid Doors', x: 1345, y: 745 },
      { name: 'Mid Xbox', x: 1465, y: 1020 },
      { name: 'A Long', x: 2810, y: 840 },
      { name: 'Catwalk', x: 1720, y: 675 },
      { name: 'B Tunnels', x: 520, y: 1020 },
      { name: 'Long Doors', x: 2765, y: 1400 },
    ],
    waypoints: DUST_YARD_WAYPOINTS,
  },

  mirage_court: {
    id: 'mirage_court',
    name: 'Mirage Court',
    subtitle: 'CS2 Mirage Layout · Palace, Sniper Window & Apartments',
    width: 3200,
    height: 2100,
    floorColor: '#cfc5b6',
    corridorColor: '#bdb2a1',
    walls: [
      // Outer towering stucco walls (9.2m)
      { x: 0, y: 0, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2055, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },
      { x: 3155, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },

      // CT Ticket & Market walls separating CT Spawn from Sites A & B
      { x: 460, y: 540, w: 80, h: 330, material: 'concrete', penetrable: false, height: 16 },
      { x: 460, y: 1230, w: 80, h: 330, material: 'concrete', penetrable: false, height: 16 },

      // Top A / Mid divider walls (Connector opening at x:1100..1420)
      { x: 760, y: 560, w: 340, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1420, y: 560, w: 540, h: 75, material: 'concrete', penetrable: false, height: 16 },

      // Bottom B / Mid divider walls (Catwalk/Short opening at x:1100..1420)
      { x: 760, y: 1465, w: 340, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1420, y: 1465, w: 540, h: 75, material: 'concrete', penetrable: false, height: 16 },

      // T-side Palace & Apartments dividing buildings (7.2m tall)
      { x: 2140, y: 500, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },
      { x: 2140, y: 1240, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },
      { x: 2560, y: 610, w: 80, h: 290, material: 'concrete', penetrable: false, height: 16 },
      { x: 2560, y: 1200, w: 80, h: 290, material: 'concrete', penetrable: false, height: 16 },

      // Site A CS2 landmarks (Triple Box, Tetris, Firebox, Ticket Booth)
      { x: 775, y: 160, w: 120, h: 72, material: 'metal', penetrable: false, height: 15 }, // Triple / Ticket
      { x: 1005, y: 190, w: 80, h: 76, material: 'wood', penetrable: true, height: 14 },  // Default A
      { x: 1185, y: 165, w: 70, h: 62, material: 'wood', penetrable: true, height: 11 },  // Firebox half-box

      // Site B CS2 landmarks (B Van, Default, Bench)
      { x: 775, y: 1865, w: 125, h: 72, material: 'metal', penetrable: false, height: 15 }, // B Van
      { x: 1005, y: 1835, w: 80, h: 76, material: 'wood', penetrable: true, height: 14 },  // Default B
      { x: 1200, y: 1875, w: 76, h: 56, material: 'concrete', penetrable: false, height: 12 }, // Bench half-wall

      // Mid tactical boxes & Connector/Underpass cover
      { x: 1640, y: 895, w: 82, h: 78, material: 'wood', penetrable: true, height: 14 }, // Mid Boxes
      { x: 1320, y: 890, w: 68, h: 68, material: 'wood', penetrable: true, height: 13 },
      { x: 2020, y: 1135, w: 68, h: 68, material: 'wood', penetrable: true, height: 13 },
      { x: 1550, y: 165, w: 70, h: 66, material: 'wood', penetrable: true, height: 13 },  // A Ramp cover
      { x: 1550, y: 1885, w: 70, h: 66, material: 'wood', penetrable: true, height: 13 }, // B Apps cover

      // Elevated 2F cover
      { x: 1815, y: 185, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.65, maxElev: 3.8 },
      { x: 1815, y: 1795, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.6, maxElev: 3.75 },
    ],
    platforms: [
      {
        // A Palace 2F Balcony
        x: 1775, y: 145, w: 260, h: 260, elevation: 2.65, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 175, to: 255 }, { side: 'S', from: 1875, to: 1935 }],
        pillars: true,
      },
      {
        // CT Sniper's Nest / Window 2F
        x: 615, y: 925, w: 205, h: 250, elevation: 2.65, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 1010, to: 1090 }, { side: 'E', from: 1020, to: 1080 }],
        pillars: true,
      },
      {
        // B Apartments 2F Balcony
        x: 1750, y: 1680, w: 270, h: 260, elevation: 2.6, thickness: 0.26, material: 'wood',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 1825, to: 1905 }, { side: 'N', from: 1860, to: 1920 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 2035, y: 180, w: 135, h: 70, dir: 'W', minElev: 0, maxElev: 2.65, material: 'concrete', steps: 10 },
      { x: 480, y: 1015, w: 135, h: 70, dir: 'E', minElev: 0, maxElev: 2.65, material: 'concrete', steps: 10 },
      { x: 2020, y: 1830, w: 135, h: 70, dir: 'W', minElev: 0, maxElev: 2.6, material: 'wood', steps: 10 },
    ],
    ladders: [
      { x: 1875, y: 405, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.65 },
      { x: 820, y: 1022, w: 36, h: 56, faceDir: 'W', minElev: 0, maxElev: 2.65 },
      { x: 1860, y: 1644, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.6 },
    ],
    sites: [
      { id: 'A', x: 650, y: 115, w: 460, h: 375 },
      { id: 'B', x: 650, y: 1610, w: 460, h: 375 },
    ],
    ctSpawns: [
      { x: 155, y: 920 },
      { x: 155, y: 1050 },
      { x: 155, y: 1180 },
      { x: 265, y: 985 },
      { x: 265, y: 1115 },
    ],
    tSpawns: [
      { x: 3005, y: 920 },
      { x: 3005, y: 1050 },
      { x: 3005, y: 1180 },
      { x: 2895, y: 985 },
      { x: 2895, y: 1115 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 220, y: 1050 },
      { name: 'T Spawn', x: 2945, y: 1050 },
      { name: 'Site A', x: 880, y: 300 },
      { name: 'Site B', x: 880, y: 1800 },
      { name: 'Mid Courtyard', x: 1680, y: 1050 },
      { name: 'Palace 2F', x: 1900, y: 275 },
      { name: "Sniper's Window", x: 715, y: 1050 },
      { name: 'Connector', x: 1280, y: 740 },
      { name: 'Catwalk', x: 1280, y: 1360 },
      { name: 'B Apartments', x: 1880, y: 1810 },
    ],
    waypoints: MIRAGE_COURT_WAYPOINTS,
  },

  inferno_alley: {
    id: 'inferno_alley',
    name: 'Inferno Alley',
    subtitle: 'CS2 Inferno Layout · Banana, Apartments & Archway',
    width: 3200,
    height: 2100,
    floorColor: '#d0bea9',
    corridorColor: '#bba78f',
    walls: [
      // Outer towering Tuscan walls (9.2m)
      { x: 0, y: 0, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2055, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },
      { x: 3155, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },

      // T Apartments & Long Banana enclosed alleyway walls (7.2m tall!)
      { x: 470, y: 515, w: 480, h: 80, material: 'concrete', penetrable: false, height: 16 },
      { x: 470, y: 1505, w: 720, h: 80, material: 'concrete', penetrable: false, height: 16 },

      // Mid / Arch / Boiler / Top Mid structural alleys
      { x: 1220, y: 515, w: 80, h: 350, material: 'concrete', penetrable: false, height: 16 },
      { x: 1220, y: 1235, w: 80, h: 350, material: 'concrete', penetrable: false, height: 16 },
      { x: 1810, y: 515, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },
      { x: 1810, y: 1225, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },

      // CT Library / Arch / Construction divider separating Site A & B (CT Arch opening at y:940..1160)
      { x: 2560, y: 580, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },
      { x: 2560, y: 1160, w: 85, h: 360, material: 'concrete', penetrable: false, height: 16 },

      // Banana Half-Wall (crouch peekable!) & Car cover
      { x: 960, y: 1835, w: 96, h: 58, material: 'concrete', penetrable: false, height: 12 }, // Half-Wall
      { x: 1565, y: 1820, w: 115, h: 72, material: 'metal', penetrable: false, height: 15 },   // Banana Car

      // Site A cover (Default Quad, Pit wall, Balcony box)
      { x: 2210, y: 145, w: 84, h: 72, material: 'wood', penetrable: true, height: 14 },
      { x: 2430, y: 345, w: 78, h: 86, material: 'metal', penetrable: false, height: 15 },
      { x: 2050, y: 380, w: 72, h: 54, material: 'concrete', penetrable: false, height: 12 },

      // Site B cover (First & Second Oranges, New Box, Coffins)
      { x: 2200, y: 1850, w: 84, h: 70, material: 'wood', penetrable: true, height: 14 },
      { x: 2425, y: 1615, w: 78, h: 78, material: 'wood', penetrable: true, height: 15 },
      { x: 2070, y: 1665, w: 72, h: 60, material: 'metal', penetrable: false, height: 14 },

      // Mid & Apartments tactical crates
      { x: 1060, y: 905, w: 74, h: 74, material: 'wood', penetrable: true, height: 13 },
      { x: 1545, y: 225, w: 74, h: 68, material: 'wood', penetrable: true, height: 13 },
      { x: 1350, y: 315, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.6, maxElev: 3.75 },
    ],
    platforms: [
      {
        // Apartments 2F Balcony + Rooftop Watchtower
        x: 1165, y: 145, w: 255, h: 255, elevation: 2.6, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 175, to: 255 }, { side: 'S', from: 1315, to: 1375 }],
        pillars: true,
      },
      {
        x: 1190, y: 160, w: 120, h: 110, elevation: 4.75, thickness: 0.22, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 185, to: 245 }],
        pillars: true,
      },
      {
        // Banana Terrace 2F
        x: 1165, y: 1645, w: 265, h: 255, elevation: 2.55, thickness: 0.26, material: 'wood',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 1685, to: 1765 }, { side: 'N', from: 1295, to: 1355 }],
        pillars: true,
      },
      {
        // Arch Guardhouse 2F
        x: 1995, y: 845, w: 230, h: 255, elevation: 2.6, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'N', from: 2070, to: 2150 }, { side: 'W', from: 940, to: 1005 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 1030, y: 180, w: 135, h: 70, dir: 'E', minElev: 0, maxElev: 2.6, material: 'concrete', steps: 10 },
      { x: 1035, y: 1690, w: 130, h: 70, dir: 'E', minElev: 0, maxElev: 2.55, material: 'wood', steps: 10 },
      { x: 2075, y: 710, w: 70, h: 135, dir: 'S', minElev: 0, maxElev: 2.6, material: 'concrete', steps: 10 },
    ],
    ladders: [
      { x: 1315, y: 400, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.6 },
      { x: 1310, y: 188, w: 36, h: 52, faceDir: 'W', minElev: 2.6, maxElev: 4.75 },
      { x: 1295, y: 1609, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.55 },
      { x: 1959, y: 945, w: 36, h: 56, faceDir: 'E', minElev: 0, maxElev: 2.6 },
    ],
    sites: [
      { id: 'A', x: 2090, y: 115, w: 430, h: 365 },
      { id: 'B', x: 2090, y: 1615, w: 430, h: 365 },
    ],
    ctSpawns: [
      { x: 3020, y: 920 },
      { x: 3020, y: 1050 },
      { x: 3020, y: 1180 },
      { x: 2910, y: 985 },
      { x: 2910, y: 1115 },
    ],
    tSpawns: [
      { x: 165, y: 920 },
      { x: 165, y: 1050 },
      { x: 165, y: 1180 },
      { x: 275, y: 985 },
      { x: 275, y: 1115 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 2960, y: 1050 },
      { name: 'T Spawn', x: 230, y: 1050 },
      { name: 'Site A', x: 2305, y: 300 },
      { name: 'Site B', x: 2305, y: 1800 },
      { name: 'Banana', x: 1280, y: 1800 },
      { name: 'Half-Wall', x: 1010, y: 1800 },
      { name: 'Top Mid', x: 1460, y: 1050 },
      { name: 'Apartments', x: 1320, y: 275 },
      { name: 'Archway', x: 2040, y: 1050 },
    ],
    waypoints: INFERNO_ALLEY_WAYPOINTS,
  },

  nuke_silo: {
    id: 'nuke_silo',
    name: 'Nuke Silo',
    subtitle: 'CS2 Nuke Layout · Outside Yard Containers, Reactor A & Silo B',
    width: 3200,
    height: 2100,
    floorColor: '#bac2cb',
    corridorColor: '#9ea8b4',
    walls: [
      // Outer towering nuclear facility perimeter (9.2m)
      { x: 0, y: 0, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2055, w: 3200, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },
      { x: 3155, y: 45, w: 45, h: 2010, material: 'concrete', penetrable: false, height: 18 },

      // CT / Heaven / Reactor A / Silo B structural steel & concrete bulkheads (7.2m)
      { x: 520, y: 515, w: 430, h: 75, material: 'metal', penetrable: false, height: 17 },
      { x: 165, y: 1480, w: 500, h: 75, material: 'metal', penetrable: false, height: 17 },
      { x: 1275, y: 140, w: 80, h: 140, material: 'metal', penetrable: false, height: 17 },
      { x: 1275, y: 425, w: 80, h: 100, material: 'metal', penetrable: false, height: 17 },

      // Central Vent & Control Room walls + Squeaky Door
      { x: 1275, y: 760, w: 80, h: 210, material: 'concrete', penetrable: false, height: 16 },
      { x: 1275, y: 1120, w: 80, h: 210, material: 'concrete', penetrable: false, height: 16 },
      { x: 1850, y: 690, w: 80, h: 260, material: 'concrete', penetrable: false, height: 16 },
      { x: 1850, y: 1120, w: 80, h: 230, material: 'concrete', penetrable: false, height: 16 },
      { x: 1380, y: 525, w: 180, h: 70, material: 'metal', penetrable: false, height: 17 },
      { x: 1740, y: 525, w: 130, h: 70, material: 'metal', penetrable: false, height: 17 },
      { x: 1380, y: 1435, w: 490, h: 70, material: 'metal', penetrable: false, height: 17 },
      { x: 1450, y: 210, w: 45, h: 90, material: 'wood', penetrable: true, height: 15 }, // Squeaky Doors!

      // Outside Yard & Lobby dividers
      { x: 2330, y: 520, w: 85, h: 360, material: 'metal', penetrable: false, height: 17 },
      { x: 2330, y: 1200, w: 85, h: 360, material: 'metal', penetrable: false, height: 17 },

      // Reactor A containers & crates
      { x: 930, y: 150, w: 110, h: 78, material: 'metal', penetrable: false, height: 17 }, // Double-stacked reactor
      { x: 750, y: 395, w: 74, h: 70, material: 'wood', penetrable: true, height: 14 },

      // Silo B containers & crates
      { x: 215, y: 1090, w: 110, h: 78, material: 'metal', penetrable: false, height: 17 },
      { x: 585, y: 1195, w: 74, h: 70, material: 'wood', penetrable: true, height: 14 },

      // Outside Yard iconic Red & Blue Shipping Containers (3.6m & 5.8m tall!)
      { x: 2120, y: 240, w: 115, h: 75, material: 'metal', penetrable: false, height: 16 },
      { x: 2450, y: 625, w: 135, h: 78, material: 'metal', penetrable: false, height: 17 }, // Double-stack Red/Blue!
      { x: 1685, y: 875, w: 76, h: 76, material: 'wood', penetrable: true, height: 13 },  // Vent crate
      { x: 1480, y: 1605, w: 82, h: 70, material: 'wood', penetrable: true, height: 13 },  // Ramp crate

      // Elevated rooftop cover
      { x: 445, y: 165, w: 54, h: 54, material: 'metal', penetrable: false, height: 11, minElev: 2.7, maxElev: 3.9 },
    ],
    platforms: [
      {
        // Heaven 2F Catwalk overlooking Reactor A
        x: 390, y: 135, w: 235, h: 250, elevation: 2.7, thickness: 0.26, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 300, to: 375 }, { side: 'S', from: 485, to: 545 }],
        pillars: true,
      },
      {
        // Lobby / Central Crane Catwalk 2F + Upper Gantry
        x: 2010, y: 890, w: 260, h: 265, elevation: 2.7, thickness: 0.26, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'S', from: 2105, to: 2185 }, { side: 'N', from: 2110, to: 2170 }],
        pillars: true,
      },
      {
        x: 2075, y: 915, w: 125, h: 115, elevation: 4.85, thickness: 0.22, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 945, to: 1005 }],
        pillars: true,
      },
      {
        // Outside Yard Silo / Secret Catwalk 2F
        x: 2520, y: 215, w: 295, h: 250, elevation: 2.6, thickness: 0.26, material: 'metal',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 300, to: 380 }, { side: 'S', from: 2640, to: 2700 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 255, y: 305, w: 135, h: 70, dir: 'E', minElev: 0, maxElev: 2.7, material: 'metal', steps: 10 },
      { x: 2110, y: 1155, w: 70, h: 145, dir: 'N', minElev: 0, maxElev: 2.7, material: 'metal', steps: 10 },
      { x: 2815, y: 305, w: 135, h: 70, dir: 'W', minElev: 0, maxElev: 2.6, material: 'metal', steps: 10 },
    ],
    ladders: [
      { x: 485, y: 385, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.7 },
      { x: 2110, y: 854, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.7 },
      { x: 2039, y: 948, w: 36, h: 52, faceDir: 'E', minElev: 2.7, maxElev: 4.85 },
      { x: 2640, y: 465, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.6 },
    ],
    sites: [
      { id: 'A', x: 730, y: 120, w: 460, h: 360 },
      { id: 'B', x: 165, y: 1000, w: 460, h: 400 },
    ],
    ctSpawns: [
      { x: 155, y: 175 },
      { x: 270, y: 175 },
      { x: 155, y: 290 },
      { x: 270, y: 290 },
      { x: 350, y: 210 },
    ],
    tSpawns: [
      { x: 3000, y: 1895 },
      { x: 2880, y: 1895 },
      { x: 3000, y: 1775 },
      { x: 2880, y: 1775 },
      { x: 2780, y: 1845 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 240, y: 240 },
      { name: 'T Spawn', x: 2910, y: 1845 },
      { name: 'Reactor A', x: 960, y: 300 },
      { name: 'Silo B', x: 390, y: 1200 },
      { name: 'Central Vent', x: 1620, y: 1040 },
      { name: 'Outside Yard', x: 2560, y: 340 },
      { name: 'Control Room', x: 1000, y: 780 },
      { name: 'Lobby', x: 2150, y: 1040 },
    ],
    waypoints: NUKE_SILO_WAYPOINTS,
  },

  haven_shrine: {
    id: 'haven_shrine',
    name: 'Haven Shrine',
    subtitle: 'Expanded 3-Site Monastery · A Long, Garage Doors & C Site',
    width: 3360,
    height: 2240,
    floorColor: '#cfc6b6',
    corridorColor: '#bab09e',
    walls: [
      // Outer towering monastery walls (9.2m)
      { x: 0, y: 0, w: 3360, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2195, w: 3360, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2150, material: 'concrete', penetrable: false, height: 18 },
      { x: 3315, y: 45, w: 45, h: 2150, material: 'concrete', penetrable: false, height: 18 },

      // CT Spawn flanking monastery walls
      { x: 465, y: 560, w: 85, h: 310, material: 'concrete', penetrable: false, height: 16 },
      { x: 465, y: 1370, w: 85, h: 310, material: 'concrete', penetrable: false, height: 16 },

      // A / B & B / C Courtyard dividers (260px link openings around x:1340..1600)
      { x: 750, y: 550, w: 570, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1600, y: 550, w: 510, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 750, y: 1615, w: 570, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1600, y: 1615, w: 510, h: 75, material: 'concrete', penetrable: false, height: 16 },
      // Wallbangable Garage Doors inside B-C link (half-door + open passage)!
      { x: 1280, y: 1622, w: 100, h: 54, material: 'wood', penetrable: true, height: 15 },

      // Center B Shrine pillars
      { x: 1430, y: 860, w: 85, h: 155, material: 'concrete', penetrable: false, height: 16 },
      { x: 1430, y: 1225, w: 85, h: 155, material: 'concrete', penetrable: false, height: 16 },

      // T-side Lobby & Garden dividers
      { x: 2330, y: 480, w: 85, h: 390, material: 'concrete', penetrable: false, height: 16 },
      { x: 2330, y: 1370, w: 85, h: 390, material: 'concrete', penetrable: false, height: 16 },
      { x: 2760, y: 615, w: 80, h: 300, material: 'concrete', penetrable: false, height: 16 },
      { x: 2760, y: 1325, w: 80, h: 300, material: 'concrete', penetrable: false, height: 16 },

      // Site A cover
      { x: 805, y: 155, w: 105, h: 68, material: 'metal', penetrable: false, height: 15 },
      { x: 990, y: 205, w: 80, h: 74, material: 'wood', penetrable: true, height: 14 },

      // Site B Shrine cover
      { x: 1015, y: 955, w: 84, h: 78, material: 'wood', penetrable: true, height: 14 },

      // Site C cover
      { x: 805, y: 2015, w: 105, h: 68, material: 'metal', penetrable: false, height: 15 },
      { x: 980, y: 1965, w: 80, h: 74, material: 'wood', penetrable: true, height: 14 },

      // Mid & Long cover
      { x: 1795, y: 965, w: 78, h: 78, material: 'wood', penetrable: true, height: 13 },
      { x: 1790, y: 185, w: 76, h: 70, material: 'wood', penetrable: true, height: 13 },
      { x: 1790, y: 1995, w: 76, h: 70, material: 'wood', penetrable: true, height: 13 },
      { x: 2545, y: 965, w: 76, h: 82, material: 'metal', penetrable: false, height: 15 },
      { x: 1185, y: 185, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.65, maxElev: 3.8 },
    ],
    platforms: [
      {
        // A Heaven 2F
        x: 1145, y: 150, w: 265, h: 270, elevation: 2.65, thickness: 0.26, material: 'wood',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 175, to: 255 }, { side: 'S', from: 1245, to: 1305 }],
        pillars: true,
      },
      {
        // Bell Tower 2F + Upper Spire
        x: 1935, y: 970, w: 245, h: 265, elevation: 2.7, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 1080, to: 1160 }, { side: 'N', from: 2020, to: 2080 }],
        pillars: true,
      },
      {
        x: 1965, y: 1005, w: 125, h: 120, elevation: 4.85, thickness: 0.22, material: 'wood',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 1035, to: 1095 }],
        pillars: true,
      },
      {
        // C Garage Overlook 2F
        x: 1145, y: 1820, w: 265, h: 270, elevation: 2.6, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'E', from: 1980, to: 2060 }, { side: 'N', from: 1245, to: 1305 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 1410, y: 180, w: 140, h: 70, dir: 'W', minElev: 0, maxElev: 2.65, material: 'wood', steps: 10 },
      { x: 2180, y: 1085, w: 135, h: 70, dir: 'W', minElev: 0, maxElev: 2.7, material: 'concrete', steps: 10 },
      { x: 1410, y: 1985, w: 140, h: 70, dir: 'W', minElev: 0, maxElev: 2.6, material: 'concrete', steps: 10 },
    ],
    ladders: [
      { x: 1245, y: 420, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.65 },
      { x: 2020, y: 934, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.7 },
      { x: 2090, y: 1035, w: 36, h: 54, faceDir: 'W', minElev: 2.7, maxElev: 4.85 },
      { x: 1245, y: 1784, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.6 },
    ],
    sites: [
      { id: 'A', x: 650, y: 115, w: 430, h: 365 },
      { id: 'B', x: 920, y: 940, w: 430, h: 360 },
      { id: 'C', x: 650, y: 1760, w: 430, h: 365 },
    ],
    ctSpawns: [
      { x: 165, y: 970 },
      { x: 165, y: 1120 },
      { x: 165, y: 1270 },
      { x: 280, y: 1045 },
      { x: 280, y: 1195 },
    ],
    tSpawns: [
      { x: 3175, y: 970 },
      { x: 3175, y: 1120 },
      { x: 3175, y: 1270 },
      { x: 3060, y: 1045 },
      { x: 3060, y: 1195 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 230, y: 1120 },
      { name: 'T Spawn', x: 3110, y: 1120 },
      { name: 'Site A', x: 865, y: 300 },
      { name: 'Site B Shrine', x: 1135, y: 1120 },
      { name: 'Site C', x: 865, y: 1940 },
      { name: 'Mid Courtyard', x: 1680, y: 1120 },
      { name: 'A Long', x: 1850, y: 310 },
      { name: 'Garage Doors', x: 1460, y: 1640 },
      { name: 'C Long', x: 1850, y: 1930 },
    ],
    waypoints: HAVEN_SHRINE_WAYPOINTS,
  },

  lotus_ruins: {
    id: 'lotus_ruins',
    name: 'Lotus Ruins',
    subtitle: 'Expanded 3-Site Temple · Mossy Stone Pillars & Rotating Doors',
    width: 3360,
    height: 2240,
    floorColor: '#bac5b4',
    corridorColor: '#a4b19d',
    walls: [
      // Outer towering mossy temple walls (9.2m)
      { x: 0, y: 0, w: 3360, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 2195, w: 3360, h: 45, material: 'concrete', penetrable: false, height: 18 },
      { x: 0, y: 45, w: 45, h: 2150, material: 'concrete', penetrable: false, height: 18 },
      { x: 3315, y: 45, w: 45, h: 2150, material: 'concrete', penetrable: false, height: 18 },

      // CT Spawn temple walls (East side)
      { x: 2810, y: 560, w: 85, h: 310, material: 'concrete', penetrable: false, height: 16 },
      { x: 2810, y: 1370, w: 85, h: 310, material: 'concrete', penetrable: false, height: 16 },

      // Rotating Door dividers between Sites A / B / C (openings around x:1760..2020)
      { x: 2040, y: 550, w: 570, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1250, y: 550, w: 510, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 2070, y: 1615, w: 540, h: 75, material: 'concrete', penetrable: false, height: 16 },
      { x: 1250, y: 1615, w: 510, h: 75, material: 'concrete', penetrable: false, height: 16 },
      // Wallbangable Rotating Timber Doors (half-door + open passage)!
      { x: 1770, y: 558, w: 100, h: 54, material: 'wood', penetrable: true, height: 15 },
      { x: 1770, y: 1622, w: 100, h: 54, material: 'wood', penetrable: true, height: 15 },

      // Center B Temple pillars
      { x: 1845, y: 860, w: 85, h: 155, material: 'concrete', penetrable: false, height: 16 },
      { x: 1845, y: 1225, w: 85, h: 155, material: 'concrete', penetrable: false, height: 16 },

      // T-side Rubble & Archway walls (West side)
      { x: 945, y: 480, w: 85, h: 390, material: 'concrete', penetrable: false, height: 16 },
      { x: 945, y: 1370, w: 85, h: 390, material: 'concrete', penetrable: false, height: 16 },
      { x: 520, y: 615, w: 80, h: 300, material: 'concrete', penetrable: false, height: 16 },
      { x: 520, y: 1325, w: 80, h: 300, material: 'concrete', penetrable: false, height: 16 },

      // Site A cover
      { x: 2450, y: 155, w: 105, h: 68, material: 'metal', penetrable: false, height: 15 },
      { x: 2305, y: 195, w: 80, h: 74, material: 'wood', penetrable: true, height: 14 },

      // Site B cover
      { x: 2235, y: 955, w: 84, h: 78, material: 'wood', penetrable: true, height: 14 },

      // Site C cover
      { x: 2450, y: 2015, w: 105, h: 68, material: 'metal', penetrable: false, height: 15 },
      { x: 2305, y: 1965, w: 80, h: 74, material: 'wood', penetrable: true, height: 14 },

      // Mid & Lane crates
      { x: 1485, y: 965, w: 78, h: 78, material: 'wood', penetrable: true, height: 13 },
      { x: 1490, y: 185, w: 76, h: 70, material: 'wood', penetrable: true, height: 13 },
      { x: 1490, y: 1995, w: 76, h: 70, material: 'wood', penetrable: true, height: 13 },
      { x: 740, y: 965, w: 76, h: 82, material: 'concrete', penetrable: false, height: 15 },
      { x: 2110, y: 185, w: 54, h: 54, material: 'wood', penetrable: true, height: 11, minElev: 2.65, maxElev: 3.8 },
    ],
    platforms: [
      {
        // A Treehouse 2F
        x: 1950, y: 150, w: 265, h: 270, elevation: 2.65, thickness: 0.26, material: 'wood',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 175, to: 255 }, { side: 'S', from: 2050, to: 2110 }],
        pillars: true,
      },
      {
        // Temple Overlook 2F + Upper Spire
        x: 1180, y: 970, w: 245, h: 265, elevation: 2.7, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 1080, to: 1160 }, { side: 'N', from: 1275, to: 1335 }],
        pillars: true,
      },
      {
        x: 1270, y: 1005, w: 125, h: 120, elevation: 4.85, thickness: 0.22, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 1035, to: 1095 }],
        pillars: true,
      },
      {
        // C Waterfall 2F
        x: 1950, y: 1820, w: 265, h: 270, elevation: 2.6, thickness: 0.26, material: 'concrete',
        railingSides: ['N', 'S', 'E', 'W'],
        railingGaps: [{ side: 'W', from: 1980, to: 2060 }, { side: 'N', from: 2050, to: 2110 }],
        pillars: true,
      },
    ],
    ramps: [
      { x: 1810, y: 180, w: 140, h: 70, dir: 'E', minElev: 0, maxElev: 2.65, material: 'wood', steps: 10 },
      { x: 1045, y: 1085, w: 135, h: 70, dir: 'E', minElev: 0, maxElev: 2.7, material: 'concrete', steps: 10 },
      { x: 1810, y: 1985, w: 140, h: 70, dir: 'E', minElev: 0, maxElev: 2.6, material: 'concrete', steps: 10 },
    ],
    ladders: [
      { x: 2050, y: 420, w: 56, h: 36, faceDir: 'N', minElev: 0, maxElev: 2.65 },
      { x: 1275, y: 934, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.7 },
      { x: 1234, y: 1035, w: 36, h: 54, faceDir: 'E', minElev: 2.7, maxElev: 4.85 },
      { x: 2050, y: 1784, w: 56, h: 36, faceDir: 'S', minElev: 0, maxElev: 2.6 },
    ],
    sites: [
      { id: 'A', x: 2280, y: 115, w: 430, h: 365 },
      { id: 'B', x: 2010, y: 940, w: 430, h: 360 },
      { id: 'C', x: 2280, y: 1760, w: 430, h: 365 },
    ],
    ctSpawns: [
      { x: 3190, y: 970 },
      { x: 3190, y: 1120 },
      { x: 3190, y: 1270 },
      { x: 3075, y: 1045 },
      { x: 3075, y: 1195 },
    ],
    tSpawns: [
      { x: 185, y: 970 },
      { x: 185, y: 1120 },
      { x: 185, y: 1270 },
      { x: 300, y: 1045 },
      { x: 300, y: 1195 },
    ],
    callouts: [
      { name: 'CT Spawn', x: 3130, y: 1120 },
      { name: 'T Spawn', x: 250, y: 1120 },
      { name: 'Site A', x: 2495, y: 300 },
      { name: 'Site B Temple', x: 2225, y: 1120 },
      { name: 'Site C', x: 2495, y: 1940 },
      { name: 'Ruined Plaza', x: 1680, y: 1120 },
      { name: 'A Tree', x: 1520, y: 310 },
      { name: 'Rotating Door', x: 1900, y: 585 },
      { name: 'C Bend', x: 1520, y: 1930 },
    ],
    waypoints: LOTUS_RUINS_WAYPOINTS,
  },
};
