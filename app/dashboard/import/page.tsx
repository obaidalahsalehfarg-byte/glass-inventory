"use client";
import { useI18n } from "../../lib/i18n";
import { useState, useRef, useEffect } from "react";
import { Upload, CheckCircle, AlertTriangle, Trash2, FileSpreadsheet, Clock, X } from "lucide-react";

interface ImportBatch {
  id: string;
  fileName: string;
  format: string;
  importedCount: number;
  updatedCount: number;
  createdAt: string;
}

export default function ImportPage() {
  const { t, lang } = useI18n();
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Import history
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleteResult, setDeleteResult] = useState<any>(null);

  const fetchBatches = async () => {
    setLoadingBatches(true);
    try {
      const res = await fetch("/api/import");
      if (res.ok) {
        const data = await res.json();
        setBatches(data);
      }
    } catch (e) {}
    setLoadingBatches(false);
  };

  const handleFile = (f: File) => {
    if (!f.name.match(/\.(xlsx|xls|csv)$/i)) { setError("Please upload an Excel or CSV file (.xlsx, .xls, .csv)"); return; }
    setFile(f); setError(""); setResult(null);
  };

  const upload = async () => {
    if (!file) return;
    setLoading(true); setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/import", { method: "POST", body: fd });
    let data: any = null;
    try { data = await res.json(); } catch { setError("Import failed — empty response"); setLoading(false); return; }
    if (res.ok) {
      setResult(data);
      setFile(null);
      fetchBatches();
    }
    else setError(data?.error || "Import failed");
    setLoading(false);
  };

  const deleteBatch = async (id: string) => {
    setDeletingId(id);
    setDeleteResult(null);
    try {
      const res = await fetch(`/api/import/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setDeleteResult(data);
        setDeleteConfirm(null);
        fetchBatches(); // Refresh history
      } else {
        setDeleteResult({ error: data.error || "Delete failed" });
      }
    } catch (e) {
      setDeleteResult({ error: "Delete failed" });
    }
    setDeletingId(null);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
      " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="p-6 lg:p-8" style={{ minHeight: "100%" }}>
      <div className="mb-8">
        <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>Upload stock data</p>
        <h1 className="text-2xl font-extrabold text-white">{t("import_title")}</h1>
      </div>

      <div className="max-w-2xl">
        {/* How it works */}
        <div className="rounded-3xl p-6 mb-6 border" style={{ background: "rgba(14,165,233,0.05)", borderColor: "rgba(14,165,233,0.15)" }}>
          <h3 className="font-bold text-white mb-3">📋 How it works</h3>
          <div className="space-y-2 text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>
            <p>• Upload your Excel or CSV file with the standard format</p>
            <p>• Sheet names are auto-detected: <span className="text-sky-400">رصيد أمامي</span> (front), <span className="text-sky-400">رصيد خلفي</span> (rear), <span className="text-sky-400">صناديق</span> (box)</p>
            <p>• <strong className="text-white">Columns read:</strong> A=Part Code, B=Ref, C=Description, D=Dimensions, H=Color, I=Price, J=Qty, K=Location</p>
            <p>• Sale price = Cost price + <span className="text-green-400 font-bold">$4.5</span> (shipping & customs) — shown internally only</p>
            <p>• Existing items are updated, new items are added automatically</p>
            <p>• 🚗 <span className="text-amber-400 font-bold">Vehicles are auto-created</span> from descriptions &amp; linked to glass items with correct positions (RW/LH = Rear Vent Left, RW/RH = Rear Vent Right — codes like RW/LH/H/X auto-strip to correct vent position)</p>
            <p>• <span className="text-red-400">🗑️ You can delete any imported file from the history below</span></p>
          </div>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
          onClick={() => inputRef.current?.click()}
          className="rounded-3xl p-12 text-center cursor-pointer transition-all border-2 border-dashed mb-6"
          style={{ borderColor: dragging ? "#0EA5E9" : file ? "#34D399" : "rgba(255,255,255,0.1)", background: dragging ? "rgba(14,165,233,0.05)" : "rgba(255,255,255,0.02)" }}>
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

          {file ? (
            <div>
              <div className="text-5xl mb-3">📊</div>
              <p className="font-bold text-white text-lg">{file.name}</p>
              <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>{(file.size / 1024).toFixed(1)} KB · Click to change</p>
            </div>
          ) : (
            <div>
              <Upload className="w-12 h-12 mx-auto mb-4" style={{ color: "rgba(255,255,255,0.2)" }} />
              <p className="font-bold text-white text-lg">Drop your Excel file here</p>
              <p className="text-sm mt-2" style={{ color: "rgba(255,255,255,0.35)" }}>or click to browse · .xlsx, .xls, .csv</p>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 p-4 rounded-2xl flex items-center gap-3" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {result && (
          <div className="mb-4 space-y-3">
            <div className="p-5 rounded-2xl" style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)" }}>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <p className="font-bold text-green-400">Import Done!</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl p-3 text-center" style={{ background: "rgba(52,211,153,0.08)" }}>
                  <p className="text-2xl font-extrabold text-green-400">{result.imported}</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>New items added</p>
                </div>
                <div className="rounded-2xl p-3 text-center" style={{ background: "rgba(56,189,248,0.08)" }}>
                  <p className="text-2xl font-extrabold text-sky-400">{result.updated}</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>Items updated</p>
                </div>
                <div className="rounded-2xl p-3 text-center" style={{ background: "rgba(251,191,36,0.08)" }}>
                  <p className="text-2xl font-extrabold text-amber-400">{result.vehiclesLinked || 0}</p>
                  <p className="text-xs mt-1" style={{ color: "rgba(255,255,255,0.4)" }}>Vehicles linked</p>
                </div>
              </div>
            </div>
            {result.debug && result.debug.length > 0 && (
              <div className="p-4 rounded-2xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>📋 What the system read (first rows per sheet):</p>
                {result.debug.map((d: any) => (
                  <div key={d.sheet} className="mb-3">
                    <p className="text-xs font-bold text-sky-400 mb-1">Sheet: {d.sheet}</p>
                    {d.sample.map((row: any[], ri: number) => (
                      <p key={ri} className="text-xs font-mono mb-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                        Row {ri}: {JSON.stringify(row.slice(0, 12))}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button onClick={upload} disabled={!file || loading}
          className="w-full py-4 rounded-2xl font-bold text-white transition-all disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, #0EA5E9, #6366F1)", boxShadow: "0 8px 24px rgba(14,165,233,0.2)" }}>
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Importing...
            </span>
          ) : "🚀 Import Now"}
        </button>

        {/* Delete result notification */}
        {deleteResult && (
          <div className={`mt-6 p-4 rounded-2xl flex items-start gap-3 ${deleteResult.error ? "" : ""}`}
            style={{
              background: deleteResult.error ? "rgba(248,113,113,0.08)" : "rgba(52,211,153,0.08)",
              border: `1px solid ${deleteResult.error ? "rgba(248,113,113,0.2)" : "rgba(52,211,153,0.2)"}`,
            }}>
            {deleteResult.error ? (
              <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            ) : (
              <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className={`text-sm font-bold ${deleteResult.error ? "text-red-400" : "text-green-400"}`}>
                {deleteResult.error || deleteResult.message}
              </p>
              {deleteResult.skippedItems && deleteResult.skippedItems.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.5)" }}>Skipped items (in use):</p>
                  {deleteResult.skippedItems.map((item: string, i: number) => (
                    <p key={i} className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>• {item}</p>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => setDeleteResult(null)} className="text-white/30 hover:text-white/60">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Import History Toggle */}
        <div className="mt-10">
          <button
            onClick={() => {
              if (!showHistory) {
                setShowHistory(true);
                if (batches.length === 0) fetchBatches();
              } else {
                setShowHistory(false);
              }
            }}
            className="flex items-center gap-2 mb-4 px-4 py-2 rounded-xl transition-all hover:scale-[1.02]"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <Clock className="w-4 h-4" style={{ color: "rgba(255,255,255,0.4)" }} />
            <span className="text-sm font-bold text-white">{showHistory ? "Hide" : "Show"} Import History</span>
          </button>

          {!showHistory ? null : loadingBatches ? (
            <div className="text-center py-8">
              <svg className="animate-spin w-6 h-6 mx-auto" style={{ color: "rgba(255,255,255,0.3)" }} fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : batches.length === 0 ? (
            <div className="text-center py-12 rounded-2xl" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <FileSpreadsheet className="w-10 h-10 mx-auto mb-3" style={{ color: "rgba(255,255,255,0.15)" }} />
              <p className="text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No imports yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {batches.map((batch) => (
                <div key={batch.id} className="rounded-2xl p-4 border transition-all"
                  style={{ background: "rgba(255,255,255,0.02)", borderColor: deleteConfirm === batch.id ? "rgba(248,113,113,0.3)" : "rgba(255,255,255,0.06)" }}>

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: batch.format === "benson" ? "rgba(168,85,247,0.1)" : "rgba(14,165,233,0.1)" }}>
                        <FileSpreadsheet className="w-5 h-5" style={{ color: batch.format === "benson" ? "#A855F7" : "#0EA5E9" }} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-white text-sm truncate">{batch.fileName}</p>
                        <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                          {formatDate(batch.createdAt)}
                          {batch.format === "benson" && (
                            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: "rgba(168,85,247,0.15)", color: "#A855F7" }}>BENSON</span>
                          )}
                        </p>
                        <div className="flex gap-3 mt-1.5">
                          <span className="text-xs" style={{ color: "rgba(52,211,153,0.8)" }}>
                            +{batch.importedCount} new
                          </span>
                          <span className="text-xs" style={{ color: "rgba(56,189,248,0.8)" }}>
                            ↻{batch.updatedCount} updated
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Delete button */}
                    {deleteConfirm === batch.id ? (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => deleteBatch(batch.id)}
                          disabled={deletingId === batch.id}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-50"
                          style={{ background: "rgba(239,68,68,0.8)" }}>
                          {deletingId === batch.id ? (
                            <span className="flex items-center gap-1">
                              <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                              </svg>
                              Deleting...
                            </span>
                          ) : "Yes, Delete"}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)" }}>
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setDeleteConfirm(batch.id); setDeleteResult(null); }}
                        className="p-2 rounded-xl transition-all hover:scale-105 flex-shrink-0"
                        style={{ background: "rgba(239,68,68,0.08)", color: "rgba(239,68,68,0.6)" }}
                        title="Delete this import">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
