"use client";
import { Card } from "@/components/ui/Card";

interface Stat {
  label: string;
  value: number | string;
  color?: string;
}

export function StatsStrip({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {stats.map((s) => (
        <Card key={s.label} className="text-center py-5">
          <div className={`text-4xl font-bold mb-1 ${s.color ?? "text-green-400"}`}>
            {s.value}
          </div>
          <div className="text-xs text-gray-500 uppercase tracking-widest">{s.label}</div>
        </Card>
      ))}
    </div>
  );
}
