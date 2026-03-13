// ══════════════════════════════════════════════════════════════════════
// 🤖 AI GLASS MAP ENGINE
// Generates car-specific glass layouts based on vehicle characteristics
// ══════════════════════════════════════════════════════════════════════

export interface GlassMapPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  label: string;
  label2?: string;
  position: string; // matches VehicleGlass.position
}

export interface GlassMapConfig {
  bodyType: "sedan" | "coupe" | "hatchback" | "suv" | "pickup" | "van" | "truck" | "wagon";
  doors: number;        // 2, 3, 4, 5
  viewBox: string;      // SVG viewBox
  bodyPath: string;     // SVG path for car body outline
  roofPath: string;     // SVG path for roof
  bedPath?: string;     // SVG path for pickup bed
  pieces: GlassMapPiece[];
  wheels: [number, number][]; // [cx, cy] for each wheel
  headlights: [number, number, number, number][]; // [x, y, w, h]
  taillights: [number, number, number, number][];
  frontLabel: { x: number; y: number };
  rearLabel: { x: number; y: number };
  leftLabel: { x: number; y: number; rotate: number };
  rightLabel: { x: number; y: number; rotate: number };
  pillars: [number, number, number, number][]; // [x1, y1, x2, y2]
  bPillars: [number, number, number, number][];
  imageAngle?: string;  // for car image API
}

// ── Body type detection (enhanced with door count) ──────────────────
interface VehicleProfile {
  bodyType: GlassMapConfig["bodyType"];
  doors: number;
  hasRearQuarters: boolean;
  hasVentWindows: boolean;
  hasSideWindows: boolean;   // extra side windows (van)
  hasRearSideWindows: boolean; // pickup rear cab windows
  hasSlidingRear: boolean;   // pickup sliding rear window
  bodyLength: "short" | "medium" | "long";
  roofHeight: "low" | "medium" | "tall";
}

const BODY_KEYWORDS: Record<string, Partial<VehicleProfile>> = {
  "sedan":       { bodyType: "sedan",     doors: 4, roofHeight: "medium", bodyLength: "medium" },
  "saloon":      { bodyType: "sedan",     doors: 4, roofHeight: "medium", bodyLength: "medium" },
  "coupe":       { bodyType: "coupe",     doors: 2, roofHeight: "low",    bodyLength: "short" },
  "convertible": { bodyType: "coupe",     doors: 2, roofHeight: "low",    bodyLength: "short" },
  "hatchback":   { bodyType: "hatchback", doors: 4, roofHeight: "medium", bodyLength: "short" },
  "suv":         { bodyType: "suv",       doors: 4, roofHeight: "tall",   bodyLength: "long" },
  "crossover":   { bodyType: "suv",       doors: 4, roofHeight: "tall",   bodyLength: "medium" },
  "pickup":      { bodyType: "pickup",    doors: 4, roofHeight: "medium", bodyLength: "long", hasRearSideWindows: true },
  "pick-up":     { bodyType: "pickup",    doors: 4, roofHeight: "medium", bodyLength: "long", hasRearSideWindows: true },
  "truck":       { bodyType: "truck",     doors: 2, roofHeight: "tall",   bodyLength: "long", hasRearSideWindows: true },
  "cab":         { bodyType: "pickup",    doors: 2, roofHeight: "medium", bodyLength: "long", hasRearSideWindows: true },
  "van":         { bodyType: "van",       doors: 4, roofHeight: "tall",   bodyLength: "long", hasSideWindows: true },
  "mpv":         { bodyType: "van",       doors: 4, roofHeight: "tall",   bodyLength: "medium", hasSideWindows: true },
  "minivan":     { bodyType: "van",       doors: 4, roofHeight: "tall",   bodyLength: "medium", hasSideWindows: true },
  "bus":         { bodyType: "van",       doors: 4, roofHeight: "tall",   bodyLength: "long", hasSideWindows: true },
  "wagon":       { bodyType: "wagon",     doors: 4, roofHeight: "medium", bodyLength: "long" },
  "estate":      { bodyType: "wagon",     doors: 4, roofHeight: "medium", bodyLength: "long" },
  "panel":       { bodyType: "van",       doors: 2, roofHeight: "tall",   bodyLength: "long" },
};

