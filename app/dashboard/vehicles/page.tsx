"use client";
import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Plus, X, Search, Trash2, Link2, ChevronDown, Package, AlertCircle, Layers, RotateCw, Sparkles, Image as ImageIcon, Camera, Upload, LinkIcon, Pencil } from "lucide-react";
import { useI18n } from "../../lib/i18n";
import { motion, AnimatePresence } from "framer-motion";
import type { GlassMapConfig, GlassMapPiece } from "@/lib/ai-glass-map";

// ══════════════════════════════════════════════════════════════════════
// CONSTANTS
// ══════════════════════════════════════════════════════════════════════
const POSITION_LABELS: Record<string, string> = {
  windshield: "FW – Front Windshield",
  rear: "RW – Rear Windshield",
  rear_vent_right: "RW/RH – Rear Vent Right (2-Door Pickup)",
  rear_vent_left: "RW/LH – Rear Vent Left (2-Door Pickup)",
  front_left: "FD/LH – Front Door Left",
  front_right: "FD/RH – Front Door Right",
  rear_left: "RD/LH – Rear Door Left",
  rear_right: "RD/RH – Rear Door Right",
  front_vent_left: "FV/LH – Front Vent Left",
  front_vent_right: "FV/RH – Front Vent Right",
  rear_quarter_left: "RQ/LH – Rear Quarter Left",
  rear_quarter_right: "RQ/RH – Rear Quarter Right",
  rear_side_left: "SW/LH – Side Window Left",
  rear_side_right: "SW/RH – Side Window Right",
};

const POSITION_SHORT: Record<string, string> = {
  windshield: "FW", rear: "RW", rear_vent_right: "RW/RH", rear_vent_left: "RW/LH",
  front_left: "FD/LH", front_right: "FD/RH", rear_left: "RD/LH", rear_right: "RD/RH",
  front_vent_left: "FV/LH", front_vent_right: "FV/RH",
  rear_quarter_left: "RQ/LH", rear_quarter_right: "RQ/RH",
  rear_side_left: "SW/LH", rear_side_right: "SW/RH",
};

const POSITION_COLORS: Record<string, string> = {
  windshield: "#38BDF8", rear: "#A78BFA", rear_vent_right: "#C084FC", rear_vent_left: "#D946EF",
  front_left: "#34D399", front_right: "#FBBF24", rear_left: "#F472B6", rear_right: "#FB923C",
  front_vent_left: "#2DD4BF", front_vent_right: "#E879F9",
  rear_quarter_left: "#818CF8", rear_quarter_right: "#FB7185",
  rear_side_left: "#67E8F9", rear_side_right: "#FDE68A",
};

function getStockColor(qty: number, thr: number): string {
  if (qty === 0) return "#EF4444";
  if (qty <= thr) return "#F59E0B";
  return "#10B981";
}

// ── Default (fallback) glass layout ──
const DEFAULT_GLASS_LAYOUT: Record<string, { x: number; y: number; w: number; h: number; label: string; label2?: string; rx?: number }> = {
  windshield:          { x: 78, y: 72,  w: 144, h: 60, label: "FW", rx: 12 },
  front_vent_left:     { x: 35, y: 145, w: 22,  h: 40, label: "FV", rx: 5 },
  front_vent_right:    { x: 243, y: 145, w: 22, h: 40, label: "FV", rx: 5 },
  front_left:          { x: 35, y: 192, w: 22,  h: 75, label: "FD", rx: 6 },
  front_right:         { x: 243, y: 192, w: 22, h: 75, label: "FD", rx: 6 },
  rear_left:           { x: 35, y: 274, w: 22,  h: 75, label: "RD", rx: 6 },
  rear_right:          { x: 243, y: 274, w: 22, h: 75, label: "RD", rx: 6 },
  rear_quarter_left:   { x: 35, y: 356, w: 22,  h: 35, label: "RQ", rx: 5 },
  rear_quarter_right:  { x: 243, y: 356, w: 22, h: 35, label: "RQ", rx: 5 },
  rear:                { x: 78, y: 425, w: 144, h: 50, label: "RW", rx: 12 },
};

