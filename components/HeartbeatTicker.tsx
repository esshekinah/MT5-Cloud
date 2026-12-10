"use client";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatTime } from "@/lib/utils";
import { HeartbeatEvent } from "@/lib/useSocket";

export function HeartbeatTicker({ events }: { events: HeartbeatEvent[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Heartbeats</CardTitle>
        <span className="text-xs text-gray-600">last 20</span>
      </CardHeader>

      {events.length === 0 ? (
        <p className="text-gray-600 text-sm text-center py-4">
          Waiting for heartbeats…
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {events.slice(0, 20).map((h, i) => (
            <div
              key={i}
              className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border
                ${
                  h.role === "master"
                    ? "border-green-700/40 bg-green-900/20 text-green-400"
                    : "border-blue-700/40 bg-blue-900/20 text-blue-400"
                }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  h.role === "master" ? "bg-green-400" : "bg-blue-400"
                }`}
              />
              <span className="font-mono font-semibold">{h.id}</span>
              <span className="text-gray-500">{formatTime(h.time)}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
