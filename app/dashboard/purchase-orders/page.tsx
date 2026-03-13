"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import { Plus, X, Search, Trash2, AlertTriangle, PackageX, Send, ChevronDown, ChevronUp, Copy, Check, MessageCircle, Mail, Filter, Package, TrendingUp } from "lucide-react";

export default function PurchaseOrdersPage() {
  const { t, lang } = useI18n();
  const isAr = lang === "ar";

  // Tabs
  const [tab, setTab] = useState<"needs" | "orders">("needs");

  // Needs (recommendations)
  const [allNeeds, setAllNeeds] = useState<any[]>([]);
  const [topSellers, setTopSellers] = useState<any[]>([]);
  const [needsLoading, setNeedsLoading] = useState(true);
  const [needsFilter, setNeedsFilter] = useState<"all" | "out" | "low" | "instock">("all");
  const [needsSearch, setNeedsSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [customQty, setCustomQty] = useState<Record<string, number>>({});
  const [needsPage, setNeedsPage] = useState(1);
  const NEEDS_PER_PAGE = 30;

  // Orders
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  // Send modal
  const [sendModal, setSendModal] = useState(false);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [sendTo, setSendTo] = useState("");
  const [sendNote, setSendNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  // Receive modal
  const [receiveModal, setReceiveModal] = useState<any>(null);

  async function loadNeeds() {
    setNeedsLoading(true);
    try {
      // Load ALL low/out of stock
      let page = 1;
      let all: any[] = [];
      while (true) {
        const res = await fetch(`/api/inventory?sort=lowstock&limit=50&page=${page}`);
        const data = await res.json();
        const low = (data.items || []).filter((i: any) => i.quantity <= (i.lowStockThreshold || 2));
        all = [...all, ...low];
        if (page >= (data.pages || 1) || low.length === 0) break;
        page++;
      }
      setAllNeeds(all);

      // Load top selling items that are in stock (high demand)
      const topRes = await fetch(`/api/inventory?topSelling=true&limit=50`);
      const topData = await topRes.json();
      setTopSellers(topData.items || []);
    } catch {}
    setNeedsLoading(false);
  }

  async function loadOrders() {
    setOrdersLoading(true);
    try { const data = await fetch("/api/purchase-orders").then(r => r.json()); setOrders(data); } catch {}
    setOrdersLoading(false);
  }

  useEffect(() => { loadNeeds(); loadOrders(); }, []);

  // Filtered needs
  const sourceItems = needsFilter === "instock" ? topSellers : allNeeds;
  const filteredNeeds = sourceItems.filter(item => {
    if (needsFilter === "out" && item.quantity !== 0) return false;
    if (needsFilter === "low" && item.quantity === 0) return false;
    // "instock" uses topSellers which are already filtered server-side
    // "all" shows all low/out of stock
    if (needsSearch) {
      const q = needsSearch.toLowerCase();
      return item.partCode.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    }
    return true;
  });
  const totalNeedsPages = Math.ceil(filteredNeeds.length / NEEDS_PER_PAGE);
  const pagedNeeds = filteredNeeds.slice((needsPage - 1) * NEEDS_PER_PAGE, needsPage * NEEDS_PER_PAGE);
  const outCount = allNeeds.filter(i => i.quantity === 0).length;
  const lowCount = allNeeds.filter(i => i.quantity > 0).length;
  const inStockCount = topSellers.length;

  const getQty = (item: any) => {
    if (customQty[item.id] !== undefined) return customQty[item.id];
    if (item.quantity === 0) return 10;
    // For in-stock high-demand items, suggest based on sales
    if (item.totalSold && item.quantity > (item.lowStockThreshold || 3)) {
      return Math.max(Math.ceil(item.totalSold * 0.5), 5); // 50% of total sold
    }
    return Math.max(10 - item.quantity, 5);
  };
  const setQty = (id: string, val: number) => setCustomQty(prev => ({ ...prev, [id]: Math.max(1, val) }));

  const toggle = (id: string) => {
    const s = new Set(selectedIds);
    s.has(id) ? s.delete(id) : s.add(id);
    setSelectedIds(s);
  };

  const selectAll = () => {
    if (selectedIds.size === filteredNeeds.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filteredNeeds.map(i => i.id)));
  };

  // Selected items can be from both allNeeds and topSellers
  const allAvailableItems = [...allNeeds, ...topSellers.filter(ts => !allNeeds.some(n => n.id === ts.id))];
  const selectedItems = allAvailableItems.filter(i => selectedIds.has(i.id));

  // Build the message text (like email/whatsapp)
  const buildMessage = () => {
    const supplier = suppliers.find(s => s.id === sendTo);
    const lines: string[] = [];
    lines.push(isAr ? "السلام عليكم،" : "Hello,");
    lines.push("");
    lines.push(isAr ? "نحتاج الأصناف التالية، يرجى تزويدنا بالأسعار والتوفر:" : "We need the following items. Please provide pricing and availability:");
    lines.push("");
    lines.push("━━━━━━━━━━━━━━━━━━━━━");
    selectedItems.forEach((item, i) => {
      lines.push(`${i + 1}. ${item.partCode}`);
      lines.push(`   ${item.description}`);
      lines.push(`   ${isAr ? "الكمية المطلوبة" : "Qty needed"}: ${getQty(item)} ${isAr ? "قطعة" : "pcs"}`);
      lines.push("");
    });
    lines.push("━━━━━━━━━━━━━━━━━━━━━");
    lines.push(`${isAr ? "إجمالي الأصناف" : "Total items"}: ${selectedItems.length}`);
    if (sendNote) { lines.push(""); lines.push(`${isAr ? "ملاحظة" : "Note"}: ${sendNote}`); }
    lines.push("");
    lines.push(isAr ? "شكراً لكم" : "Thank you");
    return lines.join("\n");
  };

  const copyMessage = () => {
    navigator.clipboard.writeText(buildMessage());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendWhatsApp = () => {
    const supplier = suppliers.find(s => s.id === sendTo);
    const phone = supplier?.phone?.replace(/[^0-9]/g, "") || "";
    const text = encodeURIComponent(buildMessage());
    window.open(`https://wa.me/${phone}?text=${text}`, "_blank");
  };

  const sendEmail = () => {
    const supplier = suppliers.find(s => s.id === sendTo);
    const subject = encodeURIComponent(isAr ? "طلب أسعار - قطع زجاج سيارات" : "Price Request — Auto Glass Parts");
    const body = encodeURIComponent(buildMessage());
    window.open(`mailto:${supplier?.email || ""}?subject=${subject}&body=${body}`, "_blank");
  };

  // Save as PO in system
  const saveOrder = async () => {
    if (!sendTo || selectedItems.length === 0) return;
    setSending(true);
    const items = selectedItems.map(g => ({
      glassItemId: g.id,
      quantity: getQty(g),
      unitCost: g.costPrice || 0,
    }));
    await fetch("/api/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ supplierId: sendTo, notes: sendNote || (isAr ? "طلب تعبئة مخزون" : "Restock request"), items }),
    });
    setSending(false);
    setSendModal(false);
    setSelectedIds(new Set());
    loadOrders();
    loadNeeds();
  };

  const openSendModal = async () => {
    let sups: any[] = []; try { sups = await fetch("/api/suppliers").then(r => r.json()); } catch {}
    setSuppliers(sups);
    setSendTo(sups[0]?.id || "");
    setSendNote("");
    setSendModal(true);
  };

  const updateOrderStatus = async (po: any, status: string) => {
    if (status === "received") { setReceiveModal(po); return; }
    await fetch(`/api/purchase-orders/${po.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadOrders(); loadNeeds();
  };

  const confirmReceive = async () => {
    if (!receiveModal) return;
    await fetch(`/api/purchase-orders/${receiveModal.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "received" }),
    });
    setReceiveModal(null); loadOrders(); loadNeeds();
  };

  const STATUS: Record<string, { icon: string; color: string; bg: string; label: string; labelAr: string }> = {
    draft: { icon: "📝", color: "rgba(255,255,255,0.5)", bg: "rgba(255,255,255,0.06)", label: "Draft", labelAr: "مسودة" },
    ordered: { icon: "📦", color: "#38BDF8", bg: "rgba(56,189,248,0.1)", label: "Sent to Supplier", labelAr: "أُرسل للمورد" },
    received: { icon: "✅", color: "#34D399", bg: "rgba(52,211,153,0.1)", label: "Received", labelAr: "تم الاستلام" },
    cancelled: { icon: "❌", color: "#F87171", bg: "rgba(248,113,113,0.1)", label: "Cancelled", labelAr: "ملغي" },
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      {/* Header */}
      <div className="mb-6">
        <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
          {isAr ? "إدارة طلبات المخزون" : "Manage stock requests"}
        </p>
        <h1 className="text-2xl font-extrabold text-white">{t("purchase_orders_title")}</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button onClick={() => setTab("needs")}
          className="flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold transition-all"
          style={tab === "needs"
            ? { background: "linear-gradient(135deg, rgba(248,113,113,0.15), rgba(251,191,36,0.15))", color: "#FBBF24", border: "1px solid rgba(251,191,36,0.25)" }
            : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <AlertTriangle className="w-4 h-4" />
          {isAr ? "نحتاج طلب" : "We Need"}
          {allNeeds.length > 0 && <span className="px-2 py-0.5 rounded-full text-xs font-black" style={{ background: "rgba(248,113,113,0.2)", color: "#F87171" }}>{allNeeds.length}</span>}
        </button>
        <button onClick={() => setTab("orders")}
          className="flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold transition-all"
          style={tab === "orders"
            ? { background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.15))", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.25)" }
            : { background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <Package className="w-4 h-4" />
          {isAr ? "الطلبات المرسلة" : "Sent Orders"}
          {orders.length > 0 && <span className="px-2 py-0.5 rounded-full text-xs font-black" style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8" }}>{orders.length}</span>}
        </button>
      </div>

      {/* ═══════ TAB: WE NEED ═══════ */}
      {tab === "needs" && (
        <div>
          {/* Stats bar */}
          <div className="flex flex-wrap gap-3 mb-5">
            <div onClick={() => { setNeedsFilter("out"); setNeedsPage(1); }}
              className="flex-1 min-w-[130px] rounded-2xl p-4 border text-center cursor-pointer transition-all hover:scale-[1.02]"
              style={{ background: needsFilter === "out" ? "rgba(248,113,113,0.08)" : "rgba(248,113,113,0.04)", borderColor: needsFilter === "out" ? "rgba(248,113,113,0.3)" : "rgba(248,113,113,0.12)" }}>
              <PackageX className="w-5 h-5 mx-auto mb-1" style={{ color: "#F87171" }} />
              <p className="text-2xl font-black text-white">{outCount}</p>
              <p className="text-[10px] font-bold uppercase" style={{ color: "#F87171" }}>{isAr ? "نفذ المخزون" : "Out of Stock"}</p>
            </div>
            <div onClick={() => { setNeedsFilter("low"); setNeedsPage(1); }}
              className="flex-1 min-w-[130px] rounded-2xl p-4 border text-center cursor-pointer transition-all hover:scale-[1.02]"
              style={{ background: needsFilter === "low" ? "rgba(251,191,36,0.08)" : "rgba(251,191,36,0.04)", borderColor: needsFilter === "low" ? "rgba(251,191,36,0.3)" : "rgba(251,191,36,0.12)" }}>
              <AlertTriangle className="w-5 h-5 mx-auto mb-1" style={{ color: "#FBBF24" }} />
              <p className="text-2xl font-black text-white">{lowCount}</p>
              <p className="text-[10px] font-bold uppercase" style={{ color: "#FBBF24" }}>{isAr ? "مخزون منخفض" : "Low Stock"}</p>
            </div>
            <div onClick={() => { setNeedsFilter("instock"); setNeedsPage(1); }}
              className="flex-1 min-w-[130px] rounded-2xl p-4 border text-center cursor-pointer transition-all hover:scale-[1.02]"
              style={{ background: needsFilter === "instock" ? "rgba(52,211,153,0.08)" : "rgba(52,211,153,0.04)", borderColor: needsFilter === "instock" ? "rgba(52,211,153,0.3)" : "rgba(52,211,153,0.12)" }}>
              <TrendingUp className="w-5 h-5 mx-auto mb-1" style={{ color: "#34D399" }} />
              <p className="text-2xl font-black text-white">{inStockCount}</p>
              <p className="text-[10px] font-bold uppercase" style={{ color: "#34D399" }}>{isAr ? "مطلوب كثيراً" : "High Demand"}</p>
            </div>
            <div className="flex-1 min-w-[130px] rounded-2xl p-4 border text-center"
              style={{ background: "rgba(14,165,233,0.04)", borderColor: "rgba(14,165,233,0.12)" }}>
              <Check className="w-5 h-5 mx-auto mb-1" style={{ color: "#38BDF8" }} />
              <p className="text-2xl font-black text-white">{selectedIds.size}</p>
              <p className="text-[10px] font-bold uppercase" style={{ color: "#38BDF8" }}>{isAr ? "تم اختيارها" : "Selected"}</p>
            </div>
          </div>

          {/* Toolbar: search + filter + actions */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-4 top-3 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
              <input value={needsSearch} onChange={e => { setNeedsSearch(e.target.value); setNeedsPage(1); }}
                placeholder={isAr ? "بحث بالكود أو الوصف..." : "Search by code or description..."}
                className="w-full pl-11 pr-4 py-2.5 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
            </div>

            {/* Filter buttons */}
            {[
              { key: "all" as const, label: isAr ? "الكل" : "All", count: allNeeds.length },
              { key: "out" as const, label: isAr ? "❌ نفذ" : "❌ Empty", count: outCount },
              { key: "low" as const, label: isAr ? "⚠️ منخفض" : "⚠️ Low", count: lowCount },
              { key: "instock" as const, label: isAr ? "🔥 مطلوب" : "🔥 High Demand", count: inStockCount },
            ].map(f => (
              <button key={f.key} onClick={() => { setNeedsFilter(f.key); setNeedsPage(1); }}
                className="px-3 py-2.5 rounded-2xl text-xs font-bold transition-all"
                style={needsFilter === f.key
                  ? { background: "linear-gradient(135deg, #0EA5E9, #6366F1)", color: "white" }
                  : { background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
                {f.label} ({f.count})
              </button>
            ))}

            {/* Select all */}
            <button onClick={selectAll}
              className="px-3 py-2.5 rounded-2xl text-xs font-bold transition-all"
              style={{ background: selectedIds.size === filteredNeeds.length && filteredNeeds.length > 0 ? "rgba(14,165,233,0.15)" : "rgba(255,255,255,0.04)", color: selectedIds.size === filteredNeeds.length && filteredNeeds.length > 0 ? "#38BDF8" : "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
              {selectedIds.size === filteredNeeds.length && filteredNeeds.length > 0 ? "☑" : "☐"} {isAr ? "الكل" : "All"}
            </button>
          </div>

          {/* Send button — floating if items selected */}
          {selectedIds.size > 0 && (
            <div className="sticky top-0 z-30 mb-4">
              <div className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "linear-gradient(135deg, rgba(14,165,233,0.12), rgba(99,102,241,0.12))", border: "1px solid rgba(14,165,233,0.25)", backdropFilter: "blur(12px)" }}>
                <div>
                  <p className="text-sm font-bold text-white">
                    {isAr ? `✅ ${selectedIds.size} صنف مختار` : `✅ ${selectedIds.size} items selected`}
                  </p>
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {isAr ? "جاهز للإرسال للمورد" : "Ready to send to supplier"}
                  </p>
                </div>
                <button onClick={openSendModal}
                  className="flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 4px 20px rgba(14,165,233,0.4)" }}>
                  <Send className="w-4 h-4" />
                  {isAr ? "أرسل الطلب" : "Send Request"}
                </button>
              </div>
            </div>
          )}

          {/* Items grid */}
          {needsLoading ? (
            <div className="text-center py-20" style={{ color: "rgba(255,255,255,0.3)" }}>{t("loading")}</div>
          ) : filteredNeeds.length === 0 ? (
            <div className="rounded-3xl border p-10 text-center" style={{ background: "rgba(52,211,153,0.03)", borderColor: "rgba(52,211,153,0.15)" }}>
              <p className="text-4xl mb-2 float-animation">{needsFilter === "instock" ? "📊" : "✅"}</p>
              <p className="font-bold" style={{ color: "#34D399" }}>
                {needsFilter === "instock"
                  ? (isAr ? "لا توجد أصناف مباعة حالياً" : "No high-demand items found")
                  : (isAr ? "المخزون جيد — لا حاجة لطلب شيء" : "Stock is good — nothing to order")}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {pagedNeeds.map(item => {
                  const isOut = item.quantity === 0;
                  const isSelected = selectedIds.has(item.id);
                  return (
                    <div key={item.id}
                      className="anim-card rounded-2xl border p-4 cursor-pointer gradient-border"
                      style={{
                        background: isSelected
                          ? (isOut ? "rgba(248,113,113,0.06)" : needsFilter === "instock" ? "rgba(52,211,153,0.06)" : "rgba(251,191,36,0.06)")
                          : "rgba(255,255,255,0.02)",
                        borderColor: isSelected
                          ? (isOut ? "rgba(248,113,113,0.3)" : needsFilter === "instock" ? "rgba(52,211,153,0.3)" : "rgba(251,191,36,0.3)")
                          : "rgba(255,255,255,0.06)",
                        boxShadow: isSelected ? `0 0 20px ${isOut ? "rgba(248,113,113,0.1)" : needsFilter === "instock" ? "rgba(52,211,153,0.1)" : "rgba(251,191,36,0.1)"}` : "none",
                      }}>
                      {/* Click area for selecting */}
                      <div onClick={() => toggle(item.id)}>
                        {/* Top row: checkbox + badge */}
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-black px-2 py-1 rounded-lg" style={{
                              background: isOut ? "rgba(248,113,113,0.15)" : needsFilter === "instock" ? "rgba(52,211,153,0.15)" : "rgba(251,191,36,0.15)",
                              color: isOut ? "#F87171" : needsFilter === "instock" ? "#34D399" : "#FBBF24",
                            }}>
                              {isOut ? (isAr ? "❌ نفذ" : "❌ EMPTY") : needsFilter === "instock" ? `✅ ${item.quantity} ${isAr ? "متوفر" : "in stock"}` : `⚠️ ${item.quantity} ${isAr ? "فقط" : "left"}`}
                            </span>
                            {item.totalSold > 0 && (
                              <span className="text-[10px] font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>
                                🔥 {item.totalSold} {isAr ? "مباع" : "sold"}
                              </span>
                            )}
                          </div>
                          <div className="w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all" style={{
                            borderColor: isSelected ? (isOut ? "#F87171" : needsFilter === "instock" ? "#34D399" : "#FBBF24") : "rgba(255,255,255,0.15)",
                            background: isSelected ? (isOut ? "#F87171" : needsFilter === "instock" ? "#34D399" : "#FBBF24") : "transparent",
                          }}>
                            {isSelected && <Check className="w-3 h-3 text-white" />}
                          </div>
                        </div>
                        {/* Part code */}
                        <p className="font-mono text-xs font-bold mb-1 truncate" style={{ color: "#38BDF8" }}>{item.partCode}</p>
                        {/* Description */}
                        <p className="text-xs text-white truncate mb-2">{item.description}</p>
                      </div>
                      {/* Bottom row: info + qty input */}
                      <div className="flex items-center justify-between mt-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] px-2 py-0.5 rounded" style={{ background: "rgba(99,102,241,0.1)", color: "#A78BFA" }}>
                            {item.glassType === "front" ? "🚗" : item.glassType === "rear" ? "🔙" : "📦"} {item.glassType}
                          </span>
                          {item.color && <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }}>{item.color}</span>}
                        </div>
                        {/* Qty input */}
                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <label className="text-[10px] font-bold" style={{ color: isSelected ? "#38BDF8" : "rgba(255,255,255,0.25)" }}>
                            {isAr ? "الكمية" : "QTY"}
                          </label>
                          <div className="flex items-center rounded-lg overflow-hidden" style={{ border: `1px solid ${isSelected ? "rgba(14,165,233,0.4)" : "rgba(255,255,255,0.1)"}` }}>
                            <button onClick={() => setQty(item.id, getQty(item) - 1)}
                              className="px-1.5 py-1 text-xs font-bold transition-colors"
                              style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)" }}>−</button>
                            <input type="number" min="1" value={getQty(item)}
                              onChange={e => setQty(item.id, parseInt(e.target.value) || 1)}
                              className="w-10 py-1 text-xs text-center font-bold text-white focus:outline-none"
                              style={{ background: "rgba(255,255,255,0.03)", border: "none", MozAppearance: "textfield", WebkitAppearance: "none" } as any} />
                            <button onClick={() => setQty(item.id, getQty(item) + 1)}
                              className="px-1.5 py-1 text-xs font-bold transition-colors"
                              style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)" }}>+</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalNeedsPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-6">
                  <button onClick={() => setNeedsPage(p => Math.max(1, p - 1))} disabled={needsPage === 1}
                    className="px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)", color: "white" }}>
                    {isAr ? "→ السابق" : "← Prev"}
                  </button>
                  <span className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {needsPage} / {totalNeedsPages} ({filteredNeeds.length} {isAr ? "صنف" : "items"})
                  </span>
                  <button onClick={() => setNeedsPage(p => Math.min(totalNeedsPages, p + 1))} disabled={needsPage === totalNeedsPages}
                    className="px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)", color: "white" }}>
                    {isAr ? "التالي ←" : "Next →"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ═══════ TAB: SENT ORDERS ═══════ */}
      {tab === "orders" && (
        <div>
          {ordersLoading ? (
            <div className="text-center py-20" style={{ color: "rgba(255,255,255,0.3)" }}>{t("loading")}</div>
          ) : orders.length === 0 ? (
            <div className="rounded-3xl border p-10 text-center" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
              <p className="text-4xl mb-2">📭</p>
              <p style={{ color: "rgba(255,255,255,0.3)" }}>{isAr ? "لم يتم إرسال أي طلبات بعد" : "No orders sent yet"}</p>
              <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.2)" }}>{isAr ? 'اذهب إلى "نحتاج طلب" واختر الأصناف' : 'Go to "We Need" tab to select items'}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map(po => {
                const st = STATUS[po.status] || STATUS.draft;
                return (
                  <div key={po.id} className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
                    {/* Order header */}
                    <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg" style={{ background: st.bg }}>{st.icon}</div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm" style={{ color: "#38BDF8" }}>{po.number}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>
                              {isAr ? st.labelAr : st.label}
                            </span>
                          </div>
                          <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
                            {isAr ? "إلى" : "To"}: <span className="text-white font-medium">{po.supplier.name}</span> · {new Date(po.orderDate).toLocaleDateString(isAr ? "ar" : "en", { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-3 py-1.5 rounded-xl" style={{ background: "rgba(167,139,250,0.1)", color: "#A78BFA" }}>
                          {po.items.length} {isAr ? "صنف" : "items"}
                        </span>
                        {po.status === "draft" && (
                          <>
                            <button onClick={() => updateOrderStatus(po, "ordered")} className="px-3 py-1.5 rounded-xl text-xs font-bold" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>
                              {isAr ? "📤 تم الإرسال" : "📤 Mark Sent"}
                            </button>
                            <button onClick={() => updateOrderStatus(po, "cancelled")} className="px-3 py-1.5 rounded-xl text-xs font-bold" style={{ background: "rgba(248,113,113,0.1)", color: "#F87171" }}>
                              {isAr ? "إلغاء" : "Cancel"}
                            </button>
                          </>
                        )}
                        {po.status === "ordered" && (
                          <button onClick={() => updateOrderStatus(po, "received")} className="px-3 py-1.5 rounded-xl text-xs font-bold" style={{ background: "rgba(52,211,153,0.1)", color: "#34D399" }}>
                            {isAr ? "✅ تم الاستلام" : "✅ Received"}
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Items list */}
                    <div className="px-6 py-3">
                      <div className="flex flex-wrap gap-2">
                        {po.items.slice(0, 8).map((item: any) => (
                          <span key={item.id} className="text-[10px] px-2 py-1 rounded-lg font-mono" style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.5)" }}>
                            {item.glassItem?.partCode || "—"} ×{item.quantity}
                          </span>
                        ))}
                        {po.items.length > 8 && (
                          <span className="text-[10px] px-2 py-1 rounded-lg" style={{ background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.3)" }}>
                            +{po.items.length - 8} {isAr ? "أخرى" : "more"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══════ SEND REQUEST MODAL ═══════ */}
      {sendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.85)" }}>
          <div className="w-full max-w-2xl rounded-3xl border relative max-h-[90vh] overflow-y-auto" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            {/* Modal header */}
            <div className="sticky top-0 z-10 px-8 py-6 border-b" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.06)" }}>
              <button onClick={() => setSendModal(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
              <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                <Send className="w-5 h-5" style={{ color: "#38BDF8" }} />
                {isAr ? "إرسال طلب للمورد" : "Send Request to Supplier"}
              </h2>
              <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                {isAr ? `${selectedItems.length} صنف — أرسلها عبر واتساب أو إيميل أو انسخها` : `${selectedItems.length} items — send via WhatsApp, Email, or copy`}
              </p>
            </div>

            <div className="p-8 space-y-5">
              {/* Supplier selection */}
              <div>
                <label className="block text-xs font-bold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{isAr ? "أرسل إلى" : "Send to"}</label>
                <select value={sendTo} onChange={e => setSendTo(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id} style={{ background: "#0A0F1E" }}>
                      {s.name} {s.phone ? `(${s.phone})` : ""} {s.email ? `— ${s.email}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-bold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{isAr ? "ملاحظة إضافية" : "Additional note"}</label>
                <input value={sendNote} onChange={e => setSendNote(e.target.value)}
                  placeholder={isAr ? "مثل: نحتاجهم قبل نهاية الشهر..." : "e.g. Need these before end of month..."}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              </div>

              {/* Message preview */}
              <div>
                <label className="block text-xs font-bold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{isAr ? "معاينة الرسالة" : "Message Preview"}</label>
                <pre className="rounded-2xl p-4 text-xs whitespace-pre-wrap font-mono max-h-64 overflow-y-auto" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.6)", lineHeight: "1.6" }}>
                  {buildMessage()}
                </pre>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button onClick={sendWhatsApp}
                  className="flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white"
                  style={{ background: "#25D366" }}>
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </button>
                <button onClick={sendEmail}
                  className="flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white"
                  style={{ background: "#EA4335" }}>
                  <Mail className="w-4 h-4" /> Email
                </button>
                <button onClick={copyMessage}
                  className="flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold"
                  style={{ background: "rgba(255,255,255,0.05)", color: copied ? "#34D399" : "rgba(255,255,255,0.6)" }}>
                  {copied ? <><Check className="w-4 h-4" /> {isAr ? "تم النسخ!" : "Copied!"}</> : <><Copy className="w-4 h-4" /> {isAr ? "نسخ" : "Copy"}</>}
                </button>
                <button onClick={saveOrder} disabled={sending}
                  className="btn-animated flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
                  <Package className="w-4 h-4" /> {sending ? "..." : (isAr ? "حفظ كطلب" : "Save Order")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receive modal */}
      {receiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.85)" }}>
          <div className="w-full max-w-md rounded-3xl p-8 border" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-2">
              {isAr ? `استلام ${receiveModal.number}؟` : `Receive ${receiveModal.number}?`}
            </h2>
            <p className="text-sm mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>
              {isAr ? "سيتم إضافة الكميات للمخزون:" : "These quantities will be added to stock:"}
            </p>
            <div className="space-y-2 max-h-60 overflow-y-auto mb-6">
              {receiveModal.items.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                  <div className="flex-1 min-w-0 mr-3">
                    <p className="text-xs font-bold text-white truncate">{item.glassItem?.description || "—"}</p>
                    <p className="text-[10px] font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>{item.glassItem?.partCode}</p>
                  </div>
                  <span className="text-sm font-black px-3 py-1 rounded-lg" style={{ background: "rgba(52,211,153,0.15)", color: "#34D399" }}>+{item.quantity}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setReceiveModal(null)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>{t("cancel")}</button>
              <button onClick={confirmReceive} className="flex-1 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #059669, #34D399)" }}>
                {isAr ? "✅ تأكيد الاستلام" : "✅ Confirm Received"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
