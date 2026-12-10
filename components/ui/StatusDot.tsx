import { cn } from "../../lib/utils";

interface StatusDotProps {
  live: boolean;
  className?: string;
}

export function StatusDot({ live, className }: StatusDotProps) {
  return (
    <span className={cn("relative inline-flex h-2.5 w-2.5", className)}>
      {live && (
        <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
      )}
      <span
        className={cn(
          "relative inline-flex h-2.5 w-2.5 rounded-full",
          live ? "bg-green-400" : "bg-red-500"
        )}
      />
    </span>
  );
}
