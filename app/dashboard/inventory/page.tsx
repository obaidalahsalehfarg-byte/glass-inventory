"use client";
import { useEffect, useState, useRef } from "react";
import { Search, ChevronLeft, ChevronRight, TrendingUp, Edit3, Trash2, X, QrCode, Car } from "lucide-react";
import { useI18n } from "../../lib/i18n";

export default function InventoryPage() {
  const { t, lang } = useI18n();
  const ar = lang === "ar";

  const POSITION_GROUPS: { label: string; labelEn: string; codes: string; positions: string[] }[] = [
    {
      label: "زجاج أمامي", labelEn: "Front Windshield", codes: "FW",
      positions: ["windshield"],
    },
    {
      label: "زجاج خلفي", labelEn: "Rear Windshield", codes: "RW",
      positions: ["rear"],
    },
    {
      label: "زجاج باب", labelEn: "Door Glass", codes: "FD · RD · LFD",
      positions: ["front_left", "front_right", "rear_left", "rear_right", "rear_vent_left", "rear_vent_right"],
    },
    {
      label: "طاقة", labelEn: "Vent / Quarter", codes: "FV · SW · RQ",
      positions: ["front_vent_left", "front_vent_right", "rear_side_left", "rear_side_right", "rear_quarter_left", "rear_quarter_right"],
    },
    {
      label: "فتحة سقف", labelEn: "Sunroof / Roof", codes: "Roof",
      positions: ["roof", "sunroof"],
    },
    {
      label: "سحبات", labelEn: "Sliding Windows", codes: "SL · SR",
      positions: ["sliding_left", "sliding_right", "sl", "sr"],
    },
  ];

  const POSITION_FULL: Record<string, string> = {
    windshield:         ar ? "زجاج أمامي"  : "Front Windshield",
    rear:               ar ? "زجاج خلفي"   : "Rear Windshield",
    front_left:         ar ? "زجاج باب"    : "Door Glass",
    front_right:        ar ? "زجاج باب"    : "Door Glass",
    rear_left:          ar ? "زجاج باب"    : "Door Glass",
    rear_right:         ar ? "زجاج باب"    : "Door Glass",
    rear_vent_left:     ar ? "طاقة خلفية"  : "Rear Vent",
    rear_vent_right:    ar ? "طاقة خلفية"  : "Rear Vent",
    front_vent_left:    ar ? "طاقة"        : "Vent / Quarter",
    front_vent_right:   ar ? "طاقة"        : "Vent / Quarter",
    rear_side_left:     ar ? "طاقة"        : "Vent / Quarter",
    rear_side_right:    ar ? "طاقة"        : "Vent / Quarter",
    rear_quarter_left:  ar ? "طاقة"        : "Vent / Quarter",
    rear_quarter_right: ar ? "طاقة"        : "Vent / Quarter",
    roof:               ar ? "فتحة سقف"   : "Sunroof / Roof",
    sunroof:            ar ? "فتحة سقف"   : "Sunroof / Roof",
    sliding_left:       ar ? "سحبات"      : "Sliding Windows",
    sliding_right:      ar ? "سحبات"      : "Sliding Windows",
    sl:                 ar ? "سحبات"      : "Sliding Windows",
    sr:                 ar ? "سحبات"      : "Sliding Windows",
  };

  const [glassPositions, setGlassPositions] = useState<string[]>([]);
  const [position, setPosition] = useState("");

  useEffect(() => {
    fetch("/api/inventory?distinctPositions=true")
      .then(r => r.json())
      .then(d => setGlassPositions(d.positions || []))
      .catch(() => {});
  }, []);
  const SORT_OPTIONS = [
    { value: "description", label: ar ? "أ → ي" : "A → Z" },
    { value: "sales",       label: ar ? "🏆 الأكثر مبيعاً"  : "🏆 Top Sellers" },
    { value: "outofstock",  label: ar ? "❌ نفذ المخزون"     : "❌ Out of Stock" },
    { value: "lowstock",    label: ar ? "⚠️ مخزون منخفض"    : "⚠️ Low Stock" },
  ];
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("description");
  const [vehicle, setVehicle] = useState("");
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteItem, setDeleteItem] = useState<any>(null);
  const [barcodeItem, setBarcodeItem] = useState<any>(null);
  const [barcodeData, setBarcodeData] = useState<any>(null);
  const [scanMode, setScanMode] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ q, type, page: String(page), sort });
    if (vehicle) params.set("vehicle", vehicle);
    if (position) params.set("position", position);
    try {
      const res = await fetch(`/api/inventory?${params}`);
      const data = await res.json();
      setItems(data.items); setTotal(data.total); setPages(data.pages);
    } catch {}
    setLoading(false);
  }

  useEffect(() => { load(); }, [q, type, page, sort, vehicle, position]);

  // Barcode scan handler
  const handleScan = async (barcode: string) => {
    if (!barcode.trim()) return;
    const res = await fetch(`/api/inventory?barcode=${encodeURIComponent(barcode.trim())}`);
    let data; try { data = await res.json(); } catch { alert("Scan failed"); return; }
    if (data.items?.length > 0) {
      setItems(data.items); setTotal(1); setPages(1);
      setScanMode(false);
    } else {
      alert("No item found with this barcode");
    }
  };

  // Edit handler
  const saveEdit = async () => {
    if (!editItem) return;
    await fetch(`/api/inventory/${editItem.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editItem),
    });
    setEditItem(null); load();
  };

  // Delete handler
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async (force = false) => {
    if (!deleteItem) return;
    setDeleting(true);
    setDeleteError("");
    const url = force
      ? `/api/inventory/${deleteItem.id}?force=true`
      : `/api/inventory/${deleteItem.id}`;
    const res = await fetch(url, { method: "DELETE" });
    if (!res.ok) {
      try { const e = await res.json(); setDeleteError(e.error || "Delete failed"); }
      catch { setDeleteError("Delete failed"); }
      setDeleting(false);
      return;
    }
    setDeleteItem(null);
    setDeleteError("");
    setDeleting(false);
    load();
  };

  // Generate barcode
  const showBarcode = async (item: any) => {
    setBarcodeItem(item);
    const res = await fetch(`/api/inventory/${item.id}/barcode`);
    try { setBarcodeData(await res.json()); } catch {}
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{t("items_total", { count: total })}</p>
          <h1 className="text-2xl font-extrabold text-white">{t("inventory_title")}</h1>
        </div>
        <button onClick={() => { setScanMode(true); setTimeout(() => scanRef.current?.focus(), 100); }}
          className="btn-animated flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold" style={{ background: "rgba(14,165,233,0.15)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" }}>
          <QrCode className="w-4 h-4" /> {t("scan_barcode")}
        </button>
      </div>

      {/* Scan mode */}
      {scanMode && (
        <div className="mb-6 rounded-2xl p-4 border" style={{ background: "rgba(14,165,233,0.05)", borderColor: "rgba(14,165,233,0.2)" }}>
          <div className="flex items-center gap-3">
            <QrCode className="w-5 h-5" style={{ color: "#38BDF8" }} />
            <input ref={scanRef} type="text" placeholder="Scan or type barcode..."
              onKeyDown={e => { if (e.key === "Enter") handleScan((e.target as HTMLInputElement).value); }}
              className="flex-1 px-4 py-3 rounded-xl text-sm text-white focus:outline-none"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(14,165,233,0.3)" }} />
            <button onClick={() => { setScanMode(false); load(); }} className="text-xs font-bold px-3 py-2 rounded-xl" style={{ color: "rgba(255,255,255,0.4)" }}>{t("cancel")}</button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
            <input type="text" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder={t("search_parts")}
              className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
          </div>
          {/* Vehicle search */}
          <div className="relative">
            <Car className="absolute left-3 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
            <input type="text" value={vehicle} onChange={e => { setVehicle(e.target.value); setPage(1); }} placeholder="Vehicle..."
              className="pl-9 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none w-40"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => { setPosition(""); setPage(1); }}
              className="px-4 py-3 rounded-2xl text-xs font-bold transition-all"
              style={position === "" ? { background: "linear-gradient(135deg, #0EA5E9, #6366F1)", color: "white" } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.08)" }}>
              {lang === "ar" ? "الكل" : "All"}
            </button>
            {POSITION_GROUPS.map(group => {
              const val = group.positions.join(",");
              const active = position === val;
              return (
                <button key={val} onClick={() => { setPosition(val); setPage(1); }}
                  className="px-4 py-3 rounded-2xl text-xs font-bold transition-all flex flex-col items-center leading-tight"
                  style={active ? { background: "linear-gradient(135deg, #0EA5E9, #6366F1)", color: "white" } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <span>{ar ? group.label : group.labelEn}</span>
                  <span style={{ fontSize: "8px", opacity: 0.5, fontWeight: 600, letterSpacing: "0.04em", marginTop: "2px" }}>{group.codes}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <TrendingUp className="w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.3)" }}>{t("sort")}</span>
          {SORT_OPTIONS.map(s => (
            <button key={s.value} onClick={() => { setSort(s.value); setPage(1); }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
              style={sort === s.value ? { background: "rgba(14,165,233,0.2)", color: "#38BDF8", border: "1px solid rgba(14,165,233,0.3)" } : { background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.06)" }}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-3xl border overflow-hidden" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                {["#", t("part_code"), t("description"), t("type"), t("color"), t("stock_cost"), t("qty"), lang === "ar" ? "مباع" : "Sold", t("location"), t("vehicle"), t("actions")].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide whitespace-nowrap" style={{ color: "rgba(255,255,255,0.25)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-48 h-4 skeleton" />
                    <div className="w-40 h-4 skeleton" />
                    <div className="w-44 h-4 skeleton" />
                    <div className="w-36 h-4 skeleton" />
                  </div>
                </td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={11} className="text-center py-16">
                  <p className="text-4xl mb-3 float-animation">📦</p>
                  <p className="font-bold" style={{ color: "rgba(255,255,255,0.25)" }}>{t("no_items_found")}</p>
                </td></tr>
              ) : items.map((item, idx) => (
                <tr key={item.id} className="anim-row border-t" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <td className="px-3 py-3 text-xs font-bold" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {sort === "sales" && item.totalSold > 0 && idx < 3 ? ["🥇","🥈","🥉"][idx] : idx + 1 + (page - 1) * 50}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs font-bold" style={{ color: "#38BDF8" }}>{item.partCode}</td>
                  <td className="px-3 py-3 font-medium text-white max-w-[160px] truncate">{item.description}</td>
                  <td className="px-3 py-3">
                    <span className="px-2 py-1 rounded-lg text-xs font-semibold" style={{ background: "rgba(99,102,241,0.15)", color: "#A78BFA" }}>{POSITION_FULL[item.glassType] || item.glassType}</span>
                  </td>
                  <td className="px-3 py-3 text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>{item.color || "—"}</td>
                  <td className="px-3 py-3 font-bold" style={{ color: "#34D399" }}>${item.totalCost.toFixed(2)}</td>
                  <td className="px-3 py-3">
                    <span className={`font-bold text-sm ${item.quantity === 0 ? "text-red-400" : item.quantity <= (item.lowStockThreshold || 3) ? "text-amber-400" : "text-white"}`}>
                      {item.quantity === 0 ? "❌ 0" : item.quantity}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {item.totalSold > 0
                      ? <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(56,189,248,0.1)", color: "#38BDF8" }}>{item.totalSold}</span>
                      : <span style={{ color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>—</span>}
                  </td>
                  <td className="px-3 py-3 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{item.location || "—"}</td>
                  <td className="px-3 py-3 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
                    {item.vehicleGlass?.length > 0 ? item.vehicleGlass.map((vg: any) => `${vg.vehicle.make} ${vg.vehicle.model}`).join(", ") : "—"}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => showBarcode(item)} className="p-1.5 rounded-lg" style={{ background: "rgba(255,255,255,0.05)" }} title="Barcode">
                        <QrCode className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.4)" }} />
                      </button>
                      <button onClick={() => setEditItem({ ...item })} className="p-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.1)" }} title="Edit">
                        <Edit3 className="w-3.5 h-3.5" style={{ color: "#38BDF8" }} />
                      </button>
                      <button onClick={() => setDeleteItem(item)} className="p-1.5 rounded-lg" style={{ background: "rgba(248,113,113,0.1)" }} title="Delete">
                        <Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>{t("page_of", { page, pages })} · {total} {t("items")}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-2 rounded-xl transition disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)" }}>
                <ChevronLeft className="w-4 h-4 text-white" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-2 rounded-xl transition disabled:opacity-30" style={{ background: "rgba(255,255,255,0.05)" }}>
                <ChevronRight className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-lg rounded-3xl p-8 border relative max-h-[90vh] overflow-y-auto modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setEditItem(null)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">{t("edit_glass")}</h2>
            <div className="space-y-4">
              {[
                { label: "Part Code", key: "partCode" },
                { label: "Description", key: "description" },
                { label: "Ref Code", key: "refCode" },
                { label: "Dimensions", key: "dimensions" },
                { label: "Color", key: "color" },
                { label: "Location", key: "location" },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                  <input value={editItem[f.key] || ""} onChange={e => setEditItem({ ...editItem, [f.key]: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              ))}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Cost Price</label>
                  <input type="number" step="0.01" value={editItem.costPrice} onChange={e => setEditItem({ ...editItem, costPrice: parseFloat(e.target.value) || 0, totalCost: (parseFloat(e.target.value) || 0) + 4.5 })}
                    className="w-full px-3 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Quantity</label>
                  <input type="number" value={editItem.quantity} onChange={e => setEditItem({ ...editItem, quantity: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Low Stock Alert</label>
                  <input type="number" value={editItem.lowStockThreshold} onChange={e => setEditItem({ ...editItem, lowStockThreshold: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Type</label>
                <select value={editItem.glassType} onChange={e => setEditItem({ ...editItem, glassType: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  {POSITION_GROUPS.map(g => (
                    <option key={g.positions[0]} value={g.positions[0]} style={{ background: "#0A0F1E" }}>
                      {g.label} — {g.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <button onClick={saveEdit} className="w-full py-3 rounded-2xl font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                {t("save_changes")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-8 border modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <h2 className="text-xl font-extrabold text-white mb-2">{t("delete_item")}</h2>
            <p className="text-sm mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>"{deleteItem.description}" ({deleteItem.partCode}) will be permanently removed.</p>

            {deleteError && (
              <div className="mb-4 p-3 rounded-2xl" style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)" }}>
                <p className="text-xs text-red-400 font-bold mb-2">⚠️ {deleteError}</p>
                <button onClick={() => confirmDelete(true)} disabled={deleting}
                  className="w-full py-2 rounded-xl text-xs font-bold text-white"
                  style={{ background: "rgba(220,38,38,0.8)" }}>
                  {deleting ? "Deleting..." : "🗑️ Force Delete (remove all links)"}
                </button>
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => { setDeleteItem(null); setDeleteError(""); }} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>{t("cancel")}</button>
              <button onClick={() => confirmDelete(false)} disabled={deleting} className="flex-1 py-3 rounded-2xl text-sm font-bold text-white disabled:opacity-50" style={{ background: "#EF4444" }}>
                {deleting ? "Deleting..." : t("delete")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Modal */}
      {barcodeItem && barcodeData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-8 border text-center modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => { setBarcodeItem(null); setBarcodeData(null); }} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-lg font-extrabold text-white mb-2">{barcodeItem.description}</h2>
            <p className="text-xs mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>{barcodeItem.partCode}</p>
            {barcodeData.qrCode && <img src={barcodeData.qrCode} alt="QR Code" className="mx-auto mb-3 rounded-xl" style={{ width: 200, height: 200 }} />}
            <p className="font-mono text-sm font-bold mb-4" style={{ color: "#38BDF8" }}>{barcodeData.barcode}</p>
            <button onClick={() => window.print()} className="px-6 py-2 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
              🖨️ Print Label
            </button>
            <button onClick={() => { setBarcodeItem(null); setBarcodeData(null); }} className="block w-full mt-3 py-2 text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>{t("close")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
