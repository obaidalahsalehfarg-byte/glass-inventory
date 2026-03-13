"use client";
import { useEffect, useState, useRef } from "react";
import { Save, CheckCircle, MessageCircle, RefreshCw, Power, PowerOff } from "lucide-react";
import { useI18n, LanguageSwitcher } from "../../lib/i18n";

const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "JOD", symbol: "JD", name: "Jordanian Dinar" },

  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" },
  { code: "SAR", symbol: "SAR", name: "Saudi Riyal" },
];

export default function SettingsPage() {
  const { t } = useI18n();
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // WhatsApp / WAHA
  const [waSession, setWaSession] = useState<any>(null);
  const [waLoading, setWaLoading] = useState(false);
  const waInterval = useRef<any>(null);

  useEffect(() => {
    fetch("/api/settings").then(r => r.json()).then(setSettings);
    loadWaSession();
    return () => { if (waInterval.current) clearInterval(waInterval.current); };
  }, []);

  const loadWaSession = async () => {
    try {
      const res = await fetch("/api/whatsapp/session");
      const data = await res.json();
      setWaSession(data);
      // If scanning QR or starting, poll every 3s
      if (data.status === "SCAN_QR_CODE" || data.status === "STARTING") {
        if (!waInterval.current) {
          waInterval.current = setInterval(async () => {
            try {
              const r = await fetch("/api/whatsapp/session");
              const d = await r.json();
              setWaSession(d);
              if (d.status === "WORKING" || d.status === "FAILED") {
                clearInterval(waInterval.current);
                waInterval.current = null;
              }
            } catch {}
          }, 3000);
        }
      } else {
        if (waInterval.current) { clearInterval(waInterval.current); waInterval.current = null; }
      }
    } catch { setWaSession({ status: "ERROR", error: "Cannot reach the server" }); }
  };

  const startWa = async () => {
    setWaLoading(true);
    setWaSession({ status: "STARTING" });
    await fetch("/api/whatsapp/session", { method: "POST" });
    // Start polling immediately
    setTimeout(() => { loadWaSession(); setWaLoading(false); }, 1500);
  };

  const stopWa = async () => {
    setWaLoading(true);
    await fetch("/api/whatsapp/session", { method: "DELETE" });
    if (waInterval.current) { clearInterval(waInterval.current); waInterval.current = null; }
    setTimeout(loadWaSession, 1000);
    setWaLoading(false);
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    await fetch("/api/settings", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    setSaving(false); setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (!settings) return <div className="flex items-center justify-center h-full" style={{ color: "rgba(255,255,255,0.3)" }}>Loading...</div>;

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="flex items-center justify-between mb-8 section-animate">
        <div>
          <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>{t("system_config")}</p>
          <h1 className="text-2xl font-extrabold text-white">{t("settings_title")}</h1>
        </div>
        <button onClick={save} disabled={saving} className="flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-bold text-white disabled:opacity-50"
          style={{ background: saved ? "#059669" : "linear-gradient(135deg, #0EA5E9, #6366F1)" }}>
          {saved ? <><CheckCircle className="w-4 h-4" /> {t("saved")}</> : saving ? t("saving") : <><Save className="w-4 h-4" /> {t("save_changes")}</>}
        </button>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Company Info */}
        <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <h2 className="font-bold text-white mb-5">{t("company_info")}</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Company Name</label>
              <input value={settings.companyName || ""} onChange={e => setSettings({ ...settings, companyName: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Phone</label>
                <input value={settings.companyPhone || ""} onChange={e => setSettings({ ...settings, companyPhone: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>Address</label>
                <input value={settings.companyAddress || ""} onChange={e => setSettings({ ...settings, companyAddress: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>
                💚 Wish Money Number <span className="normal-case font-normal" style={{ color: "rgba(255,255,255,0.2)" }}>(for online payments)</span>
              </label>
              <input value={settings.wishMoneyNumber || ""} onChange={e => setSettings({ ...settings, wishMoneyNumber: e.target.value })}
                placeholder="e.g. 03 123 456"
                className="w-full px-4 py-3 rounded-2xl text-sm text-white focus:outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
            </div>
          </div>
        </div>

        {/* Currency */}
        <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <h2 className="font-bold text-white mb-5">{t("currency")}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {CURRENCIES.map(c => (
              <button key={c.code} onClick={() => setSettings({ ...settings, currency: c.code })}
                className="p-4 rounded-2xl text-left transition-all"
                style={settings.currency === c.code
                  ? { background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(99,102,241,0.15))", border: "1px solid rgba(14,165,233,0.3)" }
                  : { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <p className="text-2xl mb-1">{c.symbol}</p>
                <p className="text-sm font-bold" style={{ color: settings.currency === c.code ? "#38BDF8" : "white" }}>{c.code}</p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>{c.name}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="rounded-3xl p-6 border" style={{ background: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }}>
          <h2 className="font-bold text-white mb-5">{t("language")}</h2>
          <p className="text-sm mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>
            {t("language") === "🌐 اللغة" ? "اختر لغة النظام" : "Choose the system language"}
          </p>
          <LanguageSwitcher />
        </div>



        {/* WhatsApp Integration */}
        <div className="rounded-3xl p-6 border" style={{ background: "rgba(37,211,102,0.02)", borderColor: "rgba(37,211,102,0.12)" }}>
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: "rgba(37,211,102,0.15)" }}>
              <MessageCircle className="w-5 h-5" style={{ color: "#25D366" }} />
            </div>
            <div>
              <h2 className="font-bold text-white">WhatsApp Integration</h2>
              <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>Send invoices as PDF directly via WhatsApp</p>
            </div>
          </div>

          {/* Status */}
          <div className="rounded-2xl p-4 mb-4" style={{
            background: waSession?.status === "WORKING" ? "rgba(52,211,153,0.06)" : waSession?.status === "SCAN_QR_CODE" ? "rgba(251,191,36,0.06)" : "rgba(248,113,113,0.06)",
            border: `1px solid ${waSession?.status === "WORKING" ? "rgba(52,211,153,0.2)" : waSession?.status === "SCAN_QR_CODE" ? "rgba(251,191,36,0.2)" : "rgba(248,113,113,0.2)"}`,
          }}>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{
                  background: waSession?.status === "WORKING" ? "#34D399" : waSession?.status === "SCAN_QR_CODE" ? "#FBBF24" : waSession?.status === "STARTING" ? "#38BDF8" : "#F87171",
                  boxShadow: `0 0 8px ${waSession?.status === "WORKING" ? "#34D399" : waSession?.status === "SCAN_QR_CODE" ? "#FBBF24" : waSession?.status === "STARTING" ? "#38BDF8" : "#F87171"}`,
                  animation: (waSession?.status === "SCAN_QR_CODE" || waSession?.status === "STARTING") ? "breathe 2s ease-in-out infinite" : "none",
                }} />
                <div>
                  <p className="text-sm font-bold text-white">
                    {waSession?.status === "WORKING" ? "✅ Connected" :
                     waSession?.status === "SCAN_QR_CODE" ? "📱 Scan QR Code" :
                     waSession?.status === "STARTING" ? "⏳ Starting..." :
                     waSession?.status === "FAILED" ? "⚠️ Session Failed" :
                     waSession?.status === "WAHA_DOWN" ? "🔴 Not Available" :
                     waSession?.status === "ERROR" ? "❌ Error" :
                     "⏹️ Not Connected"}
                  </p>
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
                    {waSession?.status === "WORKING" ? (waSession?.me ? `Logged in as ${waSession.me.pushName || waSession.me.id}` : "Ready to send messages") :
                     waSession?.status === "SCAN_QR_CODE" ? "Open WhatsApp → Linked Devices → Scan the QR below" :
                     waSession?.status === "STARTING" ? "Please wait..." :
                     waSession?.status === "FAILED" ? "Session failed. Click Connect to try again." :
                     waSession?.status === "WAHA_DOWN" ? "Service unavailable" :
                     waSession?.error || "Click Connect to start"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={loadWaSession} className="p-2 rounded-xl transition-all hover:bg-white/5" title="Refresh">
                  <RefreshCw className="w-4 h-4" style={{ color: "rgba(255,255,255,0.4)" }} />
                </button>
                {waSession?.status === "WORKING" ? (
                  <button onClick={stopWa} disabled={waLoading}
                    className="btn-animated flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
                    style={{ background: "rgba(248,113,113,0.1)", color: "#F87171" }}>
                    <PowerOff className="w-3.5 h-3.5" /> Disconnect
                  </button>
                ) : waSession?.status === "SCAN_QR_CODE" ? (
                  <button onClick={stopWa} disabled={waLoading}
                    className="btn-animated flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
                    style={{ background: "rgba(248,113,113,0.1)", color: "#F87171" }}>
                    <PowerOff className="w-3.5 h-3.5" /> Cancel
                  </button>
                ) : (
                  <button onClick={startWa} disabled={waLoading}
                    className="btn-animated flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                    style={{ background: "#25D366", boxShadow: "0 4px 15px rgba(37,211,102,0.2)" }}>
                    <Power className="w-3.5 h-3.5" /> {waLoading ? "Starting..." : "Connect"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* QR Code */}
          {waSession?.status === "SCAN_QR_CODE" && (
            <div className="rounded-2xl p-6 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-sm font-bold text-white mb-4">📱 Scan this QR code with WhatsApp</p>
              {waSession.qr ? (
                <div className="inline-block p-4 bg-white rounded-2xl">
                  <img src={waSession.qr} alt="WhatsApp QR Code" style={{ width: 260, height: 260 }} />
                </div>
              ) : (
                <div className="inline-flex items-center justify-center bg-white rounded-2xl" style={{ width: 292, height: 292 }}>
                  <div className="text-center">
                    <p className="text-4xl mb-2">⏳</p>
                    <p className="text-sm text-gray-500">Loading QR...</p>
                  </div>
                </div>
              )}
              <p className="text-xs mt-4" style={{ color: "rgba(255,255,255,0.3)" }}>
                Open WhatsApp → ⋮ Menu → Linked Devices → Link a Device
              </p>
              <p className="text-xs mt-1 badge-pulse" style={{ color: "#FBBF24" }}>
                Waiting for scan... (auto-refreshes every 3s)
              </p>
            </div>
          )}

          {/* How it works */}
          {waSession?.status === "WORKING" && (
            <div className="rounded-2xl p-4 mb-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <p className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "rgba(255,255,255,0.25)" }}>How it works</p>
              <div className="space-y-2">
                {[
                  { icon: "1️⃣", text: "Open any invoice" },
                  { icon: "2️⃣", text: 'Click "💬 WhatsApp" button' },
                  { icon: "3️⃣", text: 'Click "📤 Send Directly" — invoice is sent instantly!' },
                ].map(step => (
                  <div key={step.icon} className="flex items-center gap-3">
                    <span className="text-sm">{step.icon}</span>
                    <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>{step.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 🤖 AI Bot Section */}
          {waSession?.status === "WORKING" && (
            <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.04), rgba(59,130,246,0.04))", border: "1px solid rgba(168,85,247,0.15)" }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">🤖</span>
                  <div>
                    <p className="text-sm font-bold text-white">AI Store Manager Bot</p>
                    <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>
                      Auto-replies to WhatsApp messages with inventory info
                    </p>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    const res = await fetch("/api/whatsapp/session", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ botEnabled: !waSession?.botEnabled }),
                    });
                    if (res.ok) loadWaSession();
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                  style={waSession?.botEnabled
                    ? { background: "rgba(168,85,247,0.2)", color: "#A78BFA", border: "1px solid rgba(168,85,247,0.3)" }
                    : { background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  <div className="w-8 h-4 rounded-full relative transition-colors" style={{ background: waSession?.botEnabled ? "#A78BFA" : "rgba(255,255,255,0.15)" }}>
                    <div className="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all" style={{ left: waSession?.botEnabled ? "18px" : "2px" }} />
                  </div>
                  {waSession?.botEnabled ? "ON" : "OFF"}
                </button>
              </div>

              {waSession?.botEnabled && (
                <div className="space-y-2 mt-3">
                  <p className="text-[10px] font-bold uppercase" style={{ color: "rgba(168,85,247,0.5)" }}>Bot Commands (AR + EN)</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { cmd: "hi / مرحبا", desc: "Greeting + status" },
                      { cmd: "help / مساعدة", desc: "Show all commands" },
                      { cmd: "FW123 / camry", desc: "Search glass" },
                      { cmd: "stock / مخزون", desc: "Check stock" },
                      { cmd: "price / سعر", desc: "Check prices" },
                      { cmd: "toyota camry", desc: "Vehicle search" },
                      { cmd: "balance / حساب", desc: "Customer balance" },
                      { cmd: "low stock / نقص", desc: "Low stock alert" },
                      { cmd: "report / تقرير", desc: "Daily summary" },
                      { cmd: "invoices / فواتير", desc: "Recent invoices" },
                    ].map(({ cmd, desc }) => (
                      <div key={cmd} className="rounded-lg px-2.5 py-1.5" style={{ background: "rgba(255,255,255,0.03)" }}>
                        <p className="text-[10px] font-mono font-bold" style={{ color: "#A78BFA" }}>{cmd}</p>
                        <p className="text-[9px]" style={{ color: "rgba(255,255,255,0.3)" }}>{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
