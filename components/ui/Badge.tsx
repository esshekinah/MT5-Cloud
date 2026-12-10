import React from "react";
import { cn } from "../../lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "green" | "red" | "blue" | "yellow" | "purple" | "gray";
  className?: string;
}

const variantMap: Record<string, string> = {
  green:  "bg-green-500/20 text-green-400 border border-green-500/30",
  red:    "bg-red-500/20 text-red-400 border border-red-500/30",
  blue:   "bg-blue-500/20 text-blue-400 border border-blue-500/30",
  yellow: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30",
  purple: "bg-purple-500/20 text-purple-400 border border-purple-500/30",
  gray:   "bg-gray-500/20 text-gray-400 border border-gray-500/30",
};

export function Badge({ children, variant = "gray", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold",
        variantMap[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
