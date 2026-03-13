"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Trash2, X, Percent } from "lucide-react";

export default function NewQuotationPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({ currency: "USD" });
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [validUntil, setValidUntil] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().split("T")[0]; });
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [discountType, setDiscountType] = useState<string>("");
  const [discountValue, setDiscountValue] = useState(0);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", address: "" });

  useEffect(() => {
    fetch("/api/customers").then(r => r.json()).then(setCustomers);
    fetch("/api/settings").then(r => r.json()).then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return; }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/inventory?q=${encodeURIComponent(search)}&limit=10`);
      try { setSearchResults((await res.json()).items || []); } catch { setSearchResults([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const addItem = (glass: any) => {
    const exists = items.find(i => i.glassItemId === glass.id);
    if (exists) setItems(items.map(i => i.glassItemId === glass.id ? { ...i, quantity: i.quantity + 1 } : i));
    else setItems([...items, { glassItemId: glass.id, glass, quantity: 1, salePrice: glass.totalCost, discountPct: 0 }]);
    setSearch(""); setSearchResults([]);
  };

  const updateItem = (id: string, field: string, val: any) => {
    setItems(items.map(i => i.glassItemId === id ? { ...i, [field]: parseFloat(val) || 0 } : i));
  };

  const subtotal = items.reduce((s, i) => s + i.salePrice * i.quantity * (1 - (i.discountPct || 0) / 100), 0);
  const afterDiscount = discountType === "percent" ? subtotal * (1 - discountValue / 100) : discountType === "fixed" ? subtotal - discountValue : subtotal;
  const total = afterDiscount;

  const addCustomer = async () => {
    const res = await fetch("/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newCustomer) });
    if (!res.ok) { alert("Failed to add customer"); return; }
    let c; try { c = await res.json(); } catch { alert("Failed"); return; }
    setCustomers([...customers, c]); setCustomerId(c.id);
    setShowNewCustomer(false); setNewCustomer({ name: "", phone: "", address: "" });
  };

  const save = async () => {
    if (!customerId || items.length === 0) return;
    setSaving(true);
    const res = await fetch("/api/quotations", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId, date, validUntil, notes, currency: settings.currency,
        discountType: discountType || null, discountValue, taxRate: 0,
        items: items.map(i => ({ glassItemId: i.glassItemId, quantity: i.quantity, salePrice: i.salePrice, discountPct: i.discountPct || 0 })),
      }),
    });
    if (res.ok) {
      try { const q = await res.json(); router.push(`/dashboard/quotations/${q.id}`); } catch { router.push("/dashboard/quotations"); }
    } else {
      try { const err = await res.json(); alert(err.error || "Failed to create quotation"); } catch { alert("Failed to create quotation"); }
      setSaving(false);
    }
  };

  const sym = settings.currency === "JOD" ? "JD" : settings.currency === "EUR" ? "€" : "$";

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="mb-8">
        <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Create new</p>
        <h1 className="text-2xl font-extrabold text-white">New Quotation 📋</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* Details */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">Quote Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Customer *</label>
                <div className="flex gap-2">
                  <select value={customerId} onChange={e => setCustomerId(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <option value="">Select...</option>
                    {customers.map(c => <option key={c.id} value={c.id} style={{ background: "#0A0F1E" }}>{c.name}</option>)}
                  </select>
                  <button onClick={() => setShowNewCustomer(true)} className="px-3 py-3 rounded-2xl" style={{ background: "rgba(14,165,233,0.1)", color: "#38BDF8" }}><Plus className="w-4 h-4" /></button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Date</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Valid Until</label>
                <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Notes</label>
              <input type="text" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Terms, conditions..."
                className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
            </div>
          </div>

          {/* Items */}
          <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">Items</h2>
            <div className="relative mb-4">
              <Search className="absolute left-4 top-3.5 w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search glass items..."
                className="w-full pl-11 pr-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }} />
              {searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden z-20" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.1)", maxHeight: "250px", overflowY: "auto" }}>
                  {searchResults.map(g => (
                    <button key={g.id} onClick={() => addItem(g)} className="w-full text-left px-4 py-3 border-b hover:bg-white/5" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                      <div className="flex justify-between"><div><p className="text-sm font-bold text-white">{g.description}</p><p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{g.partCode}</p></div>
                        <div className="text-right ml-4">
                          <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>Cost: {sym}{g.totalCost.toFixed(2)}</p>
                          <p className="text-xs font-bold" style={{ color: g.quantity === 0 ? "#F87171" : "rgba(255,255,255,0.3)" }}>{g.quantity === 0 ? "❌ Out of stock" : `qty: ${g.quantity}`}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {items.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed rounded-2xl" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <p style={{ color: "rgba(255,255,255,0.2)" }}>Search and add items</p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map(item => (
                  <div key={item.glassItemId} className="rounded-2xl p-4 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-sm truncate">{item.glass.description}</p>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                          {item.glass.partCode}
                          <span className="ml-2" style={{ color: "rgba(255,255,255,0.25)" }}>Cost: {sym}{item.glass.totalCost.toFixed(2)}</span>
                        </p>
                      </div>
                      <button onClick={() => setItems(items.filter(i => i.glassItemId !== item.glassItemId))} style={{ color: "rgba(255,255,255,0.3)" }}><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <div className="grid grid-cols-4 gap-3 mt-3">
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Qty</label>
                        <input type="number" min="1" value={item.quantity} onChange={e => updateItem(item.glassItemId, "quantity", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white text-center font-bold focus:outline-none"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Sell Price ({sym})</label>
                        <input type="number" step="0.01" value={item.salePrice} onChange={e => updateItem(item.glassItemId, "salePrice", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white font-bold focus:outline-none"
                          style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${item.salePrice < item.glass.totalCost ? "rgba(248,113,113,0.5)" : "rgba(14,165,233,0.3)"}`, color: item.salePrice < item.glass.totalCost ? "#F87171" : "#38BDF8" }} />
                        {item.salePrice > 0 && (() => {
                          const profit = item.salePrice - item.glass.totalCost;
                          return <p className="text-xs mt-1 font-bold" style={{ color: profit > 0 ? "#34D399" : profit < 0 ? "#F87171" : "rgba(255,255,255,0.25)" }}>
                            {profit > 0 ? `+${sym}${profit.toFixed(2)}` : profit < 0 ? `${sym}${profit.toFixed(2)} ⚠️` : "Break even"}
                          </p>;
                        })()}
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Discount %</label>
                        <input type="number" min="0" max="100" value={item.discountPct || 0} onChange={e => updateItem(item.glassItemId, "discountPct", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-sm text-white text-center font-bold focus:outline-none"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(251,191,36,0.3)" }} />
                      </div>
                      <div>
                        <label className="block text-xs mb-1" style={{ color: "rgba(255,255,255,0.3)" }}>Subtotal</label>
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

        {/* Summary */}
        <div>
          <div className="rounded-3xl p-6 border sticky top-6" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <h2 className="font-bold text-white mb-5">Summary</h2>
            <div className="space-y-2 mb-4">
              {items.map(i => (
                <div key={i.glassItemId} className="flex justify-between text-sm">
                  <span className="text-white truncate flex-1 mr-2">{i.glass.description}</span>
                  <span style={{ color: "#34D399" }} className="font-bold">{sym}{(i.salePrice * i.quantity * (1 - (i.discountPct || 0) / 100)).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="border-t pt-4 space-y-3" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              <div className="flex justify-between text-sm"><span style={{ color: "rgba(255,255,255,0.4)" }}>Subtotal</span><span className="font-bold text-white">{sym}{subtotal.toFixed(2)}</span></div>

              {/* Invoice discount */}
              <div className="rounded-2xl p-3" style={{ background: "rgba(251,191,36,0.05)", border: "1px solid rgba(251,191,36,0.1)" }}>
                <label className="block text-xs font-bold uppercase mb-2" style={{ color: "#FBBF24" }}><Percent className="w-3 h-3 inline mr-1" />Discount</label>
                <div className="flex gap-2 mb-2">
                  {[{ v: "", l: "None" }, { v: "percent", l: "%" }, { v: "fixed", l: sym }].map(o => (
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
                {discountType && subtotal !== afterDiscount && (
                  <div className="flex justify-between text-xs mt-2"><span style={{ color: "rgba(255,255,255,0.4)" }}>After discount</span><span className="font-bold" style={{ color: "#FBBF24" }}>{sym}{afterDiscount.toFixed(2)}</span></div>
                )}
              </div>

              <div className="flex justify-between items-center pt-2 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                <span className="font-bold text-white text-lg">Total</span>
                <span className="text-3xl font-extrabold" style={{ color: "#34D399" }}>{sym}{total.toFixed(2)}</span>
              </div>
            </div>

            <button onClick={save} disabled={!customerId || items.length === 0 || saving}
              className="w-full py-4 rounded-2xl font-bold text-white mt-5 disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
              {saving ? "Creating..." : "✓ Create Quotation"}
            </button>
          </div>
        </div>
      </div>

      {/* New customer modal */}
      {showNewCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background: "rgba(0,0,0,0.8)" }}>
          <div className="w-full max-w-md rounded-3xl p-8 border relative" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setShowNewCustomer(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">Quick Add Customer</h2>
            <div className="space-y-4">
              {[{ label: "Name *", key: "name" }, { label: "Phone", key: "phone" }, { label: "Address", key: "address" }].map(f => (
                <div key={f.key}><label className="block text-xs font-semibold uppercase mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                  <input value={newCustomer[f.key as keyof typeof newCustomer]} onChange={e => setNewCustomer({ ...newCustomer, [f.key]: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>))}
              <button onClick={addCustomer} disabled={!newCustomer.name} className="w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>Add Customer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
