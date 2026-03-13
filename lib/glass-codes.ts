// ── Glass Position Code Mapping ──────────────────────────────────────
// Maps part code suffixes to human-readable glass positions
// and VehicleGlass position values

export interface GlassCodeInfo {
  code: string;
  label: string;
  position: string; // for VehicleGlass.position field
  glassType: "front" | "rear" | "box"; // for GlassItem.glassType
}

export const GLASS_CODES: Record<string, GlassCodeInfo> = {
  // ── Front ──
  "FW":      { code: "FW",      label: "Front Windshield",                          position: "windshield",    glassType: "front" },
  "LFW":     { code: "LFW",     label: "Laminated Front Windshield",                position: "windshield",    glassType: "front" },

  // ── Rear Windshield (main back glass) ──
  "RW":      { code: "RW",      label: "Rear Windshield",                           position: "rear",          glassType: "rear" },
  "RW/H":    { code: "RW/H",    label: "Rear Windshield (with heater/defroster)",   position: "rear",          glassType: "rear" },

  // ── Rear Vent (2-door pickup small fixed/sliding rear cab window) ──
  "RW/RH":     { code: "RW/RH",     label: "Rear Vent Right Hand (2-Door Pickup)",         position: "rear_vent_right", glassType: "rear" },
  "RW/LH":     { code: "RW/LH",     label: "Rear Vent Left Hand (2-Door Pickup)",          position: "rear_vent_left",  glassType: "rear" },
  "RW/RH/H":   { code: "RW/RH/H",   label: "Rear Vent Right Hand (Heated)",                position: "rear_vent_right", glassType: "rear" },
  "RW/LH/H":   { code: "RW/LH/H",   label: "Rear Vent Left Hand (Heated)",                 position: "rear_vent_left",  glassType: "rear" },
  "RW/M":      { code: "RW/M",      label: "Rear Window Middle (Sliding)",                  position: "rear",            glassType: "rear" },

  // ── Front Door ──
  "FD/RH":   { code: "FD/RH",   label: "Front Door Glass Right Hand",               position: "front_right",   glassType: "box" },
  "FD/LH":   { code: "FD/LH",   label: "Front Door Glass Left Hand",                position: "front_left",    glassType: "box" },

  // ── Rear Door ──
  "RD/RH":   { code: "RD/RH",   label: "Rear Door Glass Right Hand",                position: "rear_right",    glassType: "box" },
  "RD/LH":   { code: "RD/LH",   label: "Rear Door Glass Left Hand",                 position: "rear_left",     glassType: "box" },

  // ── Front Vent ──
  "FV/RH":   { code: "FV/RH",   label: "Front Vent Glass Right Hand",               position: "front_vent_right", glassType: "box" },
  "FV/LH":   { code: "FV/LH",   label: "Front Vent Glass Left Hand",                position: "front_vent_left",  glassType: "box" },

  // ── Rear Quarter ──
  "RQ/RH":   { code: "RQ/RH",   label: "Rear Quarter Glass Right Hand",             position: "rear_quarter_right", glassType: "box" },
  "RQ/LH":   { code: "RQ/LH",   label: "Rear Quarter Glass Left Hand",              position: "rear_quarter_left",  glassType: "box" },

  // ── Front Door Long (VFD) ──
  "VFD/RH":  { code: "VFD/RH",  label: "Front Door Glass (Long) Right Hand",        position: "front_right",   glassType: "box" },
  "VFD/LH":  { code: "VFD/LH",  label: "Front Door Glass (Long) Left Hand",         position: "front_left",    glassType: "box" },

  // ── Laminated Front Door ──
  "LFD/RH":  { code: "LFD/RH",  label: "Laminated Front Door Glass Right Hand",     position: "front_right",   glassType: "box" },
  "LFD/LH":  { code: "LFD/LH",  label: "Laminated Front Door Glass Left Hand",      position: "front_left",    glassType: "box" },

  // ── Laminated Rear Door ──
  "LRD/RH":  { code: "LRD/RH",  label: "Laminated Rear Door Glass Right Hand",      position: "rear_right",    glassType: "box" },
  "LRD/LH":  { code: "LRD/LH",  label: "Laminated Rear Door Glass Left Hand",       position: "rear_left",     glassType: "box" },

  // ── Side Window (above fender) ──
  "SW/RH":   { code: "SW/RH",   label: "Side Window Rear (Above Fender) Right Hand", position: "rear_side_right", glassType: "box" },
  "SW/LH":   { code: "SW/LH",   label: "Side Window Rear (Above Fender) Left Hand",  position: "rear_side_left",  glassType: "box" },
};