// ── Detect door count from description ──
function detectDoors(desc: string): number | null {
  const m = desc.match(/(\d)\s*D\b/i) || desc.match(/(\d)\s*-?\s*DOOR/i);
  if (m) return parseInt(m[1]);
  return null;
}

// ── Known vehicle configurations (AI knowledge base) ──
const KNOWN_VEHICLES: Record<string, Partial<VehicleProfile>> = {
  // Coupes
  "MUSTANG":    { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "CAMARO":     { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "CHALLENGER": { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "86":         { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "BRZ":        { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "370Z":       { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "SUPRA":      { bodyType: "coupe", doors: 2, roofHeight: "low" },
  "CORVETTE":   { bodyType: "coupe", doors: 2, roofHeight: "low" },

  // Pickups
  "TACOMA":     { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "HILUX":      { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "F-150":      { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "F150":       { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "SILVERADO":  { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "RAM":        { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "TUNDRA":     { bodyType: "pickup", doors: 4, hasRearSideWindows: true, hasSlidingRear: true },
  "RANGER":     { bodyType: "pickup", doors: 4, hasRearSideWindows: true },
  "NAVARA":     { bodyType: "pickup", doors: 4, hasRearSideWindows: true },
  "D-MAX":      { bodyType: "pickup", doors: 4, hasRearSideWindows: true },
  "L200":       { bodyType: "pickup", doors: 4, hasRearSideWindows: true },
  "COLORADO":   { bodyType: "pickup", doors: 4, hasRearSideWindows: true },

  // SUVs
  "RAV4":       { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "CR-V":       { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "TUCSON":     { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "SPORTAGE":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "HIGHLANDER": { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "PRADO":      { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "LAND CRUISER": { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "PAJERO":     { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "WRANGLER":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "CHEROKEE":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "EXPLORER":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "TAHOE":      { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "SUBURBAN":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "FORTUNER":   { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "X-TRAIL":    { bodyType: "suv", doors: 4, roofHeight: "tall" },
  "QASHQAI":    { bodyType: "suv", doors: 4, roofHeight: "tall" },

  // Vans
  "HIACE":      { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "TRANSIT":    { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "SPRINTER":   { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "KANGOO":     { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "CADDY":      { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "COMBO":      { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },
  "STAREX":     { bodyType: "van", doors: 4, roofHeight: "tall", hasSideWindows: true },

  // Hatchbacks
  "YARIS":      { bodyType: "hatchback", doors: 4 },
  "COROLLA":    { bodyType: "sedan", doors: 4 },
  "FIT":        { bodyType: "hatchback", doors: 4 },
  "JAZZ":       { bodyType: "hatchback", doors: 4 },
  "POLO":       { bodyType: "hatchback", doors: 4 },
  "GOLF":       { bodyType: "hatchback", doors: 4 },
  "SWIFT":      { bodyType: "hatchback", doors: 4 },
  "PICANTO":    { bodyType: "hatchback", doors: 4 },
  "I10":        { bodyType: "hatchback", doors: 4 },
  "I20":        { bodyType: "hatchback", doors: 4 },
};

/**
 * 🤖 AI Vehicle Profiler
 * Analyzes make, model, body style to determine exact glass configuration
 */
export function profileVehicle(make: string, model: string, bodyStyle: string | null): VehicleProfile {
  const profile: VehicleProfile = {
    bodyType: "sedan",
    doors: 4,
    hasRearQuarters: true,
    hasVentWindows: true,
    hasSideWindows: false,
    hasRearSideWindows: false,
    hasSlidingRear: false,
    bodyLength: "medium",
    roofHeight: "medium",
  };

  // 1. Check known vehicles database
  const modelUpper = model.toUpperCase().trim();
  const knownMatch = Object.entries(KNOWN_VEHICLES).find(([key]) =>
    modelUpper.includes(key) || modelUpper === key
  );
  if (knownMatch) {
    Object.assign(profile, knownMatch[1]);
  }

  // 2. Check body style keywords
  if (bodyStyle) {
    const bsLower = bodyStyle.toLowerCase();
    for (const [keyword, props] of Object.entries(BODY_KEYWORDS)) {
      if (bsLower.includes(keyword)) {
        Object.assign(profile, props);
        break;
      }
    }
    // Detect doors from body style
    const doors = detectDoors(bodyStyle);
    if (doors) profile.doors = doors;
  }

  // 3. Apply body-type-specific rules
  switch (profile.bodyType) {
    case "coupe":
      profile.doors = 2;
      profile.hasRearQuarters = false;
      profile.hasVentWindows = false;
      profile.roofHeight = "low";
      profile.bodyLength = "short";
      break;
    case "pickup":
      profile.hasRearSideWindows = true;
      profile.hasRearQuarters = false;
      if (profile.doors <= 2) {
        profile.hasVentWindows = false;
      }
      break;
    case "truck":
      profile.doors = 2;
      profile.hasRearQuarters = false;
      profile.hasVentWindows = false;
      profile.hasRearSideWindows = true;
      break;
    case "van":
      profile.hasSideWindows = true;
      profile.hasRearQuarters = true;
      profile.roofHeight = "tall";
      break;
    case "hatchback":
      profile.hasRearQuarters = true;
      profile.bodyLength = "short";
      break;
    case "suv":
      profile.hasRearQuarters = true;
      profile.roofHeight = "tall";
      break;
    case "wagon":
      profile.hasRearQuarters = true;
      profile.bodyLength = "long";
      break;
  }

  return profile;
}

/**
 * 🤖 AI Glass Map Generator
 * Creates a full glass map configuration for a specific vehicle
 */
export function generateGlassMap(make: string, model: string, bodyStyle: string | null): GlassMapConfig {
  const profile = profileVehicle(make, model, bodyStyle);

  // ── Dimensions based on body type ──
  const svgW = 300;
  let svgH: number;
  let bodyTop: number;
  let bodyBottom: number;
  let bodyLeft: number;
  let bodyRight: number;
  let cabBottom: number; // where the cab ends (for pickups)
  let roofTop: number;
  let roofLeft: number;
  let roofRight: number;

  switch (profile.bodyType) {
    case "coupe":
      svgH = 430;
      bodyTop = 35; bodyBottom = 400; bodyLeft = 65; bodyRight = 235;
      cabBottom = bodyBottom;
      roofTop = 50; roofLeft = 85; roofRight = 215;
      break;
    case "hatchback":
      svgH = 460;
      bodyTop = 35; bodyBottom = 430; bodyLeft = 62; bodyRight = 238;
      cabBottom = bodyBottom;
      roofTop = 52; roofLeft = 82; roofRight = 218;
      break;
    case "suv":
      svgH = 510;
      bodyTop = 28; bodyBottom = 478; bodyLeft = 52; bodyRight = 248;
      cabBottom = bodyBottom;
      roofTop = 48; roofLeft = 78; roofRight = 222;
      break;
    case "pickup":
      svgH = 500;
      bodyTop = 35; bodyBottom = 460; bodyLeft = 55; bodyRight = 245;
      cabBottom = 305; // cab ends here, bed starts
      roofTop = 50; roofLeft = 80; roofRight = 220;
      break;
    case "truck":
      svgH = 490;
      bodyTop = 30; bodyBottom = 450; bodyLeft = 52; bodyRight = 248;
      cabBottom = 280;
      roofTop = 45; roofLeft = 75; roofRight = 225;
      break;
    case "van":
      svgH = 530;
      bodyTop = 25; bodyBottom = 490; bodyLeft = 50; bodyRight = 250;
      cabBottom = bodyBottom;
      roofTop = 40; roofLeft = 75; roofRight = 225;
      break;
    case "wagon":
      svgH = 490;
      bodyTop = 32; bodyBottom = 455; bodyLeft = 58; bodyRight = 242;
      cabBottom = bodyBottom;
      roofTop = 48; roofLeft = 80; roofRight = 220;
      break;
    default: // sedan
      svgH = 490;
      bodyTop = 35; bodyBottom = 465; bodyLeft = 60; bodyRight = 240;
      cabBottom = bodyBottom;
      roofTop = 50; roofLeft = 80; roofRight = 220;
  }

  const midX = svgW / 2;
  const glassInset = profile.bodyType === "van" ? 15 : 20; // glass inset from body edge

  // ── Build SVG paths ──
  const cornerR = profile.bodyType === "suv" || profile.bodyType === "truck" ? 15 : 12;
  const noseR = profile.bodyType === "coupe" ? 45 : profile.bodyType === "suv" ? 50 : 40;
  const tailR = profile.bodyType === "hatchback" || profile.bodyType === "wagon" ? 20 : 25;

  const bodyPath = profile.bodyType === "pickup" || profile.bodyType === "truck"
    ? `M${bodyLeft + noseR},${bodyTop} Q${bodyLeft},${bodyTop} ${bodyLeft},${bodyTop + noseR} L${bodyLeft - 5},${bodyTop + 115} L${bodyLeft - 5},${cabBottom} L${bodyLeft},${cabBottom} L${bodyLeft},${bodyBottom - 15} Q${bodyLeft},${bodyBottom} ${bodyLeft + 15},${bodyBottom + 5} L${bodyRight - 15},${bodyBottom + 5} Q${bodyRight},${bodyBottom} ${bodyRight},${bodyBottom - 15} L${bodyRight},${cabBottom} L${bodyRight + 5},${cabBottom} L${bodyRight + 5},${bodyTop + 115} L${bodyRight},${bodyTop + noseR} Q${bodyRight},${bodyTop} ${bodyRight - noseR},${bodyTop} Z`
    : `M${bodyLeft + noseR},${bodyTop} Q${bodyLeft},${bodyTop} ${bodyLeft},${bodyTop + noseR} L${bodyLeft - 3},${bodyTop + 115} L${bodyLeft - 3},${bodyBottom - tailR} Q${bodyLeft - 3},${bodyBottom} ${bodyLeft + tailR},${bodyBottom} L${bodyRight - tailR},${bodyBottom} Q${bodyRight + 3},${bodyBottom} ${bodyRight + 3},${bodyBottom - tailR} L${bodyRight + 3},${bodyTop + 115} L${bodyRight},${bodyTop + noseR} Q${bodyRight},${bodyTop} ${bodyRight - noseR},${bodyTop} Z`;

  const roofPath = `M${roofLeft},${bodyTop + 80} Q${roofLeft},${roofTop + 10} ${roofLeft + 30},${roofTop} L${roofRight - 30},${roofTop} Q${roofRight},${roofTop + 10} ${roofRight},${bodyTop + 80}`;

  const bedPath = (profile.bodyType === "pickup" || profile.bodyType === "truck")
    ? `M${bodyLeft},${cabBottom} L${bodyLeft},${bodyBottom - 10} Q${bodyLeft},${bodyBottom + 5} ${bodyLeft + 15},${bodyBottom + 5} L${bodyRight - 15},${bodyBottom + 5} Q${bodyRight},${bodyBottom + 5} ${bodyRight},${bodyBottom - 10} L${bodyRight},${cabBottom}`
    : undefined;

  // ── Glass pieces ──
  const pieces: GlassMapPiece[] = [];

  // Windshield
  const fwTop = bodyTop + 38;
  const fwH = 55;
  pieces.push({
    x: bodyLeft + glassInset - 2, y: fwTop,
    w: (bodyRight - bodyLeft) - (glassInset * 2) + 4, h: fwH,
    rx: 12, label: "FW", position: "windshield",
  });

  // Rear glass
  const rwBottom = profile.bodyType === "pickup" || profile.bodyType === "truck" ? cabBottom - 10 : bodyBottom - 25;
  const rwH = profile.bodyType === "hatchback" ? 65 : profile.bodyType === "wagon" ? 55 : 50;
  pieces.push({
    x: bodyLeft + glassInset - 2, y: rwBottom - rwH,
    w: (bodyRight - bodyLeft) - (glassInset * 2) + 4, h: rwH,
    rx: 12, label: "RW", position: "rear",
  });

  // Door glass positions
  const sideGlassX_L = bodyLeft - 8;
  const sideGlassX_R = bodyRight + 3;
  const sideGlassW = 22;
  const doorTopStart = fwTop + fwH + 8;

  if (profile.doors >= 4) {
    // 4-door: front + rear doors
    const doorH = 70;
    const gap = 6;

    // Front doors
    pieces.push({
      x: sideGlassX_L, y: doorTopStart,
      w: sideGlassW, h: doorH, rx: 6,
      label: "FD", label2: "LH", position: "front_left",
    });
    pieces.push({
      x: sideGlassX_R, y: doorTopStart,
      w: sideGlassW, h: doorH, rx: 6,
      label: "FD", label2: "RH", position: "front_right",
    });

    // Rear doors
    const rearDoorY = doorTopStart + doorH + gap;
    pieces.push({
      x: sideGlassX_L, y: rearDoorY,
      w: sideGlassW, h: doorH, rx: 6,
      label: "RD", label2: "LH", position: "rear_left",
    });
    pieces.push({
      x: sideGlassX_R, y: rearDoorY,
      w: sideGlassW, h: doorH, rx: 6,
      label: "RD", label2: "RH", position: "rear_right",
    });

    // Vent windows (above front doors)
    if (profile.hasVentWindows) {
      pieces.push({
        x: sideGlassX_L, y: doorTopStart - 42,
        w: sideGlassW, h: 36, rx: 5,
        label: "FV", label2: "LH", position: "front_vent_left",
      });
      pieces.push({
        x: sideGlassX_R, y: doorTopStart - 42,
        w: sideGlassW, h: 36, rx: 5,
        label: "FV", label2: "RH", position: "front_vent_right",
      });
    }

    // Rear quarter windows
    if (profile.hasRearQuarters) {
      const rqY = rearDoorY + doorH + gap;
      const rqH = 32;
      pieces.push({
        x: sideGlassX_L, y: rqY,
        w: sideGlassW, h: rqH, rx: 5,
        label: "RQ", label2: "LH", position: "rear_quarter_left",
      });
      pieces.push({
        x: sideGlassX_R, y: rqY,
        w: sideGlassW, h: rqH, rx: 5,
        label: "RQ", label2: "RH", position: "rear_quarter_right",
      });
    }

    // Extra side windows (vans)
    if (profile.hasSideWindows) {
      const swY = doorTopStart + doorH + gap + (profile.hasRearQuarters ? 38 + gap : 0);
      pieces.push({
        x: sideGlassX_L, y: swY,
        w: sideGlassW, h: 28, rx: 5,
        label: "SW", label2: "LH", position: "rear_side_left",
      });
      pieces.push({
        x: sideGlassX_R, y: swY,
        w: sideGlassW, h: 28, rx: 5,
        label: "SW", label2: "RH", position: "rear_side_right",
      });
    }
  } else {
    // 2-door: single large door glass
    const doorH = 110;
    pieces.push({
      x: sideGlassX_L, y: doorTopStart,
      w: sideGlassW, h: doorH, rx: 6,
      label: "FD", label2: "LH", position: "front_left",
    });
    pieces.push({
      x: sideGlassX_R, y: doorTopStart,
      w: sideGlassW, h: doorH, rx: 6,
      label: "FD", label2: "RH", position: "front_right",
    });
  }

  // Pickup/truck rear cab side windows
  if (profile.hasRearSideWindows) {
    const rwSideY = rwBottom - rwH;
    pieces.push({
      x: sideGlassX_L, y: rwSideY,
      w: sideGlassW, h: rwH - 10, rx: 5,
      label: "RW", label2: "LH", position: "rear_vent_left",
    });
    pieces.push({
      x: sideGlassX_R, y: rwSideY,
      w: sideGlassW, h: rwH - 10, rx: 5,
      label: "RW", label2: "RH", position: "rear_vent_right",
    });
  }

  // ── Wheels ──
  const wheelY1 = bodyTop + 120;
  const wheelY2 = profile.bodyType === "pickup" || profile.bodyType === "truck" ? bodyBottom - 20 : bodyBottom - 40;
  const wheels: [number, number][] = [
    [bodyLeft - 2, wheelY1], [bodyRight + 2, wheelY1],
    [bodyLeft - 2, wheelY2], [bodyRight + 2, wheelY2],
  ];

  // ── Lights ──
  const hlY = bodyTop + 2;
  const headlights: [number, number, number, number][] = [
    [bodyLeft + 22, hlY, 24, 8],
    [bodyRight - 46, hlY, 24, 8],
  ];

  const tlY = profile.bodyType === "pickup" || profile.bodyType === "truck" ? cabBottom - 5 : bodyBottom - 8;
  const taillights: [number, number, number, number][] = [
    [bodyLeft + 22, tlY, 24, 7],
    [bodyRight - 46, tlY, 24, 7],
  ];

  // ── Pillars ──
  const pillars: [number, number, number, number][] = [
    [roofLeft, bodyTop + 80, bodyLeft - 3, bodyTop + 112],
    [roofRight, bodyTop + 80, bodyRight + 3, bodyTop + 112],
  ];

  const bPillarY = doorTopStart + (profile.doors >= 4 ? 70 : 55);
  const bPillars: [number, number, number, number][] = [
    [bodyLeft - 8, bPillarY, bodyLeft + 5, bPillarY],
    [bodyRight + 3, bPillarY, bodyRight + 15, bPillarY],
  ];

  // ── Exploded offsets ──
  // (stored per position for the component to use)

  return {
    bodyType: profile.bodyType,
    doors: profile.doors,
    viewBox: `0 0 ${svgW} ${svgH}`,
    bodyPath,
    roofPath,
    bedPath,
    pieces,
    wheels,
    headlights,
    taillights,
    frontLabel: { x: midX, y: bodyTop - 10 },
    rearLabel: { x: midX, y: (profile.bodyType === "pickup" ? bodyBottom + 20 : bodyBottom + 15) },
    leftLabel: { x: bodyLeft - 20, y: (bodyTop + bodyBottom) / 2, rotate: -90 },
    rightLabel: { x: bodyRight + 20, y: (bodyTop + bodyBottom) / 2, rotate: 90 },
    pillars,
    bPillars,
  };
}

/**
 * Generate a car image URL using imagin.studio API
 */
export function getCarImageUrl(make: string, model: string, year: number, angle?: string): string {
  const cleanMake = make.trim().toLowerCase().replace(/\s+/g, "-");
  const cleanModel = model.trim().toLowerCase().replace(/\s+/g, "-").replace(/[()]/g, "");
  return `https://cdn.imagin.studio/getimage?customer=hrjavascript-mastery&make=${encodeURIComponent(cleanMake)}&modelFamily=${encodeURIComponent(cleanModel)}&modelYear=${year}&angle=${angle || "29"}`;
}

/**
 * Generate exploded view offsets for a glass map config
 */
export function getExplodedOffsets(config: GlassMapConfig): Record<string, { x: number; y: number }> {
  const offsets: Record<string, { x: number; y: number }> = {};
  for (const piece of config.pieces) {
    const pos = piece.position;
    if (pos === "windshield") offsets[pos] = { x: 0, y: -55 };
    else if (pos === "rear") offsets[pos] = { x: 0, y: 65 };
    else if (pos.includes("left")) offsets[pos] = { x: -50, y: pos.includes("front") ? -20 : pos.includes("rear_quarter") ? 30 : pos.includes("rear_window") ? 50 : 10 };
    else if (pos.includes("right")) offsets[pos] = { x: 50, y: pos.includes("front") ? -20 : pos.includes("rear_quarter") ? 30 : pos.includes("rear_window") ? 50 : 10 };
    else offsets[pos] = { x: 0, y: 0 };
  }
  return offsets;
}