// ══════════════════════════════════════════════════════════════════════
// PARTICLE BURST
// ══════════════════════════════════════════════════════════════════════
function ParticleBurst({ x, y, color }: { x: number; y: number; color: string }) {
  const particles = useMemo(() =>
    Array.from({ length: 8 }, (_, i) => ({
      angle: (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.5,
      dist: 20 + Math.random() * 30,
      size: 2 + Math.random() * 3,
      delay: Math.random() * 0.08,
    })), []);

  return (
    <g>
      {particles.map((p, i) => (
        <motion.circle key={i} cx={x} cy={y} r={p.size} fill={color}
          initial={{ cx: x, cy: y, opacity: 1, r: p.size }}
          animate={{ cx: x + Math.cos(p.angle) * p.dist, cy: y + Math.sin(p.angle) * p.dist, opacity: 0, r: 0 }}
          transition={{ duration: 0.6, delay: p.delay, ease: "easeOut" }}
        />
      ))}
      <motion.circle cx={x} cy={y} r={3} fill="white"
        initial={{ r: 3, opacity: 0.9 }} animate={{ r: 20, opacity: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }} />
    </g>
  );
}

// ══════════════════════════════════════════════════════════════════════
// 🤖 AI-POWERED CAR DIAGRAM
// ══════════════════════════════════════════════════════════════════════
function CarDiagram({
  glass, glassMapConfig, onSelectPosition, highlightedPosition,
}: {
  glass: any[];
  glassMapConfig: GlassMapConfig | null;
  onSelectPosition: (pos: string) => void;
  highlightedPosition: string | null;
}) {
  const [hoveredPos, setHoveredPos] = useState<string | null>(null);
  const [exploded, setExploded] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [driveIn, setDriveIn] = useState(false);
  const [particles, setParticles] = useState<{ x: number; y: number; color: string; id: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgId = useRef(`car-${Math.random().toString(36).slice(2, 8)}`).current;

  // Mouse-tracking 3D tilt
  const [tilt, setTilt] = useState({ x: 5, y: 0 });
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const my = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    setTilt({ x: 8 - my * 6, y: mx * 8 });
  }, []);
  const handleMouseLeave = useCallback(() => setTilt({ x: 5, y: 0 }), []);

  useEffect(() => { const t = setTimeout(() => setDriveIn(true), 50); return () => clearTimeout(t); }, []);

  // Use AI config or fallback
  const config = glassMapConfig;
  const isAI = !!config;

  // Get pieces from config or default
  const piecesMap = useMemo(() => {
    if (config) {
      const m = new Map<string, GlassMapPiece>();
      config.pieces.forEach(p => m.set(p.position, p));
      return m;
    }
    // Fallback to default
    const m = new Map<string, any>();
    Object.entries(DEFAULT_GLASS_LAYOUT).forEach(([pos, layout]) => {
      m.set(pos, { ...layout, position: pos });
    });
    return m;
  }, [config]);

  // Position data from linked glass
  const posData = useMemo(() => {
    const m = new Map<string, { items: any[]; totalQty: number; thr: number }>();
    glass.forEach((vg: any) => {
      const pos = vg.position || "other";
      if (!m.has(pos)) m.set(pos, { items: [], totalQty: 0, thr: 3 });
      const d = m.get(pos)!;
      d.items.push(vg); d.totalQty += vg.glassItem.quantity;
      d.thr = vg.glassItem.lowStockThreshold || 3;
    });
    return m;
  }, [glass]);

  const hasPos = (p: string) => posData.has(p);
  const getQty = (p: string) => posData.get(p)?.totalQty || 0;
  const getThr = (p: string) => posData.get(p)?.thr || 3;

  // Overall health for ambient glow
  const overallHealth = useMemo(() => {
    if (glass.length === 0) return 0;
    const outCount = glass.filter((vg: any) => vg.glassItem.quantity === 0).length;
    const lowCount = glass.filter((vg: any) => vg.glassItem.quantity > 0 && vg.glassItem.quantity <= (vg.glassItem.lowStockThreshold || 3)).length;
    return 1 - (outCount * 2 + lowCount) / (glass.length * 2);
  }, [glass]);
  const ambientColor = overallHealth > 0.7 ? "#10B981" : overallHealth > 0.3 ? "#F59E0B" : "#EF4444";

  // Exploded offsets
  const getExplodedOffset = useCallback((pos: string) => {
    if (!exploded) return { x: 0, y: 0 };
    if (pos === "windshield") return { x: 0, y: -55 };
    if (pos === "rear") return { x: 0, y: 65 };
    if (pos.includes("left")) return { x: -50, y: pos.includes("front_vent") ? -30 : pos.includes("front") ? -10 : pos.includes("rear_quarter") ? 30 : pos.includes("rear_vent") ? 50 : pos.includes("rear_side") ? 40 : 10 };
    if (pos.includes("right")) return { x: 50, y: pos.includes("front_vent") ? -30 : pos.includes("front") ? -10 : pos.includes("rear_quarter") ? 30 : pos.includes("rear_vent") ? 50 : pos.includes("rear_side") ? 40 : 10 };
    return { x: 0, y: 0 };
  }, [exploded]);

  const handleGlassClick = (pos: string, piece: any) => {
    const cx = piece.x + piece.w / 2;
    const cy = piece.y + piece.h / 2;
    const color = hasPos(pos) ? getStockColor(getQty(pos), getThr(pos)) : "#fff";
    setParticles(prev => [...prev, { x: cx, y: cy, color, id: Date.now() }]);
    setTimeout(() => setParticles(prev => prev.slice(1)), 800);
    onSelectPosition(pos);
  };

  const tooltipData = hoveredPos ? posData.get(hoveredPos) : null;
  const viewBox = config?.viewBox || "0 0 300 490";
  const allPieces = Array.from(piecesMap.entries());

  return (
    <div className="relative" ref={containerRef} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
      {/* AI Badge */}
      {isAI && (
        <div className="flex justify-center mb-2">
          <span className="px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider flex items-center gap-1.5"
            style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.15), rgba(59,130,246,0.15))", color: "#A78BFA", border: "1px solid rgba(168,85,247,0.2)" }}>
            <Sparkles className="w-3 h-3" /> AI-Generated Glass Map
          </span>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-2 mb-3">
        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
          onClick={(e) => { e.stopPropagation(); setExploded(!exploded); }}
          className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide flex items-center gap-1"
          style={exploded
            ? { background: "rgba(99,102,241,0.2)", color: "#A78BFA", border: "1px solid rgba(99,102,241,0.3)" }
            : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <Layers className="w-3 h-3" /> {exploded ? "Collapse" : "Explode"}
        </motion.button>
        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
          onClick={(e) => { e.stopPropagation(); setFlipped(!flipped); }}
          className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide flex items-center gap-1"
          style={flipped
            ? { background: "rgba(14,165,233,0.2)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" }
            : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.3)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <RotateCw className="w-3 h-3" /> Flip
        </motion.button>
      </div>

      {/* Heatmap legend */}
      <div className="flex items-center justify-center gap-3 mb-3">
        {[{ c: "#10B981", l: "In Stock" }, { c: "#F59E0B", l: "Low" }, { c: "#EF4444", l: "Out" }, { c: "rgba(255,255,255,0.08)", l: "Empty" }].map(({ c, l }) => (
          <div key={l} className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: c }} />
            <span className="text-[9px] text-white/30 font-semibold">{l}</span>
          </div>
        ))}
      </div>

      {/* Body type badge */}
      <div className="flex justify-center mb-3">
        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
          style={{ background: "rgba(99,102,241,0.08)", color: "rgba(99,102,241,0.5)", border: "1px solid rgba(99,102,241,0.1)" }}>
          {config?.bodyType === "pickup" ? "🛻 Pickup" : config?.bodyType === "suv" ? "🚙 SUV" : config?.bodyType === "van" ? "🚐 Van" : config?.bodyType === "coupe" ? "🏎️ Coupe" : config?.bodyType === "hatchback" ? "🚗 Hatchback" : config?.bodyType === "truck" ? "🚛 Truck" : config?.bodyType === "wagon" ? "🚗 Wagon" : "🚗 Sedan"}
          {config ? ` · ${config.doors}D` : ""}
          {isAI && ` · ${config!.pieces.length} glass zones`}
        </span>
      </div>

      {/* Ambient Aurora */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl" style={{ zIndex: 0 }}>
        <div className="absolute inset-0 aurora-glow" style={{ background: `radial-gradient(ellipse 60% 40% at 50% 50%, ${ambientColor}0A, transparent)` }} />
      </div>

      {/* 3D Perspective Container */}
      <div style={{ perspective: "1000px" }} className="relative z-10">
        <motion.div
          animate={{ rotateX: tilt.x, rotateY: tilt.y, scaleX: flipped ? -1 : 1 }}
          transition={{ type: "spring", stiffness: 150, damping: 20 }}
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Drive-In */}
          <motion.div initial={{ x: -300, opacity: 0, rotate: -2 }}
            animate={driveIn ? { x: 0, opacity: 1, rotate: 0 } : {}}
            transition={{ type: "spring", stiffness: 60, damping: 15, mass: 1.2 }}>
            <svg viewBox={viewBox} className="w-full" style={{ maxWidth: "300px", margin: "0 auto", display: "block" }}>
              <defs>
                <linearGradient id={`${svgId}-shimmer`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="transparent" />
                  <stop offset="40%" stopColor="transparent" />
                  <stop offset="50%" stopColor="rgba(255,255,255,0.15)" />
                  <stop offset="60%" stopColor="transparent" />
                  <stop offset="100%" stopColor="transparent" />
                  <animateTransform attributeName="gradientTransform" type="translate" from="-1 -1" to="2 2" dur="3s" repeatCount="indefinite" />
                </linearGradient>
                <filter id={`${svgId}-liquid`}>
                  <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="1" seed="3" result="turb" />
                  <feDisplacementMap in="SourceGraphic" in2="turb" scale="1.5" />
                </filter>
                <linearGradient id={`${svgId}-body`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.04)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
                </linearGradient>
              </defs>

              {/* Car body — AI-generated path */}
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.5 }}>
                {config ? (
                  <>
                    <path d={config.bodyPath} fill={`url(#${svgId}-body)`} stroke="rgba(255,255,255,0.12)" strokeWidth={1.5} />
                    {config.bedPath && (
                      <>
                        <path d={config.bedPath} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" strokeWidth={1.5} strokeDasharray="4 4" />
                        <text x="150" y={(parseInt(viewBox.split(" ")[3]) * 0.75)} textAnchor="middle" fill="white" fontSize="10" opacity="0.06" fontWeight="bold">BED</text>
                      </>
                    )}
                    <path d={config.roofPath} fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                    {config.pillars.map(([x1, y1, x2, y2], i) => (
                      <line key={`p${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
                    ))}
                    {config.bPillars.map(([x1, y1, x2, y2], i) => (
                      <line key={`bp${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.06)" strokeWidth={2} />
                    ))}
                  </>
                ) : (
                  <>
                    <path d="M65,100 Q65,50 100,35 L200,35 Q235,50 235,100 L240,150 L240,420 Q240,455 210,465 L90,465 Q60,455 60,420 L60,150 Z"
                      fill={`url(#${svgId}-body)`} stroke="rgba(255,255,255,0.12)" strokeWidth={1.5} />
                    <path d="M80,115 Q80,70 115,55 L185,55 Q220,70 220,115" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                  </>
                )}
              </motion.g>

              {/* Glass Pieces */}
              <g filter={`url(#${svgId}-liquid)`}>
                {allPieces.map(([pos, piece], idx) => {
                  const active = hasPos(pos);
                  const hovered = hoveredPos === pos;
                  const highlighted = highlightedPosition === pos;
                  const qty = getQty(pos);
                  const color = active ? getStockColor(qty, getThr(pos)) : "rgba(255,255,255,0.04)";
                  const explodeOff = getExplodedOffset(pos);
                  const cx = piece.x + piece.w / 2;
                  const cy = piece.y + piece.h / 2;

                  return (
                    <motion.g key={pos}
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ opacity: 1, scale: 1, x: explodeOff.x, y: explodeOff.y }}
                      transition={{
                        opacity: { delay: 0.5 + idx * 0.06, duration: 0.4 },
                        scale: { delay: 0.5 + idx * 0.06, type: "spring", stiffness: 300, damping: 20 },
                        x: { type: "spring", stiffness: 200, damping: 25 },
                        y: { type: "spring", stiffness: 200, damping: 25 },
                      }}
                      style={{ transformOrigin: `${cx}px ${cy}px` }}
                      onMouseEnter={() => setHoveredPos(pos)}
                      onMouseLeave={() => setHoveredPos(null)}
                      onClick={(e) => { e.stopPropagation(); if (active) handleGlassClick(pos, piece); }}
                      className="cursor-pointer"
                    >
                      <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx={piece.rx || 5}
                        fill={color} stroke={active ? color : "rgba(255,255,255,0.06)"}
                        strokeWidth={active ? (hovered || highlighted ? 3 : 2) : 1}
                        opacity={hovered ? 0.85 : highlighted ? 0.9 : active ? undefined : 0.08}
                        className={active && !hovered && !highlighted ? "glass-breathe" : highlighted ? "glass-highlight" : ""}
                        style={{
                          filter: active ? (hovered || highlighted ? `drop-shadow(0 0 12px ${color})` : `drop-shadow(0 0 5px ${color}60)`) : "none",
                          transition: "opacity 0.3s, filter 0.3s, stroke-width 0.3s",
                        }}
                      />
                      {active && <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} rx={piece.rx || 5} fill={`url(#${svgId}-shimmer)`} opacity={0.6} style={{ pointerEvents: "none" }} />}
                      <text x={cx} y={cy + (piece.label2 ? -2 : 4)} textAnchor="middle" fill="white"
                        fontSize={piece.w > 50 ? 13 : piece.h > 50 ? 8 : 7} fontWeight="bold"
                        opacity={active ? 1 : 0.12} style={{ pointerEvents: "none" }}>{piece.label}</text>
                      {piece.label2 && (
                        <text x={cx} y={cy + 8} textAnchor="middle" fill="white" fontSize={5} fontWeight="bold"
                          opacity={active ? 0.8 : 0.1} style={{ pointerEvents: "none" }}>{piece.label2}</text>
                      )}
                      {active && (
                        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }}
                          transition={{ delay: 0.8 + idx * 0.06, type: "spring", stiffness: 400, damping: 15 }}>
                          <circle cx={piece.x + piece.w - 2} cy={piece.y + 2} r={9} fill="#0A0F1E" stroke={color} strokeWidth={1.5} />
                          <text x={piece.x + piece.w - 2} y={piece.y + 5.5} textAnchor="middle" fill={color} fontSize={8} fontWeight="bold">{qty}</text>
                        </motion.g>
                      )}
                      {exploded && active && (
                        <line x1={cx} y1={cy} x2={cx - explodeOff.x} y2={cy - explodeOff.y}
                          stroke={color} strokeWidth={0.5} strokeDasharray="3 3" opacity={0.3} />
                      )}
                    </motion.g>
                  );
                })}
              </g>

              {/* Particles */}
              {particles.map(p => <ParticleBurst key={p.id} x={p.x} y={p.y} color={p.color} />)}

              {/* Wheels */}
              {(config?.wheels || [[65, 150], [235, 150], [65, 410], [235, 410]]).map(([cx, cy], i) => (
                <g key={i}>
                  <ellipse cx={cx} cy={cy} rx={16} ry={10} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" strokeWidth={1.5} />
                  <g style={{ transformOrigin: `${cx}px ${cy}px` }} className={driveIn ? "wheel-spin" : ""}>
                    <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
                    <line x1={cx} y1={cy - 3} x2={cx} y2={cy + 3} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
                  </g>
                </g>
              ))}

              {/* Headlights */}
              {(config?.headlights || [[88, 30, 22, 8], [190, 30, 22, 8]]).map(([hx, hy, hw, hh], i) => (
                <g key={`hl${i}`}>
                  <rect x={hx} y={hy} width={hw} height={hh} rx={4} fill="rgba(255,255,255,0.08)" />
                  <rect x={hx} y={hy} width={hw} height={hh} rx={4} fill="rgba(255,255,255,0.06)" className="glass-breathe" />
                </g>
              ))}

              {/* Taillights */}
              {(config?.taillights || [[88, 468, 22, 7], [190, 468, 22, 7]]).map(([tx, ty, tw, th], i) => (
                <rect key={`tl${i}`} x={tx} y={ty} width={tw} height={th} rx={3.5} fill="rgba(239,68,68,0.2)" className="glass-breathe" />
              ))}

              {/* Direction Labels */}
              <text x={config?.leftLabel?.x || 18} y={config?.leftLabel?.y || 300} textAnchor="middle" fill="white" fontSize="9" fontWeight="bold" opacity="0.08"
                transform={`rotate(${config?.leftLabel?.rotate || -90} ${config?.leftLabel?.x || 18} ${config?.leftLabel?.y || 300})`}>LEFT (LH)</text>
              <text x={config?.rightLabel?.x || 282} y={config?.rightLabel?.y || 300} textAnchor="middle" fill="white" fontSize="9" fontWeight="bold" opacity="0.08"
                transform={`rotate(${config?.rightLabel?.rotate || 90} ${config?.rightLabel?.x || 282} ${config?.rightLabel?.y || 300})`}>RIGHT (RH)</text>
              <text x={config?.frontLabel?.x || 150} y={config?.frontLabel?.y || 22} textAnchor="middle" fill="white" fontSize="8" opacity="0.1" fontWeight="bold">▲ FRONT</text>
              <text x={config?.rearLabel?.x || 150} y={config?.rearLabel?.y || 495} textAnchor="middle" fill="white" fontSize="8" opacity="0.1" fontWeight="bold">▼ REAR</text>
            </svg>
          </motion.div>
        </motion.div>
      </div>

      {/* Tooltip */}
      <AnimatePresence>
        {hoveredPos && tooltipData && (
          <motion.div initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 5, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="absolute z-30 pointer-events-none" style={{ left: "50%", transform: "translateX(-50%)", bottom: "-15px" }}>
            <div style={{ background: "rgba(10,15,30,0.95)", borderRadius: "16px", padding: "12px 16px", minWidth: "220px",
              border: `1px solid ${getStockColor(tooltipData.totalQty, tooltipData.thr)}40`,
              boxShadow: `0 12px 40px rgba(0,0,0,0.6), 0 0 30px ${getStockColor(tooltipData.totalQty, tooltipData.thr)}15`,
              backdropFilter: "blur(16px)" }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-3 h-3 rounded-full glass-breathe"
                  style={{ background: getStockColor(tooltipData.totalQty, tooltipData.thr), boxShadow: `0 0 10px ${getStockColor(tooltipData.totalQty, tooltipData.thr)}` }} />
                <span className="text-xs font-bold" style={{ color: POSITION_COLORS[hoveredPos] }}>{POSITION_SHORT[hoveredPos]}</span>
                <span className="text-[10px] font-semibold text-white/50">{POSITION_LABELS[hoveredPos]}</span>
              </div>
              <div className="flex items-center gap-4 mb-2">
                <div><p className="text-xl font-extrabold" style={{ color: getStockColor(tooltipData.totalQty, tooltipData.thr) }}>{tooltipData.totalQty}</p><p className="text-[9px] text-white/35">In Stock</p></div>
                <div><p className="text-xl font-extrabold text-white/70">{tooltipData.items.length}</p><p className="text-[9px] text-white/35">Variants</p></div>
              </div>
              {tooltipData.items.slice(0, 2).map((vg: any, i: number) => (
                <div key={i} className="pt-1.5 mt-1.5" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <p className="text-[10px] font-mono font-bold" style={{ color: "#38BDF8" }}>{vg.glassItem.partCode}</p>
                  <p className="text-[9px] text-white/40">Qty: {vg.glassItem.quantity} · ${vg.glassItem.totalCost?.toFixed(2)}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flipped indicator */}
      <AnimatePresence>
        {flipped && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute top-2 right-2 px-2 py-1 rounded-lg text-[9px] font-bold"
            style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8" }}>🪞 Mirrored</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// CAR IMAGE COMPONENT
// ══════════════════════════════════════════════════════════════════════
function CarImage({ url, make, model }: { url: string | null; make: string; model: string }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  if (!url || error) {
    return (
      <div className="w-full h-full flex items-center justify-center rounded-2xl" style={{ background: "rgba(255,255,255,0.02)" }}>
        <ImageIcon className="w-8 h-8" style={{ color: "rgba(255,255,255,0.08)" }} />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(255,255,255,0.1)", borderTopColor: "#6366F1" }} />
        </div>
      )}
      <img src={url} alt={`${make} ${model}`}
        className="w-full h-full object-contain transition-opacity duration-500"
        style={{ opacity: loaded ? 1 : 0 }}
        onLoad={() => setLoaded(true)}
        onError={() => setError(true)} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// EDIT IMAGE MODAL
// ══════════════════════════════════════════════════════════════════════
function EditImageModal({
  vehicle, onClose, onSaved,
}: {
  vehicle: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [tab, setTab] = useState<"upload" | "url">("upload");
  const [url, setUrl] = useState(vehicle.imageUrl || "");
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(vehicle.imageUrl || null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) { alert("File too large (max 5MB)"); return; }
    if (!file.type.startsWith("image/")) { alert("Please select an image file"); return; }

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);

    // Upload
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/image`, { method: "POST", body: formData });
      if (!res.ok) { const e = await res.json(); alert(e.error || "Upload failed"); return; }
      onSaved();
    } catch { alert("Upload failed"); }
    setUploading(false);
  };

  const handleUrl = async () => {
    if (!url.trim()) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("url", url.trim());
    try {
      const res = await fetch(`/api/vehicles/${vehicle.id}/image`, { method: "POST", body: formData });
      if (!res.ok) { const e = await res.json(); alert(e.error || "Failed"); return; }
      onSaved();
    } catch { alert("Failed"); }
    setUploading(false);
  };

  const handleRemove = async () => {
    if (!confirm("Remove this image?")) return;
    setUploading(true);
    try {
      await fetch(`/api/vehicles/${vehicle.id}/image`, { method: "DELETE" });
      onSaved();
    } catch { alert("Failed"); }
    setUploading(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}
      onClick={onClose}>
      <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="w-full max-w-lg rounded-3xl p-6 border relative"
        style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}
        onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4" style={{ color: "rgba(255,255,255,0.3)" }}>
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #6366F1, #A78BFA)" }}>
            <Camera className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">Edit Photo</h2>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{vehicle.make} {vehicle.model}</p>
          </div>
        </div>

        {/* Current image preview */}
        {preview && (
          <div className="relative mb-4 h-40 rounded-2xl overflow-hidden" style={{ background: "rgba(255,255,255,0.02)" }}>
            <img src={preview} alt="Preview" className="w-full h-full object-contain" />
            {vehicle.imageUrl && (
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={handleRemove} disabled={uploading}
                className="absolute top-2 right-2 p-1.5 rounded-lg"
                style={{ background: "rgba(248,113,113,0.2)", backdropFilter: "blur(4px)" }}>
                <Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} />
              </motion.button>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          <button onClick={() => setTab("upload")}
            className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            style={tab === "upload"
              ? { background: "rgba(99,102,241,0.15)", color: "#A78BFA", border: "1px solid rgba(99,102,241,0.3)" }
              : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <Upload className="w-3.5 h-3.5" /> Upload File
          </button>
          <button onClick={() => setTab("url")}
            className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            style={tab === "url"
              ? { background: "rgba(14,165,233,0.15)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" }
              : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <LinkIcon className="w-3.5 h-3.5" /> Image URL
          </button>
        </div>

        {tab === "upload" ? (
          <>
            {/* Drag & drop zone */}
            <div
              className="border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors"
              style={{
                borderColor: dragOver ? "rgba(99,102,241,0.5)" : "rgba(255,255,255,0.08)",
                background: dragOver ? "rgba(99,102,241,0.05)" : "rgba(255,255,255,0.02)",
              }}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}>
              <input ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
              {uploading ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-8 h-8 border-3 rounded-full animate-spin" style={{ borderColor: "rgba(99,102,241,0.2)", borderTopColor: "#6366F1" }} />
                  <p className="text-sm font-bold" style={{ color: "#A78BFA" }}>Uploading...</p>
                </div>
              ) : (
                <>
                  <Upload className="w-10 h-10 mx-auto mb-3" style={{ color: "rgba(255,255,255,0.15)" }} />
                  <p className="text-sm font-bold mb-1" style={{ color: "rgba(255,255,255,0.5)" }}>
                    Drop image here or click to browse
                  </p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }}>
                    JPG, PNG, WebP, GIF, SVG · Max 5MB
                  </p>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            {/* URL input */}
            <div className="space-y-3">
              <div className="relative">
                <LinkIcon className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
                <input type="text" value={url} onChange={e => { setUrl(e.target.value); setPreview(e.target.value || null); }}
                  placeholder="https://example.com/car-image.jpg"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                onClick={handleUrl} disabled={!url.trim() || uploading}
                className="w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40 flex items-center justify-center gap-2"
                style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                {uploading ? (
                  <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(255,255,255,0.3)", borderTopColor: "white" }} />
                ) : (
                  <>
                    <ImageIcon className="w-4 h-4" /> Save Image URL
                  </>
                )}
              </motion.button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════
export default function VehiclesPage() {
  const { t, lang } = useI18n();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ make: "", model: "", yearFrom: "", yearTo: "", bodyStyle: "" });
  const [linkModal, setLinkModal] = useState<any>(null);
  const [glassSearch, setGlassSearch] = useState("");
  const [glassResults, setGlassResults] = useState<any[]>([]);
  const [position, setPosition] = useState("windshield");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [highlightedPosition, setHighlightedPosition] = useState<string | null>(null);
  const [generatingMap, setGeneratingMap] = useState<string | null>(null);
  const [editImageVehicle, setEditImageVehicle] = useState<any>(null);

  async function load() {
    try { const data = await fetch(`/api/vehicles?q=${encodeURIComponent(q)}`).then(r => r.json()); setVehicles(data); } catch {} setLoading(false);
  }
  useEffect(() => { load(); }, [q]);

  useEffect(() => {
    if (!glassSearch.trim()) { setGlassResults([]); return; }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/inventory?q=${encodeURIComponent(glassSearch)}&limit=10`);
      try { setGlassResults((await res.json()).items || []); } catch { setGlassResults([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [glassSearch]);

  const handleSelectPosition = useCallback((pos: string) => {
    setHighlightedPosition(pos);
    setTimeout(() => {
      const el = document.querySelector(`[data-position="${pos}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
    setTimeout(() => setHighlightedPosition(null), 3000);
  }, []);

  const generateAIMap = async (vehicleId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setGeneratingMap(vehicleId);
    try {
      await fetch(`/api/vehicles/${vehicleId}/ai-map`, { method: "POST" });
      await load();
    } catch {}
    setGeneratingMap(null);
  };

  const addVehicle = async () => {
    if (!form.make || !form.model || !form.yearFrom) return;
    await fetch("/api/vehicles", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, yearFrom: parseInt(form.yearFrom), yearTo: form.yearTo ? parseInt(form.yearTo) : null }),
    });
    setModal(false); setForm({ make: "", model: "", yearFrom: "", yearTo: "", bodyStyle: "" }); load();
  };

  const deleteVehicle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this vehicle?")) return;
    await fetch(`/api/vehicles/${id}`, { method: "DELETE" }); load();
  };

  const linkGlass = async (glassItemId: string) => {
    if (!linkModal) return;
    const res = await fetch(`/api/vehicles/${linkModal.id}/glass`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ glassItemId, position }),
    });
    if (!res.ok) { try { const e = await res.json(); alert(e.error); } catch { alert("Link failed"); } return; }
    setGlassSearch(""); setGlassResults([]); load();
    try { const updated = await fetch(`/api/vehicles/${linkModal.id}`).then(r => r.json()); setLinkModal(updated); } catch {}
  };

  const unlinkGlass = async (glassItemId: string) => {
    if (!linkModal) return;
    await fetch(`/api/vehicles/${linkModal.id}/glass`, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ glassItemId }),
    });
    load();
    try { const updated = await fetch(`/api/vehicles/${linkModal.id}`).then(r => r.json()); setLinkModal(updated); } catch {}
  };

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
    setHighlightedPosition(null);
  };

  const getBodyEmoji = (s: string | null) => {
    if (!s) return "🚗";
    const l = s.toLowerCase();
    if (l.includes("suv")) return "🚙"; if (l.includes("truck")) return "🚛";
    if (l.includes("pickup") || l.includes("pick-up")) return "🛻";
    if (l.includes("van") || l.includes("mpv")) return "🚐"; if (l.includes("bus")) return "🚌";
    if (l.includes("coupe")) return "🏎️"; return "🚗";
  };

  const parseConfig = (v: any): GlassMapConfig | null => {
    if (!v.glassMapConfig) return null;
    try { return JSON.parse(v.glassMapConfig); } catch { return null; }
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <style>{`
        @keyframes highlightPulse {
          0% { box-shadow: 0 0 0 0 rgba(99,102,241,0.4); }
          50% { box-shadow: 0 0 24px 6px rgba(99,102,241,0.15); }
          100% { box-shadow: 0 0 0 0 rgba(99,102,241,0.4); }
        }
        @keyframes glassBreathe {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.65; }
        }
        @keyframes glassHighlight {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
        @keyframes auroraFloat {
          0%, 100% { transform: scale(1) translate(0, 0); opacity: 0.6; }
          33% { transform: scale(1.1) translate(-3%, -2%); opacity: 0.8; }
          66% { transform: scale(0.95) translate(3%, 2%); opacity: 0.5; }
        }
        @keyframes wheelSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(720deg); }
        }
        @keyframes shimmerSlide {
          from { background-position: -200% 0; }
          to { background-position: 200% 0; }
        }
        .wheel-spin { animation: wheelSpin 1.5s ease-out forwards; }
        .aurora-glow { animation: auroraFloat 8s ease-in-out infinite; }
        .glass-breathe { animation: glassBreathe 3s ease-in-out infinite; }
        .glass-highlight { animation: glassHighlight 0.8s ease-in-out infinite; }
        .glass-chip-hl { animation: highlightPulse 1s ease-in-out 3; border-color: rgba(99,102,241,0.5) !important; background: rgba(99,102,241,0.06) !important; }
        .car-image-shimmer { background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.03) 50%, transparent 100%); background-size: 200% 100%; animation: shimmerSlide 2s ease-in-out infinite; }
      `}</style>

      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{vehicles.length} vehicles</p>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Vehicles 🚗
            <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.15), rgba(59,130,246,0.15))", color: "#A78BFA" }}>
              <Sparkles className="w-3 h-3 inline mr-1" />AI Powered
            </span>
          </h1>
        </div>
        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={() => setModal(true)} className="flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white"
          style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <Plus className="w-4 h-4" /> Add Vehicle
        </motion.button>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
        <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="Search make, model, or year..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none max-w-md"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? <p style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</p> : vehicles.length === 0 ? (
          <p className="col-span-3 text-center py-20" style={{ color: "rgba(255,255,255,0.2)" }}>No vehicles yet.</p>
        ) : vehicles.map((v, idx) => {
          const isExpanded = expandedId === v.id;
          const glassCount = v.glass?.length || 0;
          const hasOutOfStock = v.glass?.some((vg: any) => vg.glassItem.quantity === 0);
          const totalStock = v.glass?.reduce((s: number, vg: any) => s + vg.glassItem.quantity, 0) || 0;
          const config = parseConfig(v);
          const hasAI = !!config;

          return (
            <motion.div key={v.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, type: "spring", stiffness: 200, damping: 25 }}
              className={`rounded-3xl border cursor-pointer overflow-hidden ${isExpanded ? "col-span-1 sm:col-span-2 lg:col-span-3" : ""}`}
              style={{
                background: isExpanded ? "linear-gradient(135deg, rgba(99,102,241,0.05), rgba(14,165,233,0.05))" : "rgba(255,255,255,0.02)",
                borderColor: isExpanded ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.06)",
              }}
              onClick={() => toggleExpand(v.id)}
              whileHover={isExpanded ? {} : { y: -3, transition: { duration: 0.2 } }}
            >
              {/* Car Image Banner (collapsed view) */}
              {!isExpanded && (
                <div className="relative h-32 overflow-hidden car-image-shimmer group">
                  <CarImage url={v.imageUrl} make={v.make} model={v.model} />
                  {/* AI badge overlay */}
                  {hasAI && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-bold flex items-center gap-1"
                      style={{ background: "rgba(10,15,30,0.7)", color: "#A78BFA", backdropFilter: "blur(4px)" }}>
                      <Sparkles className="w-2.5 h-2.5" /> AI Map
                    </div>
                  )}
                  {/* Edit photo button */}
                  <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                    onClick={(e) => { e.stopPropagation(); setEditImageVehicle(v); }}
                    className="absolute bottom-2 right-2 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ background: "rgba(10,15,30,0.7)", backdropFilter: "blur(4px)" }}>
                    <Pencil className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.6)" }} />
                  </motion.button>
                </div>
              )}

              {/* Header */}
              <div className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <motion.div whileHover={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 0.5 }}
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl"
                      style={{ background: isExpanded ? "linear-gradient(135deg, #6366F1, #0EA5E9)" : "linear-gradient(135deg, #6366F1, #A78BFA)" }}>
                      {getBodyEmoji(v.bodyStyle)}
                    </motion.div>
                    <div>
                      <h3 className="font-extrabold text-white text-lg">{v.make}</h3>
                      <p className="text-sm font-medium" style={{ color: "rgba(255,255,255,0.6)" }}>{v.model}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!hasAI && (
                      <motion.button whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }}
                        onClick={(e) => generateAIMap(v.id, e)}
                        className="p-2 rounded-xl relative" style={{ background: "rgba(168,85,247,0.1)" }}
                        title="Generate AI Glass Map">
                        {generatingMap === v.id ? (
                          <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(168,85,247,0.3)", borderTopColor: "#A78BFA" }} />
                        ) : (
                          <Sparkles className="w-4 h-4" style={{ color: "#A78BFA" }} />
                        )}
                      </motion.button>
                    )}
                    <motion.button whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }}
                      onClick={(e) => { e.stopPropagation(); setLinkModal(v); }}
                      className="p-2 rounded-xl" style={{ background: "rgba(14,165,233,0.1)" }}>
                      <Link2 className="w-4 h-4" style={{ color: "#38BDF8" }} />
                    </motion.button>
                    <motion.button whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }}
                      onClick={(e) => deleteVehicle(v.id, e)} className="p-2 rounded-xl" style={{ background: "rgba(248,113,113,0.1)" }}>
                      <Trash2 className="w-4 h-4" style={{ color: "#F87171" }} />
                    </motion.button>
                    <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ type: "spring", stiffness: 300 }}>
                      <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
                    </motion.div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="px-3 py-1 rounded-xl text-xs font-bold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)" }}>
                    {v.yearFrom}{v.yearTo ? `–${v.yearTo}` : "+"}
                  </span>
                  {v.bodyStyle && <span className="px-3 py-1 rounded-xl text-xs font-bold" style={{ background: "rgba(99,102,241,0.1)", color: "#A78BFA" }}>{v.bodyStyle}</span>}
                  <span className="px-3 py-1 rounded-xl text-xs font-bold" style={{ background: glassCount > 0 ? "rgba(52,211,153,0.1)" : "rgba(255,255,255,0.05)", color: glassCount > 0 ? "#34D399" : "rgba(255,255,255,0.3)" }}>
                    <Package className="w-3 h-3 inline mr-1" />{glassCount} glass
                  </span>
                  {hasOutOfStock && (
                    <span className="px-3 py-1 rounded-xl text-xs font-bold" style={{ background: "rgba(248,113,113,0.1)", color: "#F87171" }}>
                      <AlertCircle className="w-3 h-3 inline mr-1" />Out of stock
                    </span>
                  )}
                  {hasAI && (
                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-bold flex items-center gap-1" style={{ background: "rgba(168,85,247,0.1)", color: "#A78BFA" }}>
                      <Sparkles className="w-2.5 h-2.5" /> {config!.pieces.length} zones
                    </span>
                  )}
                </div>
              </div>

              {/* Expanded View */}
              {isExpanded && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
                  className="border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>

                  {/* Car Image Hero */}
                  <div className="relative mx-6 mt-6 h-48 rounded-2xl overflow-hidden group" style={{ background: "linear-gradient(135deg, rgba(15,23,42,0.8), rgba(30,41,59,0.6))" }}>
                    <CarImage url={v.imageUrl} make={v.make} model={v.model} />
                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                      <div>
                        <p className="text-lg font-extrabold text-white" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>{v.make} {v.model}</p>
                        <p className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.6)" }}>{v.yearFrom}{v.yearTo ? `–${v.yearTo}` : "+"}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasAI && (
                          <span className="px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5"
                            style={{ background: "rgba(10,15,30,0.8)", color: "#A78BFA", backdropFilter: "blur(8px)", border: "1px solid rgba(168,85,247,0.2)" }}>
                            <Sparkles className="w-3 h-3" /> AI · {config!.bodyType.toUpperCase()} · {config!.doors}D · {config!.pieces.length} Glass Zones
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Edit photo overlay */}
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={(e) => { e.stopPropagation(); setEditImageVehicle(v); }}
                      className="absolute top-3 right-3 px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ background: "rgba(10,15,30,0.8)", color: "rgba(255,255,255,0.7)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.1)" }}>
                      <Camera className="w-3.5 h-3.5" /> Edit Photo
                    </motion.button>
                  </div>

                  <div className="p-6">
                    {glassCount === 0 ? (
                      <div className="text-center py-10">
                        <p className="text-lg mb-2" style={{ color: "rgba(255,255,255,0.2)" }}>No glass linked yet</p>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={(e) => { e.stopPropagation(); setLinkModal(v); }}
                          className="px-5 py-2.5 rounded-2xl text-sm font-bold text-white"
                          style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>+ Link Glass Items</motion.button>
                      </div>
                    ) : (
                      <div className="flex flex-col lg:flex-row gap-8">
                        {/* Car Diagram */}
                        <div className="flex-shrink-0 flex flex-col items-center lg:sticky lg:top-6" style={{ minWidth: "340px" }} onClick={e => e.stopPropagation()}>
                          <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "rgba(255,255,255,0.25)" }}>✨ Glass Map</p>
                          <p className="text-[10px] mb-3" style={{ color: "rgba(255,255,255,0.15)" }}>Hover · Click · Explode · Flip · Tilt</p>
                          <CarDiagram glass={v.glass} glassMapConfig={config} onSelectPosition={handleSelectPosition} highlightedPosition={highlightedPosition} />
                          {/* Position chips */}
                          <div className="flex flex-wrap gap-2 mt-5 justify-center max-w-[320px]">
                            {Object.entries(POSITION_SHORT).map(([key, shortLabel]) => {
                              const has = v.glass?.some((vg: any) => vg.position === key);
                              if (!has) return null;
                              const qty = v.glass?.filter((vg: any) => vg.position === key).reduce((s: number, vg: any) => s + vg.glassItem.quantity, 0) || 0;
                              const sc = getStockColor(qty, 3);
                              return (
                                <motion.button key={key} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                                  className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold"
                                  style={{ background: `${sc}15`, color: sc, border: `1px solid ${sc}30` }}
                                  title={POSITION_LABELS[key]}
                                  onClick={(e) => { e.stopPropagation(); handleSelectPosition(key); }}>
                                  {shortLabel} <span className="ml-1 opacity-60">({qty})</span>
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Glass Items */}
                        <div className="flex-1 min-w-0" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-between mb-4">
                            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.25)" }}>Available Glass ({glassCount})</p>
                            <p className="text-xs font-bold" style={{ color: "#34D399" }}>{totalStock} total in stock</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {v.glass.map((vg: any, i: number) => {
                              const g = vg.glassItem;
                              const isOut = g.quantity === 0;
                              const sc = getStockColor(g.quantity, g.lowStockThreshold || 3);
                              const isHL = highlightedPosition === vg.position;
                              return (
                                <motion.div key={vg.id} data-position={vg.position}
                                  initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: i * 0.05, type: "spring", stiffness: 200, damping: 25 }}
                                  whileHover={{ y: -3, scale: 1.02 }}
                                  className={`rounded-2xl p-4 border ${isHL ? "glass-chip-hl" : ""}`}
                                  style={{
                                    background: isHL ? "rgba(99,102,241,0.06)" : isOut ? "rgba(248,113,113,0.03)" : "rgba(255,255,255,0.02)",
                                    borderColor: isHL ? "rgba(99,102,241,0.4)" : isOut ? "rgba(248,113,113,0.15)" : "rgba(255,255,255,0.06)",
                                    transition: "background 0.3s, border-color 0.3s",
                                  }}>
                                  <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {vg.position && <div className="w-3 h-3 rounded-full flex-shrink-0 glass-breathe" style={{ background: sc, boxShadow: `0 0 8px ${sc}60` }} />}
                                      {vg.position && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                                          style={{ background: `${POSITION_COLORS[vg.position] || "#38BDF8"}20`, color: POSITION_COLORS[vg.position] || "#38BDF8" }}>
                                          {POSITION_SHORT[vg.position] || vg.position}
                                        </span>
                                      )}
                                      <span className="text-[10px] font-semibold" style={{ color: "rgba(255,255,255,0.4)" }}>
                                        {POSITION_LABELS[vg.position] || vg.position || g.glassType}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <div className="w-1.5 h-8 rounded-full overflow-hidden flex flex-col justify-end" style={{ background: "rgba(255,255,255,0.06)" }}>
                                        <motion.div className="w-full rounded-full"
                                          initial={{ height: 0 }}
                                          animate={{ height: `${Math.min(100, (g.quantity / Math.max((g.lowStockThreshold || 3) * 3, 10)) * 100)}%` }}
                                          transition={{ delay: 0.5 + i * 0.05, duration: 0.8, ease: "easeOut" }}
                                          style={{ background: sc }} />
                                      </div>
                                      <span className="text-sm font-extrabold" style={{ color: sc }}>{isOut ? "❌ 0" : g.quantity}</span>
                                    </div>
                                  </div>
                                  <p className="font-mono text-xs font-bold mb-1" style={{ color: "#38BDF8" }}>{g.partCode}</p>
                                  <p className="text-xs text-white font-medium truncate">{g.description}</p>
                                  <div className="flex items-center gap-3 mt-2">
                                    {g.color && <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>🎨 {g.color}</span>}
                                    {g.dimensions && <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>📐 {g.dimensions}</span>}
                                    <span className="text-[10px] font-bold" style={{ color: "#34D399" }}>${g.totalCost?.toFixed(2)}</span>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Add Vehicle Modal */}
      <AnimatePresence>
        {modal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="w-full max-w-md rounded-3xl p-8 border relative" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
              <button onClick={() => setModal(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
              <h2 className="text-xl font-extrabold text-white mb-2">Add Vehicle</h2>
              <p className="text-xs mb-6 flex items-center gap-1.5" style={{ color: "rgba(168,85,247,0.7)" }}>
                <Sparkles className="w-3 h-3" /> AI will auto-generate the glass map and fetch a car image
              </p>
              <div className="space-y-4">
                {[
                  { label: "Make *", key: "make", placeholder: "e.g. Toyota" },
                  { label: "Model *", key: "model", placeholder: "e.g. Camry" },
                  { label: "Year From *", key: "yearFrom", placeholder: "e.g. 2018" },
                  { label: "Year To", key: "yearTo", placeholder: "e.g. 2023" },
                  { label: "Body Style", key: "bodyStyle", placeholder: "e.g. Sedan, SUV, Pickup" },
                ].map(f => (
                  <div key={f.key}>
                    <label className="block text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                    <input value={form[f.key as keyof typeof form]} onChange={e => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.placeholder}
                      className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                  </div>
                ))}
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  onClick={addVehicle} disabled={!form.make || !form.model || !form.yearFrom}
                  className="w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40 flex items-center justify-center gap-2"
                  style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                  <Sparkles className="w-4 h-4" /> Add Vehicle with AI Map
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Link Glass Modal */}
      <AnimatePresence>
        {linkModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }} onClick={() => setLinkModal(null)}>
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="w-full max-w-lg rounded-3xl p-8 border relative max-h-[90vh] overflow-y-auto"
              style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }} onClick={e => e.stopPropagation()}>
              <button onClick={() => setLinkModal(null)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>

              {/* Car image in modal */}
              {linkModal.imageUrl && (
                <div className="h-28 rounded-2xl overflow-hidden mb-4" style={{ background: "rgba(255,255,255,0.02)" }}>
                  <CarImage url={linkModal.imageUrl} make={linkModal.make} model={linkModal.model} />
                </div>
              )}

              <h2 className="text-xl font-extrabold text-white mb-1">{linkModal.make} {linkModal.model}</h2>
              <p className="text-sm mb-5" style={{ color: "rgba(255,255,255,0.35)" }}>Link compatible glass items</p>

              <div className="flex gap-2 flex-wrap mb-4">
                {Object.entries(POSITION_LABELS).map(([key, label]) => (
                  <motion.button key={key} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                    onClick={() => setPosition(key)} className="px-3 py-1.5 rounded-xl text-xs font-bold"
                    style={position === key
                      ? { background: `${POSITION_COLORS[key]}20`, color: POSITION_COLORS[key], border: `1px solid ${POSITION_COLORS[key]}40` }
                      : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    {label}
                  </motion.button>
                ))}
              </div>

              <div className="relative mb-4">
                <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
                <input type="text" value={glassSearch} onChange={e => setGlassSearch(e.target.value)} placeholder="Search glass to link..."
                  className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
                {glassResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-20" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", maxHeight: "200px", overflowY: "auto" }}>
                    {glassResults.map(g => (
                      <button key={g.id} onClick={() => linkGlass(g.id)} className="w-full text-left px-4 py-3 border-b hover:bg-white/5" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                        <p className="text-sm font-bold text-white">{g.description}</p>
                        <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{g.partCode} · Qty: {g.quantity}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase" style={{ color: "rgba(255,255,255,0.3)" }}>Linked Glass ({linkModal.glass?.length || 0})</p>
                {linkModal.glass?.map((vg: any, i: number) => (
                  <motion.div key={vg.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between py-3 px-3 rounded-xl" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
                    <div className="flex items-center gap-3 min-w-0">
                      {vg.position && <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: POSITION_COLORS[vg.position] || "#38BDF8" }} />}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {vg.position && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0"
                              style={{ background: `${POSITION_COLORS[vg.position] || "#38BDF8"}20`, color: POSITION_COLORS[vg.position] || "#38BDF8" }}>
                              {POSITION_SHORT[vg.position] || vg.position}
                            </span>
                          )}
                          <p className="text-sm font-bold text-white truncate">{vg.glassItem.description}</p>
                        </div>
                        <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
                          {vg.glassItem.partCode} {vg.position ? `· ${POSITION_LABELS[vg.position] || vg.position}` : ""} · Qty: {vg.glassItem.quantity}
                        </p>
                      </div>
                    </div>
                    <motion.button whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.85 }}
                      onClick={() => unlinkGlass(vg.glassItem.id)} className="p-1.5 rounded-lg" style={{ background: "rgba(248,113,113,0.1)" }}>
                      <Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} />
                    </motion.button>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Image Modal */}
      <AnimatePresence>
        {editImageVehicle && (
          <EditImageModal
            vehicle={editImageVehicle}
            onClose={() => setEditImageVehicle(null)}
            onSaved={() => { setEditImageVehicle(null); load(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
