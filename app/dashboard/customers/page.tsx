"use client";
import { useEffect, useState } from "react";
import { UserPlus, X, Edit3, Trash2, ChevronDown, DollarSign, FileText, ShoppingBag, Clock } from "lucide-react";
import Link from "next/link";
import { useI18n } from "../../lib/i18n";

export default function CustomersPage() {
  const { t, lang } = useI18n();
  const [customers, setCustomers] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedData, setExpandedData] = useState<any>(null);

  async function load() {
    try { const data = await fetch("/api/customers").then(r => r.json()); setCustomers(data); } catch {} setLoading(false);
  }

  const openAdd = () => { setForm({ name: "", phone: "", address: "" }); setEditing(null); setShowModal(true); };
  const openEdit = (c: any, e: React.MouseEvent) => { e.stopPropagation(); setForm({ name: c.name, phone: c.phone || "", address: c.address || "" }); setEditing(c); setShowModal(true); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (editing) {
      await fetch(`/api/customers/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    } else {
      await fetch("/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    }
    setShowModal(false); load();
  }

  const del = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this customer?")) return;
    const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
    if (!res.ok) { try { const err = await res.json(); alert(err.error); } catch { alert("Delete failed"); } return; }
    load();
  };

  const toggleExpand = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); setExpandedData(null); return; }
    setExpandedId(id);
    try { const data = await fetch(`/api/customers/${id}`).then(r => r.json()); setExpandedData(data); } catch {}
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <style>{`
        @keyframes expandIn { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 600px; } }
        .customer-expand { animation: expandIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; overflow: hidden; }
      `}</style>

      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{customers.length} {t("nav_customers")}</p>
          <h1 className="text-2xl font-extrabold text-white">{t("customers_title")}</h1>
        </div>
        <button onClick={openAdd} className="btn-animated flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <UserPlus className="w-4 h-4" /> {t("add_customer")}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? <p style={{ color: "rgba(255,255,255,0.3)" }}>{t("loading")}</p> : customers.length === 0 ? (
          <div className="col-span-3 text-center py-20" style={{ color: "rgba(255,255,255,0.2)" }}>
            <p className="text-4xl mb-3">👤</p><p>{t("no_customers")}</p>
          </div>
        ) : customers.map((c, ci) => {
          const isExpanded = expandedId === c.id;
          // Unique avatar color based on name
          const avatarColors = [
            "linear-gradient(135deg, #0EA5E9, #6366F1)",
            "linear-gradient(135deg, #8B5CF6, #EC4899)",
            "linear-gradient(135deg, #059669, #34D399)",
            "linear-gradient(135deg, #D97706, #FBBF24)",
            "linear-gradient(135deg, #DC2626, #F87171)",
            "linear-gradient(135deg, #0891B2, #22D3EE)",
            "linear-gradient(135deg, #7C3AED, #A78BFA)",
            "linear-gradient(135deg, #BE185D, #FB7185)",
          ];
          const avatarGrad = avatarColors[c.name.charCodeAt(0) % avatarColors.length];
          return (
            <div key={c.id} onClick={() => toggleExpand(c.id)}
              className={`anim-card gradient-border rounded-3xl border cursor-pointer ${isExpanded ? "col-span-1 sm:col-span-2 lg:col-span-3" : ""}`}
              style={{
                background: isExpanded ? "linear-gradient(135deg, rgba(14,165,233,0.03), rgba(99,102,241,0.03))" : "rgba(255,255,255,0.02)",
                borderColor: isExpanded ? "rgba(14,165,233,0.15)" : "rgba(255,255,255,0.06)",
                animationDelay: `${ci * 60}ms`,
              }}>
              <div className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-black text-white transition-transform duration-300 hover:scale-110 hover:rotate-3"
                      style={{ background: avatarGrad, boxShadow: `0 4px 15px ${avatarGrad.includes("#0EA5E9") ? "rgba(14,165,233,0.3)" : "rgba(99,102,241,0.3)"}` }}>
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-white text-base">{c.name}</h3>
                      {c.phone && <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>📞 {c.phone}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={(e) => openEdit(c, e)} className="p-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.1)" }}><Edit3 className="w-3.5 h-3.5" style={{ color: "#38BDF8" }} /></button>
                    <button onClick={(e) => del(c.id, e)} className="p-1.5 rounded-lg" style={{ background: "rgba(248,113,113,0.1)" }}><Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} /></button>
                    <ChevronDown className="w-4 h-4 ml-1 transition-transform duration-300" style={{ color: "rgba(255,255,255,0.3)", transform: isExpanded ? "rotate(180deg)" : "" }} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2 py-1 rounded-lg text-xs font-bold" style={{ background: "rgba(167,139,250,0.1)", color: "#A78BFA" }}>
                    <FileText className="w-3 h-3 inline mr-1" />{c._count?.invoices || 0} {t("invoices_count")}
                  </span>
                  {c.address && <span className="text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>📍 {c.address}</span>}
                </div>
              </div>

              {/* Expanded Profile */}
              {isExpanded && expandedData && (
                <div className="customer-expand border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }} onClick={e => e.stopPropagation()}>
                  <div className="p-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      {[
                        { label: t("total_spent"), value: `$${(expandedData.invoices?.reduce((s: number, i: any) => s + i.totalAmount, 0) || 0).toFixed(0)}`, icon: DollarSign, color: "#34D399" },
                        { label: t("nav_invoices"), value: expandedData.invoices?.length || 0, icon: FileText, color: "#A78BFA" },
                        { label: t("balance_due"), value: `$${(expandedData.invoices?.reduce((s: number, i: any) => s + (i.totalAmount - i.paidAmount), 0) || 0).toFixed(0)}`, icon: DollarSign, color: "#F87171" },
                        { label: t("last_visit"), value: expandedData.invoices?.length > 0 ? new Date(expandedData.invoices[0].date).toLocaleDateString(lang === "ar" ? "ar" : "en", { month: "short", day: "numeric" }) : t("never"), icon: Clock, color: "#FBBF24" },
                      ].map(s => (
                        <div key={s.label} className="rounded-2xl p-4 text-center" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
                          <s.icon className="w-4 h-4 mx-auto mb-2" style={{ color: s.color }} />
                          <p className="text-lg font-extrabold text-white">{s.value}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "rgba(255,255,255,0.3)" }}>{s.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Purchase Timeline */}
                    <p className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "rgba(255,255,255,0.25)" }}>{t("purchase_history")}</p>
                    {expandedData.invoices?.length > 0 ? (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {expandedData.invoices.slice(0, 10).map((inv: any) => {
                          const balance = inv.totalAmount - inv.paidAmount;
                          return (
                            <Link key={inv.id} href={`/dashboard/invoices/${inv.id}`}
                              className="flex items-center justify-between p-3 rounded-2xl transition hover:bg-white/[0.02]"
                              style={{ border: "1px solid rgba(255,255,255,0.04)" }}>
                              <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full" style={{ background: balance <= 0 ? "#34D399" : "#F87171" }} />
                                <div>
                                  <p className="text-xs font-bold text-white">{inv.number}</p>
                                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>{new Date(inv.date).toLocaleDateString()}</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-bold" style={{ color: "#34D399" }}>${inv.totalAmount.toFixed(2)}</p>
                                {balance > 0 && <p className="text-[10px]" style={{ color: "#F87171" }}>Due: ${balance.toFixed(2)}</p>}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-center py-6" style={{ color: "rgba(255,255,255,0.2)" }}>{t("no_purchases")}</p>
                    )}

                    <Link href={`/dashboard/customers/${c.id}`} className="block text-center text-xs font-bold mt-4 py-2 rounded-xl" style={{ color: "#38BDF8", background: "rgba(14,165,233,0.05)" }}>
                      {t("view_profile")}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-md rounded-3xl p-8 border relative modal-content" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setShowModal(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">{editing ? t("edit_customer") : t("add_customer")}</h2>
            <form onSubmit={save} className="space-y-4">
              {[
                { label: t("full_name") + " *", key: "name", type: "text" },
                { label: t("phone"), key: "phone", type: "tel" },
                { label: t("address"), key: "address", type: "text" },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{f.label}</label>
                  <input type={f.type} required={f.label.includes("*")} value={form[f.key as keyof typeof form]}
                    onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              ))}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 rounded-2xl text-sm font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>{t("cancel")}</button>
                <button type="submit" className="flex-1 py-3 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>{editing ? t("save") : t("add")}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
