"use client";

import { useSocket }         from "../lib/useSocket";
import { Navbar }            from "../components/Navbar";
import { StatsStrip }        from "../components/StatsStrip";
import { ConnectionsPanel }  from "../components/ConnectionsPanel";
import { CopyFiltersPanel }  from "../components/CopyFiltersPanel";
import { SymbolMapPanel }    from "../components/SymbolMapPanel";
import { OpenTradesTable }   from "../components/OpenTradesTable";
import { TradeHistory }      from "../components/TradeHistory";
import { AckLog }            from "../components/AckLog";
import { HeartbeatTicker }   from "../components/HeartbeatTicker";

export default function DashboardPage() {
  const {
    connected, state, ackLog, heartbeats,
    updateFilter, forceClose,
    setSymbolMap, removeSymbolMap, clearSlaveMap,
  } = useSocket();

  const { masters, slaves, openTrades, history, filters, filterMeta, symbolMaps } = state;

  const totalProfit = openTrades.reduce((s, t) => s + (t.profit ?? 0), 0);
  const blockedCount = openTrades.filter((t) => t._blocked).length;

  const stats = [
    { label: "Masters",      value: masters.length,     color: "text-green-400"  },
    { label: "Slaves",       value: slaves.length,      color: "text-blue-400"   },
    { label: "Open Trades",  value: openTrades.length,  color: "text-yellow-400" },
    {
      label: "Float P/L",
      value: (totalProfit >= 0 ? "+" : "") + totalProfit.toFixed(2),
      color: totalProfit >= 0 ? "text-green-400" : "text-red-400",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar connected={connected} />

      <main className="flex-1 max-w-screen-xl mx-auto w-full px-4 md:px-6 py-6 space-y-5">

        {/* KPI strip */}
        <StatsStrip stats={stats} />

        {/* Copy filter toggles */}
        <CopyFiltersPanel
          filters={filters}
          meta={filterMeta}
          onToggle={updateFilter}
        />

        {/* Symbol mapping per slave */}
        <SymbolMapPanel
          slaves={slaves}
          symbolMaps={symbolMaps}
          onSet={setSymbolMap}
          onRemove={removeSymbolMap}
          onClearSlave={clearSlaveMap}
        />

        {/* Connection status */}
        <ConnectionsPanel masters={masters} slaves={slaves} />

        {/* Open positions */}
        <OpenTradesTable
          trades={openTrades}
          slaves={slaves}
          onForceClose={forceClose}
        />

        {/* History + ACK log */}
        <div className="grid md:grid-cols-2 gap-5">
          <TradeHistory trades={history} />
          <AckLog events={ackLog} />
        </div>

        {/* Heartbeat feed */}
        <HeartbeatTicker events={heartbeats} />

        {blockedCount > 0 && (
          <div className="text-center text-xs text-yellow-500">
            ⚠ {blockedCount} trade{blockedCount > 1 ? "s" : ""} received but blocked by active filters
          </div>
        )}

        <footer className="text-center text-gray-700 text-xs pb-6">
          CloudCopyTrade © {new Date().getFullYear()} — All times UTC
        </footer>
      </main>
    </div>
  );
}
