"use client";
import { useEffect, useState, useRef } from "react";
import { Package, FileText, TrendingUp, TrendingDown, DollarSign, AlertTriangle, RotateCcw, Plus, Users, Search, ArrowRight, Zap } from "lucide-react";
import Link from "next/link";
import { useI18n } from "../lib/i18n";

// ── Animated Counter Hook ──
function useCounter(end: number, duration = 1400) {
  const [val, setVal] = useState(0);
  const ref = useRef<number>(0);
  const prevEnd = useRef(0);
  useEffect(() => {
    if (end === 0) { setVal(0); return; }
    const start = prevEnd.current;
    prevEnd.current = end;
    const startTime = Date.now();
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setVal(Math.floor(start + (end - start) * eased));
      if (progress < 1) ref.current = requestAnimationFrame(tick);
    };
    ref.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(ref.current);
  }, [end, duration]);
  return val;
}

// ── Animated Stat Card ──
function StatCard({ label, value, icon: Icon, color, gradient, detail, index }: any) {
  const numericValue = typeof value === "string" ? parseFloat(value.replace(/[^0-9.-]/g, "")) || 0 : value;
  const prefix = typeof value === "string" && value.startsWith("$") ? "$" : "";
  const animated = useCounter(numericValue);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="stat-card-glow anim-card rounded-3xl p-6 border cursor-pointer gradient-border"
      style={{
        background: "rgba(255,255,255,0.02)",
        borderColor: "rgba(255,255,255,0.06)",
        "--glow-color": `${color}15`,
        animationDelay: `${index * 80}ms`,
      } as any}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Animated gradient line at top */}
      <div className="absolute top-0 left-0 right-0 h-[2px] rounded-t-3xl opacity-60" style={{
        background: gradient,
        transform: hovered ? "scaleX(1)" : "scaleX(0.3)",
        transition: "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
        transformOrigin: "left",
      }} />

      <div className="flex items-start justify-between mb-4">
        <div className="stat-icon-animated w-12 h-12 rounded-2xl flex items-center justify-center" style={{
          background: `linear-gradient(135deg, ${color}20, ${color}08)`,
          border: `1px solid ${color}25`,
          boxShadow: hovered ? `0 0 20px ${color}20` : "none",
          transition: "box-shadow 0.4s ease",
        }}>
          <Icon className="w-5 h-5" style={{ color, filter: hovered ? `drop-shadow(0 0 8px ${color})` : "none", transition: "filter 0.4s ease" }} />
        </div>
        {detail && (
          <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{
            background: `${color}10`,
            color: `${color}90`,
            opacity: hovered ? 1 : 0,
            transform: hovered ? "translateY(0)" : "translateY(-4px)",
            transition: "all 0.3s ease",
          }}>{detail}</span>
        )}
      </div>

      <p className="stat-value text-3xl font-black text-white mb-1 tracking-tight" style={{
        textShadow: hovered ? `0 0 30px ${color}30` : "none",
        transition: "text-shadow 0.4s ease",
      }}>
        {prefix}{animated.toLocaleString()}
      </p>
      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.3)" }}>{label}</p>
    </div>
  );
}

