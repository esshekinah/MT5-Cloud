"use client";
import { CopyFilters, FilterMeta } from "@/lib/useSocket";
import { Card, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

interface Props {
  filters:    CopyFilters;
  meta:       FilterMeta;
  onToggle:   (key: keyof CopyFilters, value: boolean) => void;
}

// Group order
const GROUP_ORDER = ["Order Types", "Modifications", "Lifecycle", "Extra"];

export function CopyFiltersPanel({ filters, meta, onToggle }: Props) {
  // Group keys by their group label
  const groups: Record<string, (keyof CopyFilters)[]> = {};
  for (const key of Object.keys(filters) as (keyof CopyFilters)[]) {
    const g = meta[key]?.group ?? "Other";
    if (!groups[g]) groups[g] = [];
    groups[g].push(key);
  }

  const orderedGroups = [
    ...GROUP_ORDER.filter((g) => groups[g]),
    ...Object.keys(groups).filter((g) => !GROUP_ORDER.includes(g)),
  ];

  const enabledCount  = Object.values(filters).filter(Boolean).length;
  const totalCount    = Object.keys(filters).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <CardTitle>Copy Filters</CardTitle>
          <span className="text-xs text-gray-500">
            {enabledCount}/{totalCount} active
          </span>
        </div>
        {/* Quick all-on / all-off */}
        <div className="flex gap-2">
          <button
            onClick={() =>
              (Object.keys(filters) as (keyof CopyFilters)[]).forEach((k) =>
                onToggle(k, true)
              )
            }
            className="text-xs px-3 py-1 rounded-lg bg-green-800/50 hover:bg-green-700/60
              border border-green-700/40 text-green-300 transition"
          >
            All ON
          </button>
          <button
            onClick={() =>
              (Object.keys(filters) as (keyof CopyFilters)[]).forEach((k) =>
                onToggle(k, false)
              )
            }
            className="text-xs px-3 py-1 rounded-lg bg-red-900/50 hover:bg-red-800/60
              border border-red-800/40 text-red-300 transition"
          >
            All OFF
          </button>
        </div>
      </CardHeader>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {orderedGroups.map((group) => (
          <FilterGroup
            key={group}
            group={group}
            keys={groups[group]}
            filters={filters}
            meta={meta}
            onToggle={onToggle}
          />
        ))}
      </div>
    </Card>
  );
}

// ── Single group card ────────────────────────────────────────────
function FilterGroup({
  group, keys, filters, meta, onToggle,
}: {
  group: string;
  keys: (keyof CopyFilters)[];
  filters: CopyFilters;
  meta: FilterMeta;
  onToggle: (k: keyof CopyFilters, v: boolean) => void;
}) {
  const groupColor: Record<string, string> = {
    "Order Types":   "text-blue-400 border-blue-800/40",
    "Modifications": "text-yellow-400 border-yellow-800/40",
    "Lifecycle":     "text-green-400 border-green-800/40",
    "Extra":         "text-purple-400 border-purple-800/40",
  };

  return (
    <div className={cn(
      "rounded-xl border p-3 bg-gray-800/40",
      groupColor[group] ?? "text-gray-400 border-gray-700"
    )}>
      <p className="text-xs font-semibold uppercase tracking-widest mb-3 opacity-80">
        {group}
      </p>
      <div className="space-y-2.5">
        {keys.map((key) => (
          <FilterRow
            key={key}
            filterKey={key}
            value={filters[key]}
            label={meta[key]?.label ?? key}
            desc={meta[key]?.desc ?? ""}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

// ── Single toggle row ────────────────────────────────────────────
function FilterRow({
  filterKey, value, label, desc, onToggle,
}: {
  filterKey: keyof CopyFilters;
  value: boolean;
  label: string;
  desc: string;
  onToggle: (k: keyof CopyFilters, v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 group">
      <div className="min-w-0">
        <p className={cn(
          "text-sm font-medium truncate transition-colors",
          value ? "text-gray-100" : "text-gray-500"
        )}>
          {label}
        </p>
        <p className="text-xs text-gray-600 truncate group-hover:text-gray-500 transition-colors">
          {desc}
        </p>
      </div>
      <Toggle value={value} onChange={(v) => onToggle(filterKey, v)} />
    </div>
  );
}

// ── Toggle switch ────────────────────────────────────────────────
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={cn(
        "relative flex-shrink-0 w-11 h-6 rounded-full transition-all duration-200 focus:outline-none",
        "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900",
        value
          ? "bg-green-500 focus-visible:ring-green-500"
          : "bg-gray-700 focus-visible:ring-gray-500"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow",
          "transition-transform duration-200",
          value ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}
