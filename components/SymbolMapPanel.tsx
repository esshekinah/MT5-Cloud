"use client";
import { useState, useRef } from "react";
import { SlaveInfo, SymbolMaps } from "@/lib/useSocket";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

interface Props {
  slaves:          SlaveInfo[];
  symbolMaps:      SymbolMaps;
  onSet:           (slaveId: string, masterSym: string, slaveSym: string) => void;
  onRemove:        (slaveId: string, masterSym: string) => void;
  onClearSlave:    (slaveId: string) => void;
}

export function SymbolMapPanel({ slaves, symbolMaps, onSet, onRemove, onClearSlave }: Props) {
  const [activeSlave, setActiveSlave] = useState<string | null>(
    slaves.length > 0 ? slaves[0].id : null
  );

  // Auto-select first slave when list changes and nothing selected
  if (!activeSlave && slaves.length > 0) setActiveSlave(slaves[0].id);

  const totalMappings = Object.values(symbolMaps).reduce(
    (sum, m) => sum + Object.keys(m).length, 0
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <CardTitle>Symbol Mapping</CardTitle>
          <Badge variant="blue">{totalMappings} rule{totalMappings !== 1 ? "s" : ""}</Badge>
        </div>
        <p className="text-xs text-gray-500">
          Map master broker symbols → slave broker symbols per slave
        </p>
      </CardHeader>

      {slaves.length === 0 ? (
        <div className="text-center text-gray-600 text-sm py-8">
          No slaves connected. Connect a Slave EA to configure symbol mapping.
        </div>
      ) : (
        <div className="flex gap-4 flex-col md:flex-row">
          {/* Slave selector tabs */}
          <div className="flex md:flex-col gap-1 md:w-44 flex-shrink-0 overflow-x-auto md:overflow-visible">
            {slaves.map((s) => {
              const count = Object.keys(symbolMaps[s.id] || {}).length;
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveSlave(s.id)}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left",
                    "text-sm transition-all whitespace-nowrap",
                    activeSlave === s.id
                      ? "bg-blue-600/20 border border-blue-600/40 text-blue-300"
                      : "bg-gray-800/50 border border-gray-700/50 text-gray-400 hover:text-gray-200"
                  )}
                >
                  <span className="font-mono truncate">{s.id}</span>
                  {count > 0 && (
                    <span className="text-xs bg-blue-800/60 text-blue-300 px-1.5 py-0.5 rounded-full flex-shrink-0">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mapping table for active slave */}
          <div className="flex-1 min-w-0">
            {activeSlave && (
              <SlaveMapEditor
                slaveId={activeSlave}
                mappings={symbolMaps[activeSlave] || {}}
                onSet={onSet}
                onRemove={onRemove}
                onClearAll={() => onClearSlave(activeSlave)}
              />
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

// ── Per-slave mapping editor ─────────────────────────────────────
interface EditorProps {
  slaveId:   string;
  mappings:  Record<string, string>;
  onSet:     (slaveId: string, masterSym: string, slaveSym: string) => void;
  onRemove:  (slaveId: string, masterSym: string) => void;
  onClearAll: () => void;
}

function SlaveMapEditor({ slaveId, mappings, onSet, onRemove, onClearAll }: EditorProps) {
  const [masterInput, setMasterInput] = useState("");
  const [slaveInput,  setSlaveInput]  = useState("");
  const [editKey,     setEditKey]     = useState<string | null>(null);
  const [error,       setError]       = useState("");
  const slaveRef = useRef<HTMLInputElement>(null);

  const rows = Object.entries(mappings);

  function handleAdd() {
    const m = masterInput.trim().toUpperCase();
    const s = slaveInput.trim();
    if (!m) { setError("Master symbol is required"); return; }
    if (!s) { setError("Slave symbol is required");  return; }
    onSet(slaveId, m, s);
    setMasterInput("");
    setSlaveInput("");
    setEditKey(null);
    setError("");
  }

  function startEdit(masterSym: string) {
    setEditKey(masterSym);
    setMasterInput(masterSym);
    setSlaveInput(mappings[masterSym] ?? "");
    setError("");
    setTimeout(() => slaveRef.current?.focus(), 50);
  }

  function cancelEdit() {
    setEditKey(null);
    setMasterInput("");
    setSlaveInput("");
    setError("");
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-300 font-mono">{slaveId}</p>
        {rows.length > 0 && (
          <button
            onClick={onClearAll}
            className="text-xs text-red-400 hover:text-red-300 transition"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Existing rows */}
      {rows.length > 0 ? (
        <div className="rounded-lg border border-gray-700/50 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800/60 text-xs text-gray-500 uppercase tracking-wide">
                <th className="text-left px-3 py-2">Master Symbol</th>
                <th className="px-2 py-2 text-gray-600">→</th>
                <th className="text-left px-3 py-2">Slave Symbol</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {rows.map(([masterSym, slaveSym]) => (
                <tr key={masterSym} className="hover:bg-gray-800/30 transition group">
                  <td className="px-3 py-2.5 font-mono text-yellow-400 font-semibold">
                    {masterSym}
                  </td>
                  <td className="px-2 py-2.5 text-gray-600 text-center">→</td>
                  <td className="px-3 py-2.5 font-mono text-green-400 font-semibold">
                    {slaveSym}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition justify-end">
                      <button
                        onClick={() => startEdit(masterSym)}
                        className="text-xs text-blue-400 hover:text-blue-300"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => onRemove(slaveId, masterSym)}
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-gray-600 italic">
          No mappings yet — symbols will pass through unchanged.
        </p>
      )}

      {/* Add / Edit form */}
      <div className="bg-gray-800/40 border border-gray-700/50 rounded-lg p-3 space-y-2">
        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">
          {editKey ? `Edit "${editKey}"` : "Add mapping"}
        </p>

        <div className="flex gap-2 items-center flex-wrap">
          {/* Master symbol input */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">Master symbol</label>
            <input
              value={masterInput}
              onChange={(e) => { setMasterInput(e.target.value.toUpperCase()); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && slaveRef.current?.focus()}
              disabled={!!editKey}
              placeholder="e.g. EURUSD"
              className={cn(
                "w-32 px-2.5 py-1.5 rounded-lg border text-sm font-mono",
                "bg-gray-900 text-gray-200 placeholder-gray-600",
                "focus:outline-none focus:ring-1 focus:ring-blue-500",
                editKey
                  ? "border-gray-700 text-gray-500 cursor-not-allowed"
                  : "border-gray-600"
              )}
            />
          </div>

          <span className="text-gray-600 mt-5">→</span>

          {/* Slave symbol input */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-gray-500">Slave symbol</label>
            <input
              ref={slaveRef}
              value={slaveInput}
              onChange={(e) => { setSlaveInput(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              placeholder="e.g. EURUSDm"
              className="w-32 px-2.5 py-1.5 rounded-lg border border-gray-600 text-sm font-mono
                bg-gray-900 text-gray-200 placeholder-gray-600
                focus:outline-none focus:ring-1 focus:ring-green-500"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 mt-5">
            <button
              onClick={handleAdd}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500
                text-white text-sm font-semibold transition"
            >
              {editKey ? "Update" : "Add"}
            </button>
            {editKey && (
              <button
                onClick={cancelEdit}
                className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600
                  text-gray-200 text-sm transition"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <p className="text-xs text-gray-600">
          Tip: symbols are case-insensitive on input but stored uppercase.
          Use exact broker symbol names (e.g. <span className="text-gray-400 font-mono">EURUSDm</span>,{" "}
          <span className="text-gray-400 font-mono">GOLD.pro</span>,{" "}
          <span className="text-gray-400 font-mono">EURUSD.</span>).
        </p>
      </div>
    </div>
  );
}
