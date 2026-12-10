"use client";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatusDot } from "@/components/ui/StatusDot";
import { timeAgo } from "@/lib/utils";
import { MasterInfo, SlaveInfo } from "@/lib/useSocket";

interface Props {
  masters: MasterInfo[];
  slaves: SlaveInfo[];
}

export function ConnectionsPanel({ masters, slaves }: Props) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {/* Masters */}
      <Card>
        <CardHeader>
          <CardTitle>Masters</CardTitle>
          <Badge variant="green">{masters.length} online</Badge>
        </CardHeader>

        {masters.length === 0 ? (
          <EmptyState text="No masters connected" />
        ) : (
          <ul className="divide-y divide-gray-800">
            {masters.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <StatusDot live={m.authenticated} />
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm text-gray-200 truncate">{m.id}</p>
                  <p className="text-xs text-gray-500">{timeAgo(m.lastSeen)}</p>
                </div>
                <Badge variant={m.authenticated ? "green" : "red"}>
                  {m.authenticated ? "AUTH" : "PENDING"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Slaves */}
      <Card>
        <CardHeader>
          <CardTitle>Slaves</CardTitle>
          <Badge variant="blue">{slaves.length} online</Badge>
        </CardHeader>

        {slaves.length === 0 ? (
          <EmptyState text="No slaves connected" />
        ) : (
          <ul className="divide-y divide-gray-800">
            {slaves.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <StatusDot live={s.authenticated} />
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm text-gray-200 truncate">{s.id}</p>
                  <p className="text-xs text-gray-500">
                    follows{" "}
                    <span className="text-green-500 font-mono">{s.masterId}</span>
                    {" · "}
                    {timeAgo(s.lastSeen)}
                  </p>
                </div>
                <Badge variant={s.authenticated ? "blue" : "red"}>
                  {s.authenticated ? "AUTH" : "PENDING"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center h-20 text-gray-600 text-sm">
      {text}
    </div>
  );
}
