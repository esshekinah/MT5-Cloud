"use client";
import { StatusDot } from "@/components/ui/StatusDot";

export function Navbar({ connected }: { connected: boolean }) {
  return (
    <header className="sticky top-0 z-30 bg-gray-950/80 backdrop-blur border-b border-gray-800">
      <div className="max-w-screen-xl mx-auto px-5 py-3 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-green-500/20 border border-green-500/30
            flex items-center justify-center text-green-400 text-sm font-bold">
            CT
          </div>
          <div>
            <span className="font-bold text-gray-100 text-lg leading-none">
              CloudCopyTrade
            </span>
            <p className="text-gray-500 text-xs leading-none mt-0.5">Live Relay Dashboard</p>
          </div>
        </div>

        {/* Connection status */}
        <div className="flex items-center gap-2">
          <StatusDot live={connected} />
          <span
            className={`text-sm font-medium ${
              connected ? "text-green-400" : "text-red-400"
            }`}
          >
            {connected ? "Connected" : "Disconnected"}
          </span>
        </div>
      </div>
    </header>
  );
}
