"use client";
import { useI18n } from "../../lib/i18n";
import { useEffect, useState } from "react";
import { Plus, X, Edit3, Trash2, Shield, User } from "lucide-react";

export default function UsersPage() {
  const { t, lang } = useI18n();  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ username: "", password: "", displayName: "", role: "employee" });

  async function load() {
    try { const data = await fetch("/api/users").then(r => r.json()); setUsers(data); } catch {} setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm({ username: "", password: "", displayName: "", role: "employee" }); setEditing(null); setModal(true); };
  const openEdit = (u: any) => { setForm({ username: u.username, password: "", displayName: u.displayName, role: u.role }); setEditing(u); setModal(true); };

  const save = async () => {
    if (editing) {
      const body: any = { displayName: form.displayName, role: form.role };
      if (form.password) body.password = form.password;
      await fetch(`/api/users/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } else {
      const res = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) { try { const e = await res.json(); alert(e.error); } catch { alert("Save failed"); } return; }
    }
    setModal(false); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this user?")) return;
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (!res.ok) { try { const e = await res.json(); alert(e.error); } catch { alert("Delete failed"); } return; }
    load();
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{users.length} users</p>
          <h1 className="text-2xl font-extrabold text-white">{t("users_title")}</h1>
        </div>
        <button onClick={openAdd} className="btn-animated flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          <Plus className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? <p style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</p> : users.map(u => (
          <div key={u.id} className="rounded-3xl p-5 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: u.role === "admin" ? "linear-gradient(135deg, #FBBF24, #F59E0B)" : "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
                {u.role === "admin" ? <Shield className="w-6 h-6 text-white" /> : <User className="w-6 h-6 text-white" />}
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg" style={{ background: "rgba(14,165,233,0.1)" }}><Edit3 className="w-3.5 h-3.5" style={{ color: "#38BDF8" }} /></button>
                <button onClick={() => del(u.id)} className="p-1.5 rounded-lg" style={{ background: "rgba(248,113,113,0.1)" }}><Trash2 className="w-3.5 h-3.5" style={{ color: "#F87171" }} /></button>
              </div>
            </div>
            <h3 className="font-extrabold text-white">{u.displayName}</h3>
            <p className="text-sm font-mono" style={{ color: "rgba(255,255,255,0.4)" }}>@{u.username}</p>
            <span className="inline-block mt-2 px-3 py-1 rounded-xl text-xs font-bold" style={{
              background: u.role === "admin" ? "rgba(251,191,36,0.15)" : "rgba(56,189,248,0.15)",
              color: u.role === "admin" ? "#FBBF24" : "#38BDF8"
            }}>
              {u.role === "admin" ? "👑 Admin" : "👤 Employee"}
            </span>
            <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.25)" }}>Since {new Date(u.createdAt).toLocaleDateString()}</p>
          </div>
        ))}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 modal-overlay" style={{ background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-full max-w-md rounded-3xl p-8 border relative" style={{ background: "#0A0F1E", borderColor: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setModal(false)} className="absolute top-5 right-5" style={{ color: "rgba(255,255,255,0.3)" }}><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-extrabold text-white mb-6">{editing ? "Edit User" : "Add User"}</h2>
            <div className="space-y-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Username *</label>
                  <input value={form.username} onChange={e => setForm({ ...form, username: e.target.value })}
                    className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                    style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Display Name *</label>
                <input value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{editing ? "New Password (leave blank to keep)" : "Password *"}</label>
                <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Role</label>
                <div className="flex gap-2">
                  {["employee", "admin"].map(r => (
                    <button key={r} onClick={() => setForm({ ...form, role: r })}
                      className="flex-1 py-3 rounded-xl text-sm font-bold"
                      style={form.role === r ? { background: r === "admin" ? "rgba(251,191,36,0.2)" : "rgba(14,165,233,0.2)", color: r === "admin" ? "#FBBF24" : "#38BDF8", border: `1px solid ${r === "admin" ? "rgba(251,191,36,0.3)" : "rgba(14,165,233,0.3)"}` } : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)" }}>
                      {r === "admin" ? "👑 Admin" : "👤 Employee"}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={save} disabled={!form.displayName || (!editing && (!form.username || !form.password))}
                className="btn-animated w-full py-3 rounded-2xl font-bold text-white disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
                {editing ? "Save Changes" : "Add User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
