"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n, LanguageSwitcher } from "./lib/i18n";

export default function LoginPage() {
  const { t } = useI18n();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const login = async () => {
    if (!password) return;
    setLoading(true); setError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) {
      router.push("/dashboard");
    } else {
      try {
        const data = await res.json();
        setError(data.error || "Invalid credentials");
      } catch {
        setError("Login failed — server error");
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "radial-gradient(ellipse at 50% 0%, rgba(56,189,248,0.08) 0%, #070D1A 60%)" }}>
      <div className="fixed inset-0 opacity-[0.03]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

      <div className="relative w-full max-w-md fade-in">
        {/* Language switcher on login */}
        <div className="flex justify-center mb-6">
          <LanguageSwitcher compact />
        </div>

        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-5" style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 0 60px rgba(14,165,233,0.4)" }}>
            <span className="text-4xl">🪟</span>
          </div>
          <h1 className="text-3xl font-black text-white mb-2">{t("glass_inventory")}</h1>
          <p style={{ color: "rgba(255,255,255,0.35)" }}>{t("management_system")}</p>
        </div>

        <div className="rounded-3xl p-8" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", backdropFilter: "blur(20px)" }}>
          <h2 className="text-lg font-bold text-white mb-6">{t("login_title")}</h2>

          <div className="mb-4">
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{t("username")}</label>
            <input type="text" value={username} onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-4 rounded-2xl text-white font-medium focus:outline-none"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }} />
          </div>

          <div className="mb-4">
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>{t("password")}</label>
            <input type="password" value={password}
              onChange={e => { setPassword(e.target.value); setError(""); }}
              onKeyDown={e => e.key === "Enter" && login()}
              placeholder="••••••••"
              className="w-full px-4 py-4 rounded-2xl text-white font-medium focus:outline-none"
              style={{ background: "rgba(255,255,255,0.05)", border: `1.5px solid ${error ? "#F87171" : password ? "#0EA5E9" : "rgba(255,255,255,0.1)"}` }} />
            {error && <p className="text-red-400 text-sm mt-2 font-medium">⚠️ {error}</p>}
          </div>

          <button onClick={login} disabled={loading || !password}
            className="w-full py-4 rounded-2xl font-bold text-white text-sm transition-all disabled:opacity-40 mt-2"
            style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 32px rgba(14,165,233,0.3)" }}>
            {loading ? "..." : `${t("sign_in")} →`}
          </button>
        </div>
      </div>
    </div>
  );
}
