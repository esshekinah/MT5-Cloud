"use client";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { AckEvent } from "@/lib/useSocket";

export function AckLog({ events }: { events: AckEvent[] }) {
  const typeLabel: Record<string, string> = {
    open_ack:   "OPEN",
    close_ack:  "CLOSE",
    modify_ack: "MODIFY",
  };

  const typeBadge: Record<string, "green" | "red" | "yellow"> = {
    open_ack:   "green",
    close_ack:  "red",
    modify_ack: "yellow",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Slave ACK Log</CardTitle>
        <Badge variant="gray">{events.length}</Badge>
      </CardHeader>

      <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
        {events.length === 0 && (
          <p className="text-gray-600 text-sm text-center py-6">No ACKs yet</p>
        )}
        {events.map((a, i) => (
          <div
            key={i}
            className="flex items-center gap-2 py-1.5 border-b border-gray-800/60 last:border-0"
          >
            {/* Success dot */}
            <span
              className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                a.ok ? "bg-green-400" : "bg-red-500"
              }`}
            />

            {/* Type badge */}
            <Badge variant={typeBadge[a.type] ?? "gray"} className="flex-shrink-0">
              {typeLabel[a.type] ?? a.type}
            </Badge>

            {/* Slave */}
            <span className="text-xs text-blue-400 font-mono flex-shrink-0">{a.slave}</span>

            {/* Tickets */}
            <span className="text-xs text-gray-500 flex-shrink-0">
              M#{a.masterTicket} → S#{a.slaveTicket}
            </span>

            {/* Error note */}
            {!a.ok && a.note && (
              <span className="text-xs text-red-400 truncate ml-auto">{a.note}</span>
            )}

            {!a.ok && !a.note && (
              <span className="text-xs text-red-400 ml-auto">FAILED</span>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