// Extended codes found in real data (with /X, /H/X, /M/X suffixes = variants)
// We strip trailing /X (export) /H (heated) /M (middle) modifiers for matching

/**
 * Extract the glass position code from a part code string.
 * Intelligently handles modifiers like /X (export), /H (heated), /M (middle).
 * 
 * Key logic for RW codes:
 *   "KANGOO RW/RH"        → RW/RH (Rear Window Right Hand - pickup/van side)
 *   "COMBO-94 RW/RH/H/X"  → RW/RH (strip /H and /X, keep RW/RH as rear side window)
 *   "TACOMA-05 RW/M/X"    → RW/M  (Rear Window Middle - sliding)
 *   "TACOMA-05 RW/LH/X"   → RW/LH (Rear Window Left Hand)
 *   "KANGOO RW"            → RW    (Rear Windshield - main back glass)
 */
export function extractGlassCode(partCode: string): { code: string; info: GlassCodeInfo | null; rawCode: string } {
  const upper = partCode.toUpperCase().trim();

  // Find the glass code part (after last space)
  const spaceIdx = upper.lastIndexOf(" ");
  if (spaceIdx === -1) return { code: "", info: null, rawCode: "" };

  const rawCode = upper.substring(spaceIdx + 1);

  // Try exact match first
  if (GLASS_CODES[rawCode]) {
    return { code: rawCode, info: GLASS_CODES[rawCode], rawCode };
  }

  // Progressive stripping: remove modifiers from the end one at a time
  // Modifiers: /X (export), /H (heated), /M (middle), number suffixes like /RH3
  // Strategy: strip modifiers and check at each step, LONGEST match wins
  
  const modifierPattern = /\/(X|H|\d+)$/; // single-char modifiers or numbers
  let cleaned = rawCode;
  
  // Strip modifiers one at a time from the end
  for (let attempt = 0; attempt < 5; attempt++) {
    // Try current cleaned version
    if (GLASS_CODES[cleaned]) {
      return { code: cleaned, info: GLASS_CODES[cleaned], rawCode };
    }
    
    // Try removing last modifier
    const prev = cleaned;
    cleaned = cleaned.replace(modifierPattern, "");
    if (cleaned === prev) break; // no more modifiers to strip
  }

  // Also try two-segment match (e.g. "SR/RH3/X" → "SR/RH3" → not found → try "SR")
  const segments = rawCode.split("/");
  // Try progressively shorter segment combinations
  for (let len = Math.min(segments.length, 3); len >= 1; len--) {
    const candidate = segments.slice(0, len).join("/");
    if (GLASS_CODES[candidate]) {
      return { code: candidate, info: GLASS_CODES[candidate], rawCode };
    }
  }

  return { code: rawCode, info: null, rawCode };
}

// Known body style keywords
const BODY_STYLES = [
  "SEDAN", "SUV", "HATCHBACK", "PICKUP", "PICK-UP", "VAN", "TRUCK",
  "WAGON", "COUPE", "CONVERTIBLE", "MPV", "MINIVAN", "BUS", "CAB",
  "CROSSOVER", "ESTATE", "PANEL", "CHASSIS",
];

/**
 * Parse vehicle information from glass item description.
 * e.g. "TOYOTA TACOMA PICKUP 2005-15" → { make: "TOYOTA", model: "TACOMA", bodyStyle: "PICKUP", yearFrom: 2005, yearTo: 2015 }
 * e.g. "KIA PICANTO (TA)/MORNING 5D HATCHBACK 2010-" → { make: "KIA", model: "PICANTO (TA)/MORNING", bodyStyle: "5D HATCHBACK", yearFrom: 2010, yearTo: null }
 */
