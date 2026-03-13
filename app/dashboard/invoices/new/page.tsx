"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Trash2, X, Percent } from "lucide-react";
import { useI18n } from "../../../lib/i18n";

export default function NewInvoicePage() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({ currency: "USD" });
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stockError, setStockError] = useState<string[]>([]);
  const [paidAmount, setPaidAmount] = useState<string>("");
  const [paymentType, setPaymentType] = useState<"cash" | "online">("cash");
  const [installments, setInstallments] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", address: "" });
  const [discountType, setDiscountType] = useState<string>("");
  const [discountValue, setDiscountValue] = useState(0);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleResults, setVehicleResults] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-customer-search]")) setShowCustomerDropdown(false);
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  useEffect(() => {
    fetch("/api/customers").then(r => r.json()).then(setCustomers);
    fetch("/api/settings").then(r => r.json()).then(s => { setSettings(s); }).catch(() => {});
    fetch("/api/auth").then(r => r.json()).then(d => setIsAdmin(!!d.user));
  }, []);

  useEffect(() => {
    if (!vehicleSearch.trim() || selectedVehicle) { if (!vehicleSearch.trim()) setVehicleResults([]); return; }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/vehicles?q=${encodeURIComponent(vehicleSearch)}`);
      try { setVehicleResults(await res.json()); } catch { setVehicleResults([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [vehicleSearch, selectedVehicle]);

  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await fetch(`/api/inventory?q=${encodeURIComponent(search)}&limit=10`);
      try { const data = await res.json(); setSearchResults(data.items || []); } catch { setSearchResults([]); }
      setSearching(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const addItem = (glass: any) => {
    const exists = items.find(i => i.glassItemId === glass.id);
    if (exists) {
      setItems(items.map(i => i.glassItemId === glass.id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setItems([...items, { glassItemId: glass.id, glass, quantity: 1, salePrice: glass.totalCost, discountPct: 0 }]);
    }
    setSearch(""); setSearchResults([]);
  };

  const updateItem = (id: string, field: string, val: any) => {
    setItems(items.map(i => i.glassItemId === id ? { ...i, [field]: parseFloat(val) || val } : i));
  };

  const removeItem = (id: string) => setItems(items.filter(i => i.glassItemId !== id));

  const subtotal = items.reduce((s, i) => s + i.salePrice * i.quantity * (1 - (i.discountPct || 0) / 100), 0);
  const afterDiscount = discountType === "percent" ? subtotal * (1 - discountValue / 100) : discountType === "fixed" ? subtotal - discountValue : subtotal;
  const total = afterDiscount;
  const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";

  const addCustomer = async () => {
    const res = await fetch("/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newCustomer) });
    if (!res.ok) { alert("Failed to add customer"); return; }
    const c = await res.json();
    setCustomers([...customers, c]);
    setCustomerId(c.id);
    setCustomerSearch(c.name);
    setShowNewCustomer(false);
    setNewCustomer({ name: "", phone: "", address: "" });
  };

  const save = async () => {
    if (!customerId || items.length === 0) return;
    setSaving(true);
    setStockError([]);
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId, date, notes,
        items: items.map(i => ({ glassItemId: i.glassItemId, quantity: i.quantity, salePrice: i.salePrice, discountPct: i.discountPct || 0 })),
        paidAmount: paymentType === "cash" && !installments ? total : (parseFloat(paidAmount) || 0),
        paymentType,
        discountType: discountType || null, discountValue, taxRate: 0,
        currency: settings.currency,
      }),
    });
    if (!res.ok) {
      try { const err = await res.json(); if (err.items) setStockError(err.items); else setStockError([err.error || "Something went wrong"]); }
      catch { setStockError(["Something went wrong"]); }
      setSaving(false);
      return;
    }
    let inv; try { inv = await res.json(); } catch { setStockError(["Failed to parse response"]); setSaving(false); return; }
    const hasPhone = inv.customer?.phone;
    // cash (no installments) → auto send PDF
    // cash (installments) → go to invoice page, user records payments manually
    // online → go to invoice page, user clicks "Send Payment Link"
    let waParam = "";
    if (hasPhone && paymentType === "cash" && !installments) {
      waParam = "?wa=pdf";
    }
    router.push(`/dashboard/invoices/${inv.id}${waParam}`);
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="mb-8">
        <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{t("create_new")}</p>
        <h1 className="text-2xl font-extrabold text-white">{t("new_invoice_title")}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left — form */}
        <div className="lg:col-span-2 space-y-5">
          {/* Customer + Date */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">{t("invoice_details")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{t("customer")} *</label>
                <div className="flex gap-2">
                  <div className="flex-1 relative" data-customer-search>
                    <Search className="absolute left-3 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={e => {
                        setCustomerSearch(e.target.value);
                        setShowCustomerDropdown(true);
                        if (customerId) { setCustomerId(""); }
                      }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      placeholder={t("select_customer")}
                      className="w-full pl-10 pr-8 py-3 rounded-2xl text-sm text-white focus:outline-none"
                      style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${customerId ? "rgba(14,165,233,0.4)" : "rgba(255,255,255,0.08)"}` }}
                    />
                    {customerId && (
                      <button onClick={() => { setCustomerId(""); setCustomerSearch(""); }} className="absolute right-3 top-3.5" style={{ color: "rgba(255,255,255,0.3)" }}>
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {showCustomerDropdown && !customerId && (() => {
                      const filtered = customers.filter(c =>
                        c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
                        (c.phone && c.phone.includes(customerSearch))
                      );
                      return filtered.length > 0 ? (
                        <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-30" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", maxHeight: "200px", overflowY: "auto" }}>
                          {filtered.map(c => (
                            <button key={c.id} onClick={() => { setCustomerId(c.id); setCustomerSearch(c.name); setShowCustomerDropdown(false); }}
                              className="w-full text-left px-4 py-3 border-b transition hover:bg-white/5"
                              style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                              <p className="text-sm font-bold text-white">{c.name}</p>
                              {c.phone && <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{c.phone}</p>}
                            </button>
                          ))}
                        </div>
                      ) : customerSearch.trim() ? (
                        <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-30" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)" }}>
                          <div className="px-4 py-3 text-center">
                            <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{t("no_items_added")}</p>
                          </div>
                        </div>
                      ) : null;
                    })()}
                  </div>
                  <button onClick={() => setShowNewCustomer(true)} className="px-4 py-3 rounded-2xl" style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}>
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{t("date")}</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{t("notes")}</label>
              <input type="text" value={notes} onChange={e => setNotes(e.target.value)} placeholder={t("notes") + "..."}
                className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
            </div>
          </div>

          {/* Vehicle Lookup */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(14,165,233,0.02)", borderColor: "rgba(14,165,233,0.1)" }}>
            <h2 className="font-bold text-white mb-3">{t("find_by_vehicle")}</h2>
            <p className="text-xs mb-4" style={{ color: "rgba(255,255,255,0.35)" }}>{t("type_car_name")}</p>
            <div className="relative mb-3">
              <input type="text" value={vehicleSearch} onChange={e => { setVehicleSearch(e.target.value); setSelectedVehicle(null); }} placeholder={t("eg_car")}
                className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(14,165,233,0.2)" }} />
              {vehicleResults.length > 0 && !selectedVehicle && (
                <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-20" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", maxHeight: "200px", overflowY: "auto" }}>
                  {vehicleResults.map((v: any) => (
                    <button key={v.id} onClick={() => { setSelectedVehicle(v); setVehicleSearch(`${v.make} ${v.model}`); }} className="w-full text-left px-4 py-3 border-b hover:bg-white/5 flex items-center justify-between" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                      <div>
                        <p className="text-sm font-bold text-white">{v.make} {v.model}</p>
                        <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{v.yearFrom}{v.yearTo ? `–${v.yearTo}` : "+"} {v.bodyStyle ? `· ${v.bodyStyle}` : ""}</p>
                      </div>
                      <span className="text-xs font-bold px-2 py-1 rounded-lg" style={{ background: "rgba(52,211,153,0.1)", color: "#34D399" }}>{v.glass?.length || 0} {t("glass_count")}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedVehicle && selectedVehicle.glass?.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                {selectedVehicle.glass.map((vg: any) => {
                  const g = vg.glassItem;
                  const alreadyAdded = items.some((i: any) => i.glassItemId === g.id);
                  return (
                    <button key={vg.id} onClick={() => !alreadyAdded && addItem(g)} disabled={alreadyAdded || g.quantity === 0}
                      className="text-left p-3 rounded-2xl border transition-all disabled:opacity-40"
                      style={{ background: alreadyAdded ? "rgba(52,211,153,0.05)" : "rgba(255,255,255,0.02)", borderColor: alreadyAdded ? "rgba(52,211,153,0.2)" : "rgba(255,255,255,0.06)" }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}>{vg.position || g.glassType}</span>
                        <span className={`text-xs font-bold ${g.quantity === 0 ? "text-red-400" : "text-emerald-400"}`}>{g.quantity === 0 ? "❌" : `${t("qty")}: ${g.quantity}`}</span>
                      </div>
                      <p className="text-xs font-mono font-bold" style={{ color: "#38BDF8" }}>{g.partCode}</p>
                      <p className="text-xs text-white truncate">{g.description}</p>
                      <p className="text-[10px] mt-1" style={{ color: "#34D399" }}>${g.totalCost.toFixed(2)} {alreadyAdded ? t("added") : ""}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Glass search */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">{t("add_glass_items")}</h2>
            <div className="relative mb-4">
              <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={t("search_by_part")}
                className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              {searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-20" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", maxHeight: "280px", overflowY: "auto" }}>
                  {searchResults.map(g => (
                    <button key={g.id} onClick={() => addItem(g)} className="w-full text-left px-4 py-3 border-b transition hover:bg-white/5"
                      style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-white">{g.description}</p>
                          <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{g.partCode} · {g.dimensions} · {g.color}</p>
                        </div>
                        <div className="text-right ml-4 flex-shrink-0">
                          <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{sym}{g.totalCost.toFixed(2)}</p>
                          <p className="text-xs font-bold" style={{ color: g.quantity === 0 ? "#F87171" : g.quantity <= 3 ? "#FBBF24" : "rgba(255,255,255,0.3)" }}>
                            {g.quantity === 0 ? t("out_of_stock") : `${t("qty")}: ${g.quantity}`}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {items.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed rounded-2xl" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <p style={{ color: "rgba(255,255,255,0.2)" }}>{t("search_add_above")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map(item => (
                  <div key={item.glassItemId} className="rounded-2xl p-4 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-sm truncate">{item.glass.description}</p>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{item.glass.partCode} · {item.glass.color}</p>
                      </div>
                      <button onClick={() => removeItem(item.glassItemId)} style={{ color: "rgba(255,255,255,0.3)" }}><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="grid grid-cols-4 gap-3 mt-3">
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{t("qty")}</label>
                        <input type="number" min="1" value={item.quantity} onChange={e => updateItem(item.glassItemId, "quantity", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white focus:outline-none text-center font-bold"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{t("sell_price")} ({sym})</label>
                        <input type="number" step="0.01" value={item.salePrice} onChange={e => updateItem(item.glassItemId, "salePrice", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white focus:outline-none font-bold"
                          style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${item.salePrice < item.glass.totalCost ? "rgba(248,113,113,0.5)" : "rgba(14,165,233,0.3)"}`, color: item.salePrice < item.glass.totalCost ? "#F87171" : "#38BDF8" }} />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{t("disc")}</label>
                        <input type="number" min="0" max="100" value={item.discountPct || 0} onChange={e => updateItem(item.glassItemId, "discountPct", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white focus:outline-none text-center font-bold"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.3)" }} />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>{t("subtotal")}</label>
                        <div className="px-3 py-2 rounded-xl text-sm font-extrabold" style={{ background: "rgba(52,211,153,0.08)", color: "#34D399" }}>
                          {sym}{(item.salePrice * item.quantity * (1 - (item.discountPct || 0) / 100)).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right — Summary */}
        <div>
          <div className="rounded-3xl p-6 border sticky top-6" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">{t("summary")}</h2>
            <div className="space-y-3 mb-6">
              {items.map(i => (
                <div key={i.glassItemId} className="flex justify-between text-sm">
                  <span className="text-white truncate flex-1 mr-2">{i.glass.description}</span>
                  <span style={{ color: "#34D399" }} className="font-bold flex-shrink-0">{sym}{(i.salePrice * i.quantity * (1 - (i.discountPct || 0) / 100)).toFixed(2)}</span>
                </div>
              ))}
              {items.length === 0 && <p className="text-xs text-center py-4" style={{ color: "rgba(255,255,255,0.2)" }}>{t("no_items_added")}</p>}
            </div>

            <div className="border-t pt-4 mb-4 space-y-3" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              <div className="flex justify-between text-sm"><span style={{ color: "rgba(255,255,255,0.4)" }}>{t("subtotal")}</span><span className="font-bold text-white">{sym}{subtotal.toFixed(2)}</span></div>

              {/* Invoice discount */}
              <div className="rounded-2xl p-3" style={{ background: "rgba(251,191,36,0.05)", border: "1px solid rgba(251,191,36,0.1)" }}>
                <label className="block text-xs font-bold uppercase mb-2" style={{ color: "#FBBF24" }}><Percent className="w-3 h-3 inline mr-1" />{t("discount")}</label>
                <div className="flex gap-2 mb-2">
                  {[{ v: "", l: t("none") }, { v: "percent", l: "%" }, { v: "fixed", l: sym }].map(o => (
                    <button key={o.v} onClick={() => setDiscountType(o.v)} className="flex-1 py-1.5 rounded-lg text-xs font-bold"
                      style={discountType === o.v ? { background: "rgba(251,191,36,0.2)", color: "#FBBF24" } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>
                      {o.l}
                    </button>
                  ))}
                </div>
                {discountType && (
                  <input type="number" min="0" value={discountValue} onChange={e => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl text-sm text-white font-bold focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.2)" }} />
                )}
              </div>

              <div className="flex justify-between items-center pt-2 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                <span className="font-bold text-white text-lg">{t("total")}</span>
                <span className="text-2xl font-extrabold" style={{ color: "#34D399" }}>{sym}{total.toFixed(2)}</span>
              </div>

              {/* Profit summary — admin only */}
              {isAdmin && items.length > 0 && (() => {
                const totalCost = items.reduce((s, i) => s + i.glass.totalCost * i.quantity, 0);
                const totalProfit = total - totalCost;
                const profitPct = totalCost > 0 ? (totalProfit / totalCost * 100) : 0;
                return (
                  <div className="rounded-xl p-3" style={{ background: totalProfit >= 0 ? "rgba(52,211,153,0.06)" : "rgba(248,113,113,0.06)", border: `1px solid ${totalProfit >= 0 ? "rgba(52,211,153,0.15)" : "rgba(248,113,113,0.15)"}` }}>
                    <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>{t("admin_view")}</p>
                    <div className="flex justify-between items-center text-xs mb-1">
                      <span style={{ color: "rgba(255,255,255,0.35)" }}>{t("your_cost")}</span>
                      <span className="font-bold" style={{ color: "rgba(255,255,255,0.5)" }}>{sym}{totalCost.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span style={{ color: totalProfit >= 0 ? "#34D399" : "#F87171" }}>{t("profit")}</span>
                      <span className="font-extrabold" style={{ color: totalProfit >= 0 ? "#34D399" : "#F87171" }}>
                        {totalProfit >= 0 ? "+" : ""}{sym}{totalProfit.toFixed(2)} ({profitPct.toFixed(0)}%)
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Payment Method */}
              <div className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <label className="block text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "rgba(255,255,255,0.4)" }}>Payment Method</label>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <button type="button" onClick={() => { setPaymentType("cash"); setInstallments(false); setPaidAmount(total.toFixed(2)); }}
                    className="py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                    style={{
                      background: paymentType === "cash" ? "rgba(52,211,153,0.15)" : "rgba(255,255,255,0.03)",
                      border: `2px solid ${paymentType === "cash" ? "#34D399" : "rgba(255,255,255,0.08)"}`,
                      color: paymentType === "cash" ? "#34D399" : "rgba(255,255,255,0.4)",
                    }}>
                    💵 Cash
                  </button>
                  <button type="button" onClick={() => { setPaymentType("online"); setInstallments(false); setPaidAmount("0"); }}
                    className="py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                    style={{
                      background: paymentType === "online" ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.03)",
                      border: `2px solid ${paymentType === "online" ? "#22C55E" : "rgba(255,255,255,0.08)"}`,
                      color: paymentType === "online" ? "#22C55E" : "rgba(255,255,255,0.4)",
                    }}>
                    💚 Wish Money
                  </button>
                </div>

                {/* Cash selected */}
                {paymentType === "cash" && (
                  <div className="space-y-3">
                    {/* Installments toggle */}
                    <label className="flex items-center gap-3 cursor-pointer px-3 py-2.5 rounded-xl transition-all"
                      style={{ background: installments ? "rgba(251,191,36,0.06)" : "rgba(255,255,255,0.02)" }}>
                      <div className="relative">
                        <input type="checkbox" checked={installments} onChange={e => {
                          setInstallments(e.target.checked);
                          if (!e.target.checked) setPaidAmount(total.toFixed(2));
                          else setPaidAmount("0");
                        }} className="sr-only" />
                        <div className="w-9 h-5 rounded-full transition-all" style={{ background: installments ? "#FBBF24" : "rgba(255,255,255,0.1)" }}>
                          <div className="w-4 h-4 rounded-full bg-white shadow-md transition-all" style={{ transform: installments ? "translateX(18px) translateY(2px)" : "translateX(2px) translateY(2px)" }} />
                        </div>
                      </div>
                      <span className="text-xs font-bold" style={{ color: installments ? "#FBBF24" : "rgba(255,255,255,0.4)" }}>
                        Installments (partial payment)
                      </span>
                    </label>

                    {!installments && total > 0 && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(52,211,153,0.06)" }}>
                        <span className="text-sm">✅</span>
                        <p className="text-xs font-bold" style={{ color: "#34D399" }}>
                          Fully paid: {sym}{total.toFixed(2)} — PDF will be sent via WhatsApp
                        </p>
                      </div>
                    )}

                    {installments && (
                      <>
                        <div>
                          <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Amount paid now</label>
                          <input type="number" min="0" max={total} step="0.01" value={paidAmount === "0" ? "" : paidAmount}
                            onChange={e => {
                              const val = parseFloat(e.target.value);
                              if (val > total) { setPaidAmount(total.toFixed(2)); return; }
                              setPaidAmount(e.target.value || "0");
                            }}
                            placeholder="0.00"
                            className="w-full px-3 py-2 rounded-xl text-sm text-white focus:outline-none"
                            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.2)" }} />
                        </div>
                        {total > 0 && (
                          <div className="flex justify-between text-xs px-1">
                            <span style={{ color: "rgba(255,255,255,0.4)" }}>Remaining</span>
                            <span className="font-bold" style={{ color: "#F87171" }}>
                              {sym}{(total - (parseFloat(paidAmount) || 0)).toFixed(2)}
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Online Payment selected */}
                {paymentType === "online" && total > 0 && (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: "rgba(34,197,94,0.06)" }}>
                    <span className="text-sm">💚</span>
                    <p className="text-xs font-bold" style={{ color: "#22C55E" }}>
                      Wish Money request ({sym}{total.toFixed(2)}) — send link after creating
                    </p>
                  </div>
                )}
              </div>
            </div>

            {stockError.length > 0 && (
              <div className="mb-4 p-4 rounded-2xl" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.25)" }}>
                <p className="text-sm font-bold text-red-400 mb-2">{t("out_of_stock_error")}</p>
                {stockError.map((e, i) => (
                  <p key={i} className="text-xs text-red-300 mt-1">• {e}</p>
                ))}
              </div>
            )}

            <button onClick={save} disabled={!customerId || items.length === 0 || saving}
              className="btn-animated w-full py-4 rounded-2xl font-bold text-white transition-all disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
              {saving ? t("creating") : t("create_invoice")}
            </button>
          </div>
        </div>
      </div>

      {/* New customer modal */}
      {showNewCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-md rounded-3xl p-8 border relative modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setShowNewCustomer(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">{t("quick_add_customer")}</h2>
            <div className="space-y-4">
              {[{ label: t("full_name") + " *", key: "name" }, { label: t("phone"), key: "phone" }, { label: t("address"), key: "address" }].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                  <input value={newCustomer[f.key as keyof typeof newCustomer]} onChange={e => setNewCustomer({ ...newCustomer, [f.key]: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              ))}
              <button onClick={addCustomer} disabled={!newCustomer.name} className="w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                {t("add_customer")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
