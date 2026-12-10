"use client";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { fmt, timeAgo } from "@/lib/utils";
import { Trade } from "@/lib/useSocket";

export function TradeHistory({ trades }: { trades: Trade[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Closed Trade History</CardTitle>
        <Badge variant="gray">{trades.length} records</Badge>
      </CardHeader>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
              {["Ticket","Master","Symbol","Dir","Lot","Open","Close Price","Closed"].map((h) => (
                <th key={h} className="pb-3 pr-4 font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {trades.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-gray-600 py-8">
                  No closed trades yet
                </td>
              </tr>
            )}
            {trades.slice(0, 100).map((t, i) => (
              <tr key={`${t.ticket}-${i}`} className="hover:bg-gray-800/40 transition-colors">
                <td className="py-2.5 pr-4 font-mono text-xs text-gray-400">#{t.ticket}</td>
                <td className="py-2.5 pr-4 text-green-400 font-mono text-xs">{t.master}</td>
                <td className="py-2.5 pr-4 font-semibold text-gray-200">{t.symbol}</td>
                <td className="py-2.5 pr-4">
                  <span
                    className={`text-xs font-bold ${
                      t.direction === 0 ? "text-blue-400" : "text-rose-400"
                    }`}
                  >
                    {t.direction === 0 ? "BUY" : "SELL"}
                  </span>
                </td>
                <td className="py-2.5 pr-4 font-mono text-xs text-gray-400">{fmt(t.volume, 2)}</td>
                <td className="py-2.5 pr-4 font-mono text-xs text-gray-400">{fmt(t.openPrice)}</td>
                <td className="py-2.5 pr-4 font-mono text-xs text-gray-300">
                  {t.closePrice ? fmt(t.closePrice) : "—"}
                </td>
                <td className="py-2.5 text-xs text-gray-500">
                  {t.closedAt ? timeAgo(t.closedAt) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