export function parseVehicleFromDescription(description: string): {
  make: string;
  model: string;
  bodyStyle: string | null;
  yearFrom: number | null;
  yearTo: number | null;
} | null {
  if (!description || description.trim().length < 3) return null;

  const desc = description.trim().toUpperCase();

  // Extract year range (e.g. "2005-15", "2010-", "1997-", "2015-21")
  // Can appear anywhere in the string, not just at end (may have trailing notes)
  const yearMatch = desc.match(/(\d{4})-(\d{2,4})?(?:\s|$)/);
  let yearFrom: number | null = null;
  let yearTo: number | null = null;
  let withoutYear = desc;

  if (yearMatch) {
    yearFrom = parseInt(yearMatch[1]);
    if (yearMatch[2]) {
      const yt = parseInt(yearMatch[2]);
      if (yt < 100) {
        // Two-digit year: if yearFrom is e.g. 1994, and yt is 01, result should be 2001
        // Logic: if adding to same century gives a year < yearFrom, bump to next century
        const sameCentury = Math.floor(yearFrom / 100) * 100 + yt;
        yearTo = sameCentury >= yearFrom ? sameCentury : sameCentury + 100;
      } else {
        yearTo = yt;
      }
    }
    // Remove the year and everything after it
    withoutYear = desc.substring(0, yearMatch.index!).trim();
  }

  if (!withoutYear) return null;

  // Remove trailing "Standard" or similar notes
  withoutYear = withoutYear.replace(/\s+STANDARD$/i, "").trim();

  // First word is usually the make
  const words = withoutYear.split(/\s+/);
  if (words.length < 2) return null;

  const make = words[0];

  // Find body style keywords
  let bodyStyle: string | null = null;
  let bodyStyleIdx = -1;

  // Check for "5D HATCHBACK", "3D VAN" etc. (number + D + body style)
  for (let i = 1; i < words.length; i++) {
    if (/^\d+D$/.test(words[i]) && i + 1 < words.length) {
      const nextWord = words[i + 1];
      if (BODY_STYLES.includes(nextWord)) {
        bodyStyle = `${words[i]} ${nextWord}`;
        bodyStyleIdx = i;
        break;
      }
    }
    // Check if word contains body style (e.g. "PICKUP/SHORT")
    const cleanWord = words[i].split("/")[0];
    if (BODY_STYLES.includes(words[i]) || BODY_STYLES.includes(cleanWord)) {
      bodyStyle = words[i];
      bodyStyleIdx = i;
      break;
    }
  }

  // Model is everything between make and body style (or everything after make if no body style)
  let model: string;
  if (bodyStyleIdx > 1) {
    model = words.slice(1, bodyStyleIdx).join(" ");
  } else if (bodyStyleIdx === 1) {
    // Body style is right after make, model might be empty
    model = bodyStyle || "";
    bodyStyle = null;
  } else {
    model = words.slice(1).join(" ");
  }

  // Clean up model - remove secondary names after /
  // e.g. "PICANTO (TA)/MORNING" keep as is for now
  // Remove trailing /SOMETHING that looks like alternate names for other brands
  // e.g. "/HONGYAN GENLYON" 
  model = model.replace(/\s*\/\s*$/, "").trim();

  if (!make || !model) return null;

  return { make, model, bodyStyle, yearFrom, yearTo };
}

/**
 * Detect glass type (front/rear/box) from part code using the code mapping.
 * Falls back to pattern matching.
 */
export function detectGlassTypeFromCode(partCode: string): "front" | "rear" | "box" {
  const { info } = extractGlassCode(partCode);
  if (info) return info.glassType;

  // Fallback: pattern matching
  const m = partCode.toUpperCase();
  if (m.includes("LFW") || m.includes(" FW")) return "front";
  if (m.includes(" RW") || m.includes("/RW")) return "rear";
  return "box";
}
