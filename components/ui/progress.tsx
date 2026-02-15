import * as React from "react";

import { cn } from "@/lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
}

export function Progress({ value, className, ...props }: ProgressProps) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-secondary/50", className)}
      {...props}
    >
      <div
        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}
