"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import { Plus, X, Edit3, Trash2, ChevronRight } from "lucide-react";
import Link from "next/link";

export default function SuppliersPage() {
  const { t, lang } = useI18n();
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", contactPerson: "", phone: "", email: "", address: "", country: "", paymentTerms: "", shippingCost: "4.5", notes: "" });

  async function load() {
    try { const data = await fetch("/api/suppliers").then(r => r.json()); setSuppliers(data); } catch {} setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm({ name: "", contactPerson: "", phone: "", email: "", address: "", country: "", paymentTerms: "", shippingCost: "4.5", notes: "" }); setEditing(null); setModal(true); };
  const openEdit = (s: any) => {
    setForm({ name: s.name, contactPerson: s.contactPerson || "", phone: s.phone || "", email: s.email || "", address: s.address || "", country: s.country || "", paymentTerms: s.paymentTerms || "", shippingCost: String(s.shippingCost || 4.5), notes: s.notes || "" });
    setEditing(s); setModal(true);
  };

  const save = async () => {
    const body = { ...form, shippingCost: parseFloat(form.shippingCost) || 4.5 };
    if (editing) {
      await fetch(`/api/suppliers/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } else {
      await fetch("/api/suppliers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    }
    setModal(false); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this supplier?")) return;
    const res = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
    if (!res.ok) { try { const e = await res.json(); alert(e.error); } catch { alert("Delete failed"); } return; }
    load();
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{suppliers.length} suppliers</p>
          <h1 className="text-2xl font-extrabold text-white">{t("suppliers_title")}</h1>
        </div>
        <button onClick={openAdd} className="btn-animated flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? <p style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</p> : suppliers.length === 0 ? (
          <p className="col-span-3 text-center py-20" style={{ color: "rgba(255,255,255,0.2)" }}>No suppliers yet</p>
        ) : suppliers.map(s => (
          <div key={s.id} className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex items-start justify-between mb-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-black text-white" style={{ background: "linear-gradient(135deg, #059669, #34D399)" }}>
                {s.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.1)" }}><Edit3 className="w-3.5 h-3.5" style={{ color: "#38BDF8" }} /></button>
                <button onClick={() => del(s.id)} className="p-1.5 rounded-lg" style={{ background: "rgba(248,113,113,0.1)" }}><Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} /></button>
              </div>
            </div>
            <h3 className="font-extrabold text-white text-base mb-1">{s.name}</h3>
            {s.contactPerson && <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>👤 {s.contactPerson}</p>}
            {s.phone && <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>📞 {s.phone}</p>}
            {s.country && <p className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>🌍 {s.country}</p>}
            <p className="text-xs mt-2 font-bold" style={{ color: "#34D399" }}>Shipping: ${s.shippingCost.toFixed(2)}</p>
            <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.25)" }}>{s._count?.purchaseOrders || 0} purchase orders</p>
          </div>
        ))}
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-lg rounded-3xl p-8 border relative max-h-[90vh] overflow-y-auto" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setModal(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">{editing ? "Edit Supplier" : t("add_supplier")}</h2>
            <div className="space-y-4">
              {[
                { label: "Company Name *", key: "name" },
                { label: "Contact Person", key: "contactPerson" },
                { label: "Phone", key: "phone" },
                { label: "Email", key: "email" },
                { label: "Address", key: "address" },
                { label: "Country", key: "country" },
                { label: "Payment Terms", key: "paymentTerms" },
                { label: "Shipping Cost ($)", key: "shippingCost" },
                { label: "Notes", key: "notes" },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                  <input value={form[f.key as keyof typeof form]} onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              ))}
              <button onClick={save} disabled={!form.name} className="btn-animated w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
                {editing ? "Save Changes" : t("add_supplier")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
