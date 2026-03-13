"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { LayoutDashboard, Package, FileText, Users, BarChart2, Upload, Menu, X, LogOut, Bell, Truck, RotateCcw, Car, Shield, ScrollText, Search, Calculator, ClipboardList, Settings, Plus } from "lucide-react";
import ToastContainer, { showToast } from "../components/Toast";
import { useI18n, LanguageSwitcher } from "../lib/i18n";

const NAV_ITEMS = [
  { href: "/dashboard", key: "nav_overview", icon: LayoutDashboard },
  { href: "/dashboard/inventory", key: "nav_inventory", icon: Package },
  { href: "/dashboard/invoices", key: "nav_invoices", icon: FileText },
  { href: "/dashboard/customers", key: "nav_customers", icon: Users },
  { href: "/dashboard/returns", key: "nav_returns", icon: RotateCcw },
  { href: "/dashboard/vehicles", key: "nav_vehicles", icon: Car },
  { href: "/dashboard/suppliers", key: "nav_suppliers", icon: Truck, adminOnly: true },
  { href: "/dashboard/purchase-orders", key: "nav_purchase_orders", icon: Package, adminOnly: true },
  { href: "/dashboard/quotations", key: "nav_quotations", icon: ClipboardList },
  { href: "/dashboard/reports", key: "nav_reports", icon: BarChart2, adminOnly: true },
  { href: "/dashboard/import", key: "nav_import", icon: Upload, adminOnly: true },
  { href: "/dashboard/settings", key: "nav_settings", icon: Settings, adminOnly: true },
  { href: "/dashboard/audit", key: "nav_audit", icon: ScrollText, adminOnly: true },
  { href: "/dashboard/users", key: "nav_users", icon: Shield, adminOnly: true },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { t, lang, dir } = useI18n();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [unread, setUnread] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);

  const isRTL = lang === "ar";

  useEffect(() => {
    fetch("/api/auth").then(r => r.json()).then(d => setUser(d.user));
    loadNotifs();
    const iv = setInterval(loadNotifs, 30000);
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setSearchOpen(true); setSearchQ(""); setSearchResults([]); }
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => { clearInterval(iv); window.removeEventListener("keydown", handleKey); };
  }, []);

  useEffect(() => {
    if (!searchQ.trim() || searchQ.length < 2) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQ)}`);
        const data = await res.json();
        setSearchResults(data.results || []);
      } catch {}
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQ]);

  const prevUnread = useRef(0);
  const loadNotifs = () => {
    fetch("/api/notifications").then(r => r.json()).then(d => {
      const newCount = d.unreadCount || 0;
      if (newCount > prevUnread.current && prevUnread.current >= 0) {
        const newOnes = (d.notifications || []).filter((n: any) => !n.read).slice(0, newCount - prevUnread.current);
        newOnes.forEach((n: any) => {
          showToast({
            type: n.type === "low_stock" ? "warning" : n.type === "payment_due" ? "error" : "info",
            title: n.title,
            message: n.message,
          });
        });
      }
      prevUnread.current = newCount;
      setUnread(newCount); setNotifications(d.notifications?.slice(0, 10) || []);
    }).catch(() => {});
  };

  const markAllRead = async () => {
    // Instantly update UI
    setUnread(0);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    prevUnread.current = 0;
    await fetch("/api/notifications", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markAll: true }) });
    loadNotifs();
  };

  const logout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/");
  };

  const isAdmin = user?.role === "admin";
  const visibleNav = NAV_ITEMS.filter(n => !(n as any).adminOnly || isAdmin);

  const SidebarContent = () => (
    <>
      <div className="flex items-center justify-between px-6 py-6 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl flex-shrink-0" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>🪟</div>
          <div>
            <p className="text-white font-black text-xs tracking-wider">{t("glass_inventory")}</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("management_system")}</p>
          </div>
        </div>
        <button className="lg:hidden" onClick={() => setOpen(false)} style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
      </div>

      <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
        {visibleNav.map(item => {
          const active = path === item.href || (item.href !== "/dashboard" && path.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
              className={`nav-item-animated flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold ${active ? "active" : ""}`}
              style={active ? {
                color: "#38BDF8", border: "1px solid rgba(14,165,233,0.2)",
              } : { color: "rgba(255,255,255,0.4)" }}>
              <item.icon className="w-4 h-4 flex-shrink-0" style={active ? { filter: "drop-shadow(0 0 6px rgba(56,189,248,0.5))" } : {}} />
              {t(item.key)}
              {active && <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: "#38BDF8", boxShadow: "0 0 8px #38BDF8" }} />}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 pb-6 border-t pt-4 space-y-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        {user && (
          <div className="px-4 py-2">
            <p className="text-xs font-bold text-white">{user.displayName}</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{user.role === "admin" ? t("admin") : t("employee")}</p>
          </div>
        )}
        <div className="px-4 py-2">
          <LanguageSwitcher compact />
        </div>
        <button onClick={logout} className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold w-full transition-all" style={{ color: "rgba(255,255,255,0.3)" }}>
          <LogOut className="w-4 h-4" /> {t("sign_out")}
        </button>
      </div>
    </>
  );

  // Topbar
  const Topbar = () => (
    <div className="flex items-center justify-between px-5 py-3 border-b" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.06)" }}>
      <div className="flex items-center gap-3">
        <button className="lg:hidden" onClick={() => setOpen(true)} style={{ color: "rgba(255,255,255,0.5)" }}><Menu className="w-5 h-5" /></button>
        <div className="lg:hidden flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl flex items-center justify-center text-sm" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>🪟</div>
          <span className="text-white font-bold text-sm">{t("glass_inventory")}</span>
        </div>
      </div>

      <button onClick={() => { setSearchOpen(true); setSearchQ(""); setSearchResults([]); }}
        className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl text-xs"
        style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.35)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <Search className="w-3.5 h-3.5" /> {t("search_placeholder")} <kbd className="px-1.5 py-0.5 rounded text-xs font-mono" style={{ background: "rgba(255,255,255,0.08)" }}>⌘K</kbd>
      </button>

      <div className="relative">
        <button onClick={() => setNotifOpen(!notifOpen)} className="relative p-2 rounded-xl transition hover:scale-110 active:scale-95" style={{ background: "rgba(255,255,255,0.05)" }}>
          <Bell className={`w-5 h-5 ${unread > 0 ? "bell-ring" : ""}`} style={{ color: unread > 0 ? "#FBBF24" : "rgba(255,255,255,0.4)" }} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center text-white" style={{ background: "#EF4444" }}>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className={`absolute ${isRTL ? "left-0" : "right-0"} top-12 w-80 rounded-2xl border overflow-hidden z-50`} style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <h3 className="font-bold text-white text-sm">{t("notifications")}</h3>
              {unread > 0 && (
                <button onClick={markAllRead} className="text-xs font-semibold" style={{ color: "#38BDF8" }}>{t("mark_all_read")}</button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-center py-8 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("no_notifications")}</p>
              ) : notifications.map(n => (
                <div key={n.id} className="px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.04)", background: n.read ? "transparent" : "rgba(14,165,233,0.05)" }}>
                  <div className="flex items-start gap-2">
                    <span className="text-sm flex-shrink-0">
                      {n.type === "low_stock" ? "⚠️" : n.type === "payment_due" ? "💰" : n.type === "po_received" ? "📦" : n.type === "return_created" ? "↩️" : "🔔"}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">{n.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>{n.message}</p>
                      <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.2)" }}>{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // Desktop sidebar as fixed positioned element
  const sidebarStyle: React.CSSProperties = {
    position: "fixed",
    top: 0,
    bottom: 0,
    width: "16rem", // w-64 = 256px
    background: "#0A0F1E",
    zIndex: 40,
    display: "flex",
    flexDirection: "column",
    borderRight: isRTL ? "none" : "1px solid rgba(255,255,255,0.06)",
    borderLeft: isRTL ? "1px solid rgba(255,255,255,0.06)" : "none",
    // KEY: position sidebar on left or right
    ...(isRTL ? { right: 0, left: "auto" } : { left: 0, right: "auto" }),
  };

  const mainStyle: React.CSSProperties = {
    // Push content away from sidebar
    ...(isRTL ? { marginRight: "16rem" } : { marginLeft: "16rem" }),
  };

  return (
    <>
      <style>{`
        @media (max-width: 1023px) {
          #desktop-sidebar { display: none !important; }
          #main-content { margin-left: 0 !important; margin-right: 0 !important; }
        }
      `}</style>

      {/* Desktop Sidebar - fixed position, left or right based on language */}
      <div id="desktop-sidebar" style={sidebarStyle}>
        <SidebarContent />
      </div>

      {/* Mobile sidebar overlay */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <div className="absolute top-0 bottom-0 w-64 flex flex-col" style={{
            background: "#0A0F1E",
            ...(isRTL ? { right: 0 } : { left: 0 }),
            borderRight: isRTL ? "none" : "1px solid rgba(255,255,255,0.06)",
            borderLeft: isRTL ? "1px solid rgba(255,255,255,0.06)" : "none",
          }}>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main content area */}
      <div id="main-content" className="flex flex-col h-screen" style={{ background: "#070D1A", ...mainStyle }}>
        <Topbar />
        <main className="flex-1 overflow-auto page-enter">{children}</main>
      </div>

      <ToastContainer />

      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col-reverse items-end gap-3">
        {fabOpen && (
          <>
            {[
              { href: "/dashboard/invoices/new", icon: FileText, label: t("new_invoice"), color: "#0EA5E9", delay: "0ms" },
              { href: "/dashboard/customers", icon: Users, label: t("nav_customers"), color: "#8B5CF6", delay: "50ms" },
              { href: "/dashboard/quotations/new", icon: ClipboardList, label: t("nav_quotations"), color: "#34D399", delay: "100ms" },
            ].map((item, i) => (
              <Link key={item.href} href={item.href} onClick={() => setFabOpen(false)}
                className="flex items-center gap-3 pl-4 pr-5 py-3 rounded-2xl text-sm font-bold text-white shadow-lg"
                style={{
                  background: "#0A0F1E",
                  border: `1px solid ${item.color}30`,
                  animation: `fadeInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                  animationDelay: item.delay,
                  opacity: 0,
                  boxShadow: `0 8px 30px rgba(0,0,0,0.4), 0 0 15px ${item.color}10`,
                }}>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${item.color}20` }}>
                  <item.icon className="w-4 h-4" style={{ color: item.color }} />
                </div>
                {item.label}
              </Link>
            ))}
          </>
        )}
        <button
          onClick={() => setFabOpen(!fabOpen)}
          className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-xl transition-all duration-300"
          style={{
            background: "linear-gradient(135deg, #0EA5E9, #6366F1)",
            boxShadow: fabOpen ? "0 8px 30px rgba(14,165,233,0.4)" : "0 8px 24px rgba(14,165,233,0.3)",
            transform: fabOpen ? "rotate(45deg)" : "rotate(0deg)",
          }}>
          <Plus className="w-6 h-6" />
        </button>
      </div>
      {fabOpen && <div className="fixed inset-0 z-30" onClick={() => setFabOpen(false)} />}

      {/* Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(12px)" }} onClick={() => setSearchOpen(false)}>
          <div className="w-full max-w-xl rounded-2xl border overflow-hidden modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <Search className="w-5 h-5 flex-shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />
              <input type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)} autoFocus
                placeholder={t("search_all")}
                className="flex-1 bg-transparent text-white text-sm focus:outline-none" />
              <kbd className="px-2 py-1 rounded text-xs font-mono" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.3)" }}>ESC</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {searching && <p className="text-center py-8 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("loading")}</p>}
              {!searching && searchQ.length >= 2 && searchResults.length === 0 && (
                <p className="text-center py-8 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>No results for &quot;{searchQ}&quot;</p>
              )}
              {searchResults.map(r => (
                <a key={`${r.type}-${r.id}`} href={r.href}
                  className="flex items-center gap-3 px-5 py-3 border-b transition hover:bg-white/[0.03]"
                  style={{ borderColor: "rgba(255,255,255,0.04)" }}
                  onClick={() => setSearchOpen(false)}>
                  <span className="text-lg flex-shrink-0">
                    {r.type === "inventory" ? "📦" : r.type === "customer" ? "👤" : r.type === "invoice" ? "🧾" : "🚗"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{r.title}</p>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{r.subtitle}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.3)" }}>{r.type}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