// ── Quick Action Button ──
function QuickAction({ href, icon: Icon, label, gradient, delay }: any) {
  return (
    <Link href={href} className="anim-card btn-animated flex items-center gap-3 px-5 py-4 rounded-2xl border group"
      style={{
        background: "rgba(255,255,255,0.02)",
        borderColor: "rgba(255,255,255,0.06)",
        animationDelay: `${delay}ms`,
      }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:scale-110"
        style={{ background: gradient }}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-bold text-white">{label}</p>
      </div>
      <ArrowRight className="w-4 h-4 transition-all duration-300 group-hover:translate-x-1" style={{ color: "rgba(255,255,255,0.2)" }} />
    </Link>
  );
}

// ── Heatmap Calendar ──
function HeatmapCalendar({ daily }: { daily: any[] }) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; data: any } | null>(null);
  const maxRev = Math.max(...daily.map(d => d.revenue), 1);

  const getColor = (rev: number) => {
    if (rev === 0) return "rgba(255,255,255,0.03)";
    const intensity = rev / maxRev;
    if (intensity > 0.75) return "rgba(52,211,153,0.8)";
    if (intensity > 0.5) return "rgba(52,211,153,0.5)";
    if (intensity > 0.25) return "rgba(52,211,153,0.3)";
    return "rgba(52,211,153,0.15)";
  };

  const weeks: any[][] = [];
  let currentWeek: any[] = [];
  if (daily.length > 0) {
    const firstDayOfWeek = new Date(daily[0].date).getDay();
    for (let i = 0; i < firstDayOfWeek; i++) currentWeek.push(null);
  }
  daily.forEach(d => {
    currentWeek.push(d);
    if (currentWeek.length === 7) { weeks.push(currentWeek); currentWeek = []; }
  });
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }

  return (
    <div className="relative">
      <div className="flex gap-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) => (
              <div key={di}
                className="w-4 h-4 rounded-sm cursor-pointer transition-all duration-300 hover:scale-[1.8] hover:z-10 hover:rounded-md"
                style={{
                  background: day ? getColor(day.revenue) : "transparent",
                  border: day ? `1px solid ${day.revenue > 0 ? "rgba(52,211,153,0.3)" : "rgba(255,255,255,0.06)"}` : "none",
                  animationDelay: `${wi * 20 + di * 10}ms`,
                }}
                onMouseEnter={e => day && setTooltip({ x: e.clientX, y: e.clientY, data: day })}
                onMouseLeave={() => setTooltip(null)}
              />
            ))}
          </div>
        ))}
      </div>
      {tooltip && (
        <div className="fixed z-50 px-4 py-3 rounded-2xl text-xs pointer-events-none modal-content"
          style={{ left: tooltip.x + 10, top: tooltip.y - 50, background: "#1a1f2e", border: "1px solid rgba(255,255,255,0.15)", boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
          <p className="font-bold text-white">{new Date(tooltip.data.date).toLocaleDateString("en", { month: "short", day: "numeric" })}</p>
          <p style={{ color: "#34D399" }}>${tooltip.data.revenue.toFixed(0)} · {tooltip.data.count} invoices</p>
        </div>
      )}
      <div className="flex items-center gap-2 mt-3">
        <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }}>Less</span>
        {[0.03, 0.15, 0.3, 0.5, 0.8].map((op, i) => (
          <div key={i} className="w-3 h-3 rounded-sm transition-transform hover:scale-150" style={{ background: i === 0 ? "rgba(255,255,255,0.03)" : `rgba(52,211,153,${op})` }} />
        ))}
        <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }}>More</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { t, lang } = useI18n();
  const [stats, setStats] = useState<any>(null);
  const [daily, setDaily] = useState<any>(null);

  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(setStats).catch(() => {});
    fetch("/api/stats/daily").then(r => r.json()).then(setDaily).catch(() => {});
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("good_morning") : hour < 17 ? t("good_afternoon") : t("good_evening");

  const CARDS = [
    { label: t("total_items"), value: stats?.totalItems ?? 0, icon: Package, color: "#38BDF8", gradient: "linear-gradient(135deg, #0EA5E9, #38BDF8)", detail: t("items") },
    { label: t("total_invoices"), value: stats?.totalInvoices ?? 0, icon: FileText, color: "#A78BFA", gradient: "linear-gradient(135deg, #6366F1, #A78BFA)", detail: t("nav_invoices") },
    { label: t("this_month"), value: stats ? `$${stats.monthlyRevenue.toFixed(0)}` : "0", icon: TrendingUp, color: "#34D399", gradient: "linear-gradient(135deg, #059669, #34D399)", detail: t("this_month") },
    { label: t("total_revenue"), value: stats ? `$${stats.totalRevenue.toFixed(0)}` : "0", icon: DollarSign, color: "#FBBF24", gradient: "linear-gradient(135deg, #D97706, #FBBF24)", detail: t("total_revenue") },
    { label: t("net_profit"), value: stats ? `$${stats.totalProfit.toFixed(0)}` : "0", icon: TrendingUp, color: "#34D399", gradient: "linear-gradient(135deg, #059669, #10B981)", detail: t("net_profit") },
    { label: t("balance_due"), value: stats ? `$${stats.totalBalance.toFixed(0)}` : "0", icon: DollarSign, color: "#F87171", gradient: "linear-gradient(135deg, #DC2626, #F87171)", detail: t("balance_due") },
  ];

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
            {new Date().toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
          <h1 className="text-3xl font-black text-white">{greeting} <span className="inline-block float-animation">👋</span></h1>
        </div>
        <Link href="/dashboard/invoices/new"
          className="btn-animated flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold text-white"
          style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 30px rgba(14,165,233,0.25)" }}>
          <Plus className="w-4 h-4" /> {t("new_invoice")}
        </Link>
      </div>

      {/* ── Quick Actions ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <QuickAction href="/dashboard/invoices/new" icon={FileText} label={t("new_invoice")} gradient="linear-gradient(135deg, #0EA5E9, #6366F1)" delay={50} />
        <QuickAction href="/dashboard/customers" icon={Users} label={t("nav_customers")} gradient="linear-gradient(135deg, #8B5CF6, #A78BFA)" delay={100} />
        <QuickAction href="/dashboard/inventory" icon={Search} label={t("nav_inventory")} gradient="linear-gradient(135deg, #059669, #34D399)" delay={150} />
      </div>

      {/* ── Stats Grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {CARDS.map((c, i) => <StatCard key={c.label} {...c} index={i} />)}
      </div>

      {/* ── Sales Activity ── */}
      {daily && (
        <div className="anim-card rounded-3xl border p-6 mb-8" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "400ms" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4" style={{ color: "#FBBF24" }} />
                {t("sales_activity")}
              </h2>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-3xl font-black" style={{ color: "#34D399", textShadow: "0 0 30px rgba(52,211,153,0.3)" }}>
                  ${daily.today.revenue.toFixed(0)}
                </span>
                <span className="text-xs px-2 py-1 rounded-lg" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.3)" }}>{t("today")}</span>
                {daily.trend !== 0 && (
                  <span className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl transition-all" style={{
                    background: daily.trend > 0 ? "rgba(52,211,153,0.15)" : "rgba(248,113,113,0.15)",
                    color: daily.trend > 0 ? "#34D399" : "#F87171",
                    boxShadow: daily.trend > 0 ? "0 0 15px rgba(52,211,153,0.1)" : "0 0 15px rgba(248,113,113,0.1)",
                  }}>
                    {daily.trend > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {Math.abs(daily.trend).toFixed(0)}% {t("vs_yesterday")}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>Today: {daily.today.count} invoices · {daily.today.items || 0} items</p>
            </div>
          </div>

          <div className="mb-6">
            <HeatmapCalendar daily={daily.daily || []} />
          </div>

          {/* Sparkline */}
          <div className="relative h-24">
            {(() => {
              const data = daily.daily || [];
              const maxR = Math.max(...data.map((d: any) => d.revenue), 1);
              const w = 100; const h = 100;
              const points = data.map((d: any, i: number) => `${(i / (data.length - 1)) * w},${h - (d.revenue / maxR) * (h - 10)}`).join(" ");
              const area = `0,${h} ${points} ${w},${h}`;
              return (
                <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#0EA5E9" />
                      <stop offset="100%" stopColor="#6366F1" />
                    </linearGradient>
                  </defs>
                  <polygon points={area} fill="url(#sparkGrad)" />
                  <polyline points={points} fill="none" stroke="url(#lineGrad)" strokeWidth="1" strokeLinejoin="round" />
                </svg>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── Main Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Invoices */}
        <div className="lg:col-span-2 anim-card rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "500ms" }}>
          <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: "#A78BFA" }} />
              {t("recent_invoices")}
            </h2>
            <Link href="/dashboard/invoices" className="text-xs font-bold px-3 py-1.5 rounded-lg transition-all hover:bg-sky-500/10" style={{ color: "#38BDF8" }}>
              {t("view_all")} →
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.02)" }}>
                {[t("invoice"), t("customer"), t("date"), t("amount"), t("status")].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.2)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!stats ? (
                <tr><td colSpan={5} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-40 h-4 skeleton" />
                    <div className="w-32 h-4 skeleton" />
                    <div className="w-36 h-4 skeleton" />
                  </div>
                </td></tr>
              ) : stats.recentInvoices.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-16">
                  <p className="text-4xl mb-3 float-animation">🧾</p>
                  <p style={{ color: "rgba(255,255,255,0.2)" }}>{t("no_invoices")}</p>
                </td></tr>
              ) : stats.recentInvoices.map((inv: any) => (
                <tr key={inv.id} className="anim-row border-t cursor-pointer" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <td className="px-5 py-4">
                    <Link href={`/dashboard/invoices/${inv.id}`} className="font-black font-mono transition-colors hover:text-sky-300" style={{ color: "#38BDF8" }}>{inv.number}</Link>
                  </td>
                  <td className="px-5 py-4 text-white font-medium">{inv.customer.name}</td>
                  <td className="px-5 py-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{new Date(inv.date).toLocaleDateString()}</td>
                  <td className="px-5 py-4 font-bold" style={{ color: "#34D399" }}>${inv.totalAmount.toFixed(2)}</td>
                  <td className="px-5 py-4">
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all" style={{
                      background: inv.paidAmount >= inv.totalAmount ? "rgba(52,211,153,0.15)" : inv.paidAmount > 0 ? "rgba(251,191,36,0.15)" : "rgba(248,113,113,0.15)",
                      color: inv.paidAmount >= inv.totalAmount ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171",
                      boxShadow: `0 0 10px ${inv.paidAmount >= inv.totalAmount ? "rgba(52,211,153,0.1)" : inv.paidAmount > 0 ? "rgba(251,191,36,0.1)" : "rgba(248,113,113,0.1)"}`,
                    }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{
                        background: inv.paidAmount >= inv.totalAmount ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171",
                        boxShadow: `0 0 6px ${inv.paidAmount >= inv.totalAmount ? "#34D399" : inv.paidAmount > 0 ? "#FBBF24" : "#F87171"}`,
                      }} />
                      {inv.paidAmount >= inv.totalAmount ? t("paid_status") : inv.paidAmount > 0 ? t("partial") : t("unpaid")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Sidebar Widgets */}
        <div className="space-y-4">
          {/* Overdue */}
          {stats?.overdue?.length > 0 && (
            <div className="anim-card rounded-3xl border p-5" style={{ background: "rgba(248,113,113,0.03)", borderColor: "rgba(248,113,113,0.15)", animationDelay: "600ms" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(248,113,113,0.15)" }}>
                  <DollarSign className="w-4 h-4 text-red-400" />
                </div>
                <h3 className="font-bold text-white text-sm">{t("overdue_payments")}</h3>
                <span className="ml-auto text-xs font-black px-2 py-0.5 rounded-lg badge-pulse" style={{ background: "rgba(248,113,113,0.2)", color: "#F87171" }}>
                  {stats.overdue.length}
                </span>
              </div>
              {stats.overdue.slice(0, 5).map((inv: any, i: number) => (
                <Link key={inv.id} href={`/dashboard/invoices/${inv.id}`}
                  className="flex items-center justify-between py-3 border-b block transition-all hover:translate-x-1 hover:bg-white/[0.02] px-2 -mx-2 rounded-lg"
                  style={{ borderColor: "rgba(255,255,255,0.05)", animationDelay: `${i * 50}ms` }}>
                  <div>
                    <p className="text-xs font-bold text-white">{inv.number}</p>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{inv.customer.name}</p>
                  </div>
                  <span className="text-xs font-black" style={{ color: "#F87171", textShadow: "0 0 10px rgba(248,113,113,0.3)" }}>
                    ${(inv.totalAmount - inv.paidAmount).toFixed(2)}
                  </span>
                </Link>
              ))}
            </div>
          )}

          {/* Low Stock */}
          <div className="anim-card rounded-3xl border p-5" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "700ms" }}>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(251,191,36,0.15)" }}>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </div>
              <h3 className="font-bold text-white text-sm">{t("low_stock_alert")}</h3>
              {stats?.lowStock?.length > 0 && (
                <span className="ml-auto text-xs font-black px-2 py-0.5 rounded-lg badge-pulse" style={{ background: "rgba(251,191,36,0.2)", color: "#FBBF24" }}>
                  {stats.lowStock.length}
                </span>
              )}
            </div>
            {!stats || stats.lowStock.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-2xl mb-2">✅</p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("all_stock_fine")}</p>
              </div>
            ) : stats.lowStock.map((item: any, i: number) => (
              <div key={item.id} className="flex items-center justify-between py-3 border-b transition-all hover:bg-white/[0.02] px-2 -mx-2 rounded-lg"
                style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                <div className="flex-1 min-w-0 mr-3">
                  <p className="text-xs font-semibold text-white truncate">{item.description}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>{item.partCode}</p>
                </div>
                <span className="text-xs font-black px-2.5 py-1 rounded-xl flex-shrink-0 transition-all" style={{
                  background: item.quantity === 0 ? "rgba(248,113,113,0.15)" : "rgba(251,191,36,0.15)",
                  color: item.quantity === 0 ? "#F87171" : "#FBBF24",
                  boxShadow: item.quantity === 0 ? "0 0 10px rgba(248,113,113,0.1)" : "0 0 10px rgba(251,191,36,0.1)",
                }}>
                  {item.quantity === 0 ? "❌ 0" : `${item.quantity} ${t("left")}`}
                </span>
              </div>
            ))}
          </div>

          {/* Top Sellers */}
          <div className="anim-card rounded-3xl border p-5" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "800ms" }}>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(56,189,248,0.15)" }}>
                <TrendingUp className="w-4 h-4" style={{ color: "#38BDF8" }} />
              </div>
              <h3 className="font-bold text-white text-sm">{t("top_sellers")}</h3>
            </div>
            {!stats || stats.topItems.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-2xl mb-2 float-animation">📊</p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("no_sales_data")}</p>
              </div>
            ) : stats.topItems.slice(0, 5).map((t: any, i: number) => {
              const medals = ["🥇", "🥈", "🥉"];
              const maxSold = stats.topItems[0]._sum.quantity || 1;
              const pct = (t._sum.quantity / maxSold) * 100;
              return (
                <div key={t.glassItemId} className="py-3 border-b transition-all hover:bg-white/[0.02] px-2 -mx-2 rounded-lg" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                  <div className="flex items-center gap-3 mb-1.5">
                    <span className="text-sm w-6 text-center">{i < 3 ? medals[i] : `${i + 1}.`}</span>
                    <p className="text-xs font-semibold text-white truncate flex-1">{t.item?.description || "—"}</p>
                    <span className="text-xs font-black" style={{ color: "#38BDF8" }}>{t._sum.quantity}</span>
                  </div>
                  {/* Mini progress bar */}
                  <div className="ml-9 h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
                    <div className="h-full rounded-full progress-animated" style={{
                      width: `${pct}%`,
                      background: i === 0 ? "linear-gradient(90deg, #FBBF24, #F59E0B)" : i === 1 ? "linear-gradient(90deg, #94A3B8, #CBD5E1)" : i === 2 ? "linear-gradient(90deg, #D97706, #FBBF24)" : "linear-gradient(90deg, #0EA5E9, #38BDF8)",
                    }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Returns */}
          {stats?.totalReturns?.count > 0 && (
            <div className="anim-card rounded-3xl border p-5" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)", animationDelay: "900ms" }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: "rgba(251,191,36,0.15)" }}>
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                </div>
                <h3 className="font-bold text-white text-sm">{t("returns")}</h3>
              </div>
              <p className="text-2xl font-black" style={{ color: "#F87171", textShadow: "0 0 20px rgba(248,113,113,0.2)" }}>
                ${stats.totalReturns.amount.toFixed(2)}
              </p>
              <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.3)" }}>{stats.totalReturns.count} {t("returns_total")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
