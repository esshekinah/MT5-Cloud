"use client";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { fmt } from "@/lib/utils";
import { Trade, SlaveInfo } from "@/lib/useSocket";

interface Props {
  trades: Trade[];
  slaves: SlaveInfo[];
  onForceClose: (slaveId: string, ticket: number) => void;
}

export function OpenTradesTable({ trades, slaves, onForceClose }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Open Trades</CardTitle>
        <Badge variant={trades.length > 0 ? "green" : "gray"}>
          {trades.length} open
        </Badge>
      </CardHeader>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
              {["Ticket","Master","Symbol","Dir","Lot","Open Price","SL","TP","Profit","Actions"].map(
                (h) => (
                  <th key={h} className="pb-3 pr-4 font-medium whitespace-nowrap">{h}</th>
                )
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-800/60">
            {trades.length === 0 && (
              <tr>
                <td colSpan={10} className="text-center text-gray-600 py-8">
                  No open trades
                </td>
              </tr>
            )}

            {trades.map((t) => {
              const profitPos = (t.profit ?? 0) >= 0;
              const slavesForMaster = slaves.filter((s) => s.masterId === t.master);

              return (
                <tr
                  key={t.ticket}
                  className="hover:bg-gray-800/40 transition-colors"
                >
                  <td className="py-3 pr-4 font-mono text-xs text-gray-400">
                    #{t.ticket}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="text-green-400 font-mono text-xs">{t.master}</span>
                  </td>
                  <td className="py-3 pr-4 font-semibold text-gray-100">{t.symbol}</td>
                  <td className="py-3 pr-4">
                    <DirBadge dir={t.direction} />
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-gray-300">
                    {fmt(t.volume, 2)}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-gray-300">
                    {fmt(t.openPrice)}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-yellow-400">
                    {t.sl ? fmt(t.sl) : <span className="text-gray-600">—</span>}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-purple-400">
                    {t.tp ? fmt(t.tp) : <span className="text-gray-600">—</span>}
                  </td>
                  <td
                    className={`py-3 pr-4 font-mono text-xs font-semibold ${
                      profitPos ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {profitPos ? "+" : ""}{fmt(t.profit ?? 0, 2)}
                  </td>
                  <td className="py-3">
                    <div className="flex gap-1 flex-wrap">
                      {slavesForMaster.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => onForceClose(s.id, t.ticket)}
                          className="text-xs bg-red-900/60 hover:bg-red-700 border border-red-700/50
                            text-red-300 hover:text-white px-2 py-1 rounded-lg transition-all
                            whitespace-nowrap"
                        >
                          Close {s.id}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DirBadge({ dir }: { dir: number }) {
  return (
    <Badge variant={dir === 0 ? "blue" : "red"}>
      {dir === 0 ? "▲ BUY" : "▼ SELL"}
    </Badge>
  );
}
